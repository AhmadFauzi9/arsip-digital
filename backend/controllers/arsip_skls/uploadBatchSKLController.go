// FILE: controllers/uploadBatchSKLController.go
package arsip_skls

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"arsip-digital/backend/common"
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

var tahunLulusRegexSKL = regexp.MustCompile(`^\d{4}-\d{4}$`)

func UploadBatchSKL(c *gin.Context) {
	log.Println("[DEBUG] Mulai proses UploadBatchSKL")

	batchID := "batch_skl_" + time.Now().Format("20060102150405") + "_" + helper.GenerateRandomString(5)
	now := time.Now()

	// Ambil user id dari context (middleware auth)
	var userID uint
	if id, exists := c.Get("user_id"); exists {
		switch v := id.(type) {
		case float64:
			userID = uint(v)
		case int:
			userID = uint(v)
		case uint:
			userID = v
		case string:
			parsed, err := strconv.Atoi(v)
			if err == nil {
				userID = uint(parsed)
			}
		}
	}

	// Batas ukuran file (MB)
	const MB = 1024 * 1024
	maxSizeMBStr := config.GetEnv("MAX_UPLOAD_SIZE_MB_FILE_SKL", "1")
	maxSizeMB, err := strconv.Atoi(maxSizeMBStr)
	if err != nil || maxSizeMB <= 0 {
		maxSizeMB = 1
	}

	// Force update param (sama untuk seluruh batch)
	forceUpdate, _ := strconv.ParseBool(c.Query("force_update"))

	// Buat folder temp
	tempDir := filepath.Join("tmp", "batch_skl", time.Now().Format("20060102150405_")+helper.GenerateRandomString(5))
	if err := os.MkdirAll(tempDir, 0755); err != nil {
		log.Printf("[ERROR] Gagal membuat direktori sementara: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat direktori sementara"})
		return
	}
	// hapus temp saat selesai
	defer func() {
		if err := os.RemoveAll(tempDir); err != nil {
			log.Printf("[WARN] Gagal hapus tempDir: %v", err)
		}
	}()

	// Ambil file Excel
	excelFile, err := c.FormFile("data_excel")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File Excel tidak ditemukan"})
		return
	}
	excelPath := filepath.Join(tempDir, excelFile.Filename)
	if err := c.SaveUploadedFile(excelFile, excelPath); err != nil {
		log.Printf("[ERROR] SaveUploadedFile excel: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file Excel"})
		return
	}
	if !helper.IsValidExcelFile(excelPath) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File Excel tidak valid"})
		return
	}

	// Parse Excel ke list siswa (agnostik header)
	siswaList, err := helper.ParseExcelSiswa(excelPath)
	if err != nil {
		log.Printf("[ERROR] ParseExcelSiswa: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	log.Printf("[DEBUG] Parse Excel sukses, jumlah data: %d", len(siswaList))

	// Build map NISN -> Data untuk lookup cepat
	excelByNISN := map[string]common.DataSiswaExel{}
	for _, s := range siswaList {
		n := strings.TrimSpace(s.NISN)
		excelByNISN[n] = s
	}

	// Ambil ZIP
	zipFile, err := c.FormFile("zip_file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File ZIP tidak ditemukan"})
		return
	}
	zipPath := filepath.Join(tempDir, zipFile.Filename)
	if err := c.SaveUploadedFile(zipFile, zipPath); err != nil {
		log.Printf("[ERROR] SaveUploadedFile zip: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ZIP"})
		return
	}
	if !helper.IsValidZipFile(zipPath) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File ZIP tidak valid"})
		return
	}

	// Extract ZIP
	extractedDir := filepath.Join(tempDir, "unzipped")
	if err := helper.ExtractZip(zipPath, extractedDir); err != nil {
		log.Printf("[ERROR] ExtractZip: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengekstrak ZIP: " + err.Error()})
		return
	}
	log.Printf("[DEBUG] ZIP berhasil diekstrak: %s", extractedDir)

	// Storage type resolution
	storageType := strings.ToUpper(strings.TrimSpace(c.PostForm("storage_type")))
	if storageType == "" {
		storageType = strings.ToUpper(helper.GetCurrentStorageType())
	}
	if storageType == "" {
		storageType = strings.ToUpper(config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX"))
	}
	if !(storageType == "DROPBOX" || storageType == "GOOGLE_DRIVE" || storageType == "IDCLOUDHOST") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Storage type tidak valid"})
		return
	}

	files, _ := os.ReadDir(extractedDir)
	var sukses, gagal []string

	// Tangani panic global (safety)
	defer func() {
		if r := recover(); r != nil {
			log.Printf("[PANIC DETECTED] %v", r)
			c.JSON(http.StatusInternalServerError, gin.H{"error": fmt.Sprintf("panic: %v", r)})
		}
	}()

	// NOTE: helper.UploadFile() sudah otomatis menempatkan file di folder "Arsip SKL"
	// sesuai storageType. Jangan memanggil MoveFile() manual.

	// Kumpulkan records baru untuk create batch (slice struct)
	var sklsToCreate []models.SKL

	// Loop file
	for _, f := range files {
		if f.IsDir() || !strings.HasSuffix(strings.ToLower(f.Name()), ".pdf") {
			continue
		}

		filePath := filepath.Join(extractedDir, f.Name())
		logPrefix := fmt.Sprintf("[BATCH SKL %s] %s", batchID, f.Name())
		log.Printf("%s mulai proses", logPrefix)

		// per-file anonymous func untuk isolasi panic/return
		func() {
			defer func() {
				if r := recover(); r != nil {
					log.Printf("%s [PANIC CAUGHT] %v", logPrefix, r)
				}
			}()

			// cek ukuran file
			stat, err := os.Stat(filePath)
			if err != nil {
				reason := "Gagal membaca ukuran file: " + err.Error()
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, f.Name()+" ("+reason+")")
				helper.LogGagalUploadSKL(batchID, f.Name(), reason, userID, now)
				return
			}
			fileSizeMB := float64(stat.Size()) / float64(MB)
			if fileSizeMB > float64(maxSizeMB) {
				reason := fmt.Sprintf("Ukuran file %.2fMB melebihi batas %dMB", fileSizeMB, maxSizeMB)
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, f.Name()+" ("+reason+")")
				helper.LogGagalUploadSKL(batchID, f.Name(), reason, userID, now)
				return
			}

			// OCR
			outputOCR, err := helper.ScanOCR(filePath)
			if err != nil {
				log.Printf("%s WARNING: OCR gagal: %v", logPrefix, err)
				helper.LogGagalUploadSKL(batchID, f.Name(), "Gagal menjalankan OCR: "+err.Error(), userID, now)
				// tetap coba dengan empty OCR agar proses matching lanjut ke nama/file
				outputOCR = `{"nama":"", "nisn": ""}`
			}

			var ocrData map[string]string
			if err := json.Unmarshal([]byte(outputOCR), &ocrData); err != nil {
				log.Printf("%s WARNING: Gagal parse OCR JSON: %v", logPrefix, err)
				ocrData = map[string]string{"nama": "", "nisn": ""}
				helper.LogGagalUploadSKL(batchID, f.Name(), "Gagal parse JSON hasil OCR", userID, now)
			}

			// === MATCHING (urutan: OCR NISN -> excelByNISN -> OCR nama fuzzy -> nama file contains -> nama file fuzzy) ===
			nisnOCR := helper.NormalizeNISN(strings.TrimSpace(ocrData["nisn"]))
			if nisnOCR == "" || len(nisnOCR) != 10 {
				nisnOCR = helper.NormalizeNISN(helper.ExtractNISNFromText(outputOCR))
			}

			var matched *common.DataSiswaExel
			// cek via nisn
			if nisnOCR != "" {
				if s, ok := excelByNISN[nisnOCR]; ok {
					tmp := s
					matched = &tmp
				}
			}

			// fuzzy OCR name
			if matched == nil {
				namaOCR := strings.ToUpper(strings.TrimSpace(ocrData["nama"]))
				if namaOCR != "" && helper.IsValidNama(namaOCR) {
					if m := helper.MatchNamaWithExcel(namaOCR, siswaList); m != nil {
						matched = m
						nisnOCR = m.NISN
						log.Printf("%s Cocok lewat OCR nama (fuzzy): %s → %s", logPrefix, namaOCR, m.Nama)
					}
				}
			}

			// nama file heuristic (clean + contains -> fuzzy)
			if matched == nil {
				namaFileOnly := strings.TrimSuffix(f.Name(), filepath.Ext(f.Name()))
				namaFileClean := helper.NormalizeNama(helper.CleanNamaFileUntukMatch(namaFileOnly))
				namaFileNormalized := strings.ToUpper(strings.TrimSpace(namaFileClean))

				// direct contains
				for _, s := range siswaList {
					if strings.Contains(strings.ToUpper(helper.NormalizeNama(s.Nama)), namaFileNormalized) ||
						strings.Contains(namaFileNormalized, strings.ToUpper(helper.NormalizeNama(s.Nama))) {
						tmp := s
						matched = &tmp
						nisnOCR = s.NISN
						log.Printf("%s MATCH nama file → excel (contains): %s ↔ %s", logPrefix, namaFileNormalized, s.Nama)
						break
					}
				}

				// fallback fuzzy
				if matched == nil {
					if m := helper.MatchNamaWithExcel(namaFileNormalized, siswaList); m != nil {
						matched = m
						nisnOCR = m.NISN
						log.Printf("%s Cocok lewat nama file (fuzzy): %s → %s", logPrefix, namaFileNormalized, m.Nama)
					} else {
						log.Printf("%s Nama file tidak cocok: %s", logPrefix, namaFileNormalized)
					}
				}
			}

			// jika belum matched -> gagal
			if matched == nil {
				reason := "Tidak cocok dengan Excel (NISN/Nama tidak ditemukan)"
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, f.Name()+" ("+reason+")")
				helper.LogGagalUploadSKL(batchID, f.Name(), reason, userID, now)
				return
			}

			// Rename file: gunakan format seperti upload satuan (SKL-NAMA-NISN.pdf)
			namaFileBaru := fmt.Sprintf("SKL-%s-%s.pdf",
				strings.ReplaceAll(helper.SanitizeFileName(matched.Nama), " ", "_"),
				matched.NISN)

			newPath := filepath.Join(extractedDir, namaFileBaru)
			if err := os.Rename(filePath, newPath); err != nil {
				reason := "Gagal rename file: " + err.Error()
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, f.Name()+" ("+reason+")")
				helper.LogGagalUploadSKL(batchID, f.Name(), reason, userID, now)
				return
			}

			// Tanggal lahir: prioritas OCR -> fallback ke Excel
			var tanggalLahir time.Time
			if tanggalOCR := strings.TrimSpace(ocrData["tanggal_lahir"]); tanggalOCR != "" {
				parsed, err := helper.ParseTanggalLahir(tanggalOCR)
				if err != nil || parsed.IsZero() {
					// fallback ke Excel jika OCR gagal
					if !matched.TanggalLahir.IsZero() {
						log.Printf("%s WARNING: OCR tanggal tidak valid (%s), fallback ke Excel (%s)\n",
							logPrefix, tanggalOCR, matched.TanggalLahir.Format("02/01/2006"))
						tanggalLahir = matched.TanggalLahir
					} else {
						reason := fmt.Sprintf("Tanggal lahir tidak valid di OCR dan Excel (%s)", tanggalOCR)
						log.Printf("%s %s\n", logPrefix, reason)
						gagal = append(gagal, namaFileBaru+" ("+reason+")")
						helper.LogGagalUploadSKL(batchID, namaFileBaru, reason, userID, now)
						_ = os.Remove(newPath)
						return
					}
				} else {
					tanggalLahir = parsed
				}
			} else {
				tanggalLahir = matched.TanggalLahir
			}

			// Jika tanggal kosong/zero -> gagal (sesuai konfirmasi)
			if tanggalLahir.IsZero() {
				reason := "Tanggal lahir kosong/tidak valid (dari Excel atau OCR)"
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				helper.LogGagalUploadSKL(batchID, namaFileBaru, reason, userID, now)
				_ = os.Remove(newPath)
				return
			}

			// Tahun lulus validation (prioritas OCR -> Excel)
			finalTahunLulus := ""
			if tahunOCR := strings.TrimSpace(ocrData["tahun_lulus"]); tahunOCR != "" {
				if tahunLulusRegexSKL.MatchString(tahunOCR) {
					var a, b int
					if n, err := fmt.Sscanf(tahunOCR, "%4d-%4d", &a, &b); err == nil && n == 2 && b == a+1 {
						finalTahunLulus = tahunOCR
					}
				}
			}
			if finalTahunLulus == "" {
				finalTahunLulus = strings.TrimSpace(matched.Tahun)
			}
			if !tahunLulusRegexSKL.MatchString(finalTahunLulus) {
				reason := "Format tahun lulus tidak valid"
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				helper.LogGagalUploadSKL(batchID, namaFileBaru, reason, userID, now)
				_ = os.Remove(newPath)
				return
			}

			// Upload ke storage
			fh, err := os.Open(newPath)
			if err != nil {
				reason := "Gagal buka file: " + err.Error()
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				_ = os.Remove(newPath)
				return
			}
			uploadResult, err := helper.UploadFile(storageType, fh, namaFileBaru, "")
			fh.Close()
			if err != nil {
				reason := "Upload gagal: " + err.Error()
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				_ = os.Remove(newPath)
				return
			}

			log.Printf("%s OCR hasil: nama='%s' nisn='%s'", logPrefix, ocrData["nama"], ocrData["nisn"])

			// AGNOSTIK & forceUpdate handling:
			// Build updateMap same pattern as ijazah
			updateMap := map[string]any{
				"nama_siswa":    helper.SanitizeUTF8(matched.Nama),
				"nisn":          nisnOCR,
				"tempat_lahir":  helper.CapitalizeWords(helper.SanitizeUTF8(matched.TempatLahir)),
				"tanggal_lahir": tanggalLahir, // validated non-zero above
				"kelas":         strings.ToUpper(helper.SanitizeUTF8(matched.Kelas)),
				"tahun_lulus":   helper.SanitizeUTF8(finalTahunLulus),
				"nama_file":     namaFileBaru,
				"link_drive":    uploadResult.Link,
				"drive_file_id": uploadResult.FileID,
				"storage_type":  storageType,
				"keterangan":    helper.SanitizeUTF8(helper.NormalizeKeterangan(matched.Keterangan)),
				"uploaded_by":   userID,
			}

			// Cek existing by NISN
			var existing models.SKL
			tx := config.DB.Where("nisn = ?", nisnOCR).First(&existing)
			if tx.Error != nil && !errors.Is(tx.Error, gorm.ErrRecordNotFound) {
				reason := "DB error ketika cek existing by NISN: " + tx.Error.Error()
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				helper.LogGagalUploadSKL(batchID, namaFileBaru, reason, userID, now)
				_ = helper.DeleteFile(storageType, uploadResult.FileID)
				_ = os.Remove(newPath)
				return
			}

			if tx.RowsAffected > 0 {
				// ada record
				if !forceUpdate {
					// hapus upload baru dari storage, catat gagal
					_ = helper.DeleteFile(storageType, uploadResult.FileID)
					reason := "Record SKL dengan NISN ini sudah ada (gunakan force_update untuk memperbarui)"
					log.Printf("%s %s\n", logPrefix, reason)
					gagal = append(gagal, namaFileBaru+" ("+reason+")")
					helper.LogGagalUploadSKL(batchID, namaFileBaru, reason, userID, now)
					_ = os.Remove(newPath)
					return
				}
				// force update: hapus file lama bila ada
				if existing.DriveFileID != "" {
					_ = helper.DeleteFile(existing.StorageType, existing.DriveFileID)
				}
				// update existing via map
				if err := config.DB.Model(&existing).Updates(updateMap).Error; err != nil {
					_ = helper.DeleteFile(storageType, uploadResult.FileID)
					reason := "Gagal update record SKL: " + err.Error()
					log.Printf("%s %s\n", logPrefix, reason)
					gagal = append(gagal, namaFileBaru+" ("+reason+")")
					helper.LogGagalUploadSKL(batchID, namaFileBaru, reason, userID, now)
					_ = os.Remove(newPath)
					return
				}
				// update sukses
				sukses = append(sukses, namaFileBaru)
				_ = os.Remove(newPath)
				return
			}

			// belum ada record -> siapkan struct untuk batch create
			sklStruct := models.SKL{
				NamaSiswa:    helper.SanitizeUTF8(matched.Nama),
				NISN:         nisnOCR,
				TempatLahir:  helper.CapitalizeWords(helper.SanitizeUTF8(matched.TempatLahir)),
				TanggalLahir: tanggalLahir,
				Kelas:        strings.ToUpper(helper.SanitizeUTF8(matched.Kelas)),
				TahunLulus:   helper.SanitizeUTF8(finalTahunLulus),
				Keterangan:   helper.SanitizeUTF8(helper.NormalizeKeterangan(matched.Keterangan)),
				NamaFile:     namaFileBaru,
				LinkDrive:    uploadResult.Link,
				DriveFileID:  uploadResult.FileID,
				StorageType:  storageType,
				UploadedBy:   userID,
			}

			// tambahkan ke slice untuk batch create nanti
			sklsToCreate = append(sklsToCreate, sklStruct)

			// mark success tentatif (akan dipastikan setelah batch create)
			sukses = append(sukses, namaFileBaru)
			_ = os.Remove(newPath)
		}() // end per-file func
	} // end loop files

	// Setelah loop: lakukan batch create untuk semua sklsToCreate
	if len(sklsToCreate) > 0 {
		if err := config.DB.Create(&sklsToCreate).Error; err != nil {
			// Jika gagal batch create: hapus file yang sudah diupload & laporkan error per file
			logPrefix := "[BATCH-CREATE SKL] Error saat batch create: " + err.Error()
			log.Println(logPrefix)

			// Hapus dari sukses semua entries yang terkait dengan sklsToCreate,
			// dan buat log gagal per file.
			toRemove := map[string]bool{}
			for _, s := range sklsToCreate {
				toRemove[s.NamaFile] = true
				// hapus file dari storage jika tersedia DriveFileID
				if s.DriveFileID != "" {
					_ = helper.DeleteFile(s.StorageType, s.DriveFileID)
				}
				// buat log gagal di DB
				helper.LogGagalUploadSKL(batchID, s.NamaFile, "Gagal menyimpan record SKL (batch create): "+err.Error(), userID, now)
			}
			// filter sukses slice agar menghapus nama file yang gagal
			filtered := make([]string, 0, len(sukses))
			for _, name := range sukses {
				if _, ok := toRemove[name]; !ok {
					filtered = append(filtered, name)
				}
			}
			sukses = filtered
		}
	}

	// Simpan log upload batch
	totalProcessed := len(sukses) + len(gagal)
	_ = config.DB.Create(&models.LogUploadBatchSKL{
		BatchID:        batchID,
		Status:         "selesai",
		TotalFiles:     len(files),
		FilesProcessed: totalProcessed,
		FilesSukses:    len(sukses),
		FilesGagal:     len(gagal),
		Message:        "Batch upload SKL selesai diproses.",
		StartTime:      now,
		FinishTime:     &now,
		UploadedBy:     userID,
	})

	response := gin.H{
		"message":  "Batch upload SKL selesai diproses.",
		"batch_id": batchID,
		"sukses":   sukses,
		"gagal":    gagal,
	}

	log.Printf("[DEBUG] JSON Response: %+v", response)
	c.JSON(http.StatusOK, response)
}
