// controllers/uploadBatchIjazahController.go
package arsip_ijazahs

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

var tahunLulusRegex = regexp.MustCompile(`^\d{4}-\d{4}$`)

func UploadIjazahBatch(c *gin.Context) {
	log.Println("[DEBUG] Mulai proses UploadIjazahBatch")

	batchID := "batch_" + time.Now().Format("20060102150405") + "_" + helper.GenerateRandomString(5)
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
	maxSizeMBStr := config.GetEnv("MAX_UPLOAD_SIZE_MB_FILE_IJAZAH", "2")
	maxSizeMB, err := strconv.Atoi(maxSizeMBStr)
	if err != nil || maxSizeMB <= 0 {
		maxSizeMB = 2
	}

	// Buat temporary directory untuk ekstraksi
	tempDir := filepath.Join("tmp", "batch_ijazah", time.Now().Format("20060102150405_")+helper.GenerateRandomString(5))
	if err := os.MkdirAll(tempDir, 0755); err != nil {
		log.Printf("[ERROR] Gagal membuat direktori sementara: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat direktori sementara"})
		return
	}

	// Hapus temp saat selesai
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
	// Validasi excel (cek header magic)
	if !helper.IsValidExcelFile(excelPath) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File Excel tidak valid"})
		return
	}

	// Parse Excel -> []common.DataSiswaExel
	siswaList, err := helper.ParseExcelSiswa(excelPath)
	if err != nil {
		log.Printf("[ERROR] ParseExcelSiswa: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	// Build map NISN -> Data untuk lookup cepat (OCR-first strategy)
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
	// Validasi zip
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

	// opsi: allow empty no_ijazah (via form/query)
	allowEmptyNoIjazah := false
	if c.PostForm("allow_empty_no_ijazah") == "1" || c.Query("allow_empty_no_ijazah") == "1" {
		allowEmptyNoIjazah = true
	}

	// Resolve storage type (input atau helper.GetCurrentStorageType)
	storageType := strings.ToUpper(strings.TrimSpace(c.PostForm("storage_type")))
	if storageType == "" {
		storageType = strings.ToUpper(strings.TrimSpace(helper.GetCurrentStorageType()))
	}
	if storageType == "" {
		storageType = strings.ToUpper(config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX"))
	}
	// validate storage type
	if !(storageType == "DROPBOX" || storageType == "GOOGLE_DRIVE" || storageType == "IDCLOUDHOST") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Storage type tidak valid. Gunakan DROPBOX, GOOGLE_DRIVE, atau IDCLOUDHOST."})
		return
	}

	// Prepare hasil
	files, _ := os.ReadDir(extractedDir)
	var sukses, gagal []string

	defer func() {
		if r := recover(); r != nil {
			log.Printf("[PANIC DETECTED] %v", r)
			c.JSON(http.StatusInternalServerError, gin.H{"error": fmt.Sprintf("panic: %v", r)})
		}
	}()

	// Loop setiap file PDF di dalam extractedDir
	for _, f := range files {
		// skip directory & non-pdf
		if f.IsDir() || !strings.HasSuffix(strings.ToLower(f.Name()), ".pdf") {
			continue
		}

		filePath := filepath.Join(extractedDir, f.Name())
		logPrefix := fmt.Sprintf("[BATCH %s] %s", batchID, f.Name())

		// Tangkap panic per-file agar tidak hentikan batch seluruhnya
		defer func() {
			if r := recover(); r != nil {
				log.Printf("%s [PANIC CAUGHT] %v", logPrefix, r)
			}
		}()

		// Cek ukuran file
		stat, err := os.Stat(filePath)
		if err != nil {
			reason := "Gagal membaca ukuran file: " + err.Error()
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, f.Name()+" ("+reason+")")
			helper.LogGagalUpload(batchID, f.Name(), reason, userID, now)
			continue
		}
		fileSizeMB := float64(stat.Size()) / float64(MB)
		if fileSizeMB > float64(maxSizeMB) {
			reason := fmt.Sprintf("Ukuran file %.2fMB melebihi batas %dMB", fileSizeMB, maxSizeMB)
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, f.Name()+" ("+reason+")")
			helper.LogGagalUpload(batchID, f.Name(), reason, userID, now)
			continue
		}

		// Jalankan OCR (helper.ScanOCR mengembalikan JSON string)
		outputOCR, err := helper.ScanOCR(filePath)
		if err != nil {
			log.Printf("%s WARNING: ScanOCR failed: %v\n", logPrefix, err)
			// catat per-file sebagai warning, tapi tetap coba fallback ke nama file
			helper.LogGagalUpload(batchID, f.Name(), "Gagal menjalankan OCR: "+err.Error(), userID, now)
			// assign empty JSON agar parse tidak panic
			outputOCR = `{"nama":"", "nisn": ""}`
		}

		// Parse hasil OCR ke map
		var ocrData map[string]string
		if err := json.Unmarshal([]byte(outputOCR), &ocrData); err != nil {
			log.Printf("%s WARNING: parse OCR json error: %v\n", logPrefix, err)
			ocrData = map[string]string{"nama": "", "nisn": ""}
			helper.LogGagalUpload(batchID, f.Name(), "Gagal parse JSON hasil OCR", userID, now)
		}

		// =========================
		// Matching siswa: OCR-first (NISN) -> excelByNISN -> fallback ke nama matching
		// =========================
		// Ambil NISN dari OCR lalu normalisasi; jika kosong/invalid coba ekstrak dari teks
		nisnOCR := helper.NormalizeNISN(strings.TrimSpace(ocrData["nisn"]))
		if nisnOCR == "" || len(nisnOCR) != 10 {
			nisnOCR = helper.NormalizeNISN(helper.ExtractNISNFromText(outputOCR))
		}

		var matched *common.DataSiswaExel
		if nisnOCR != "" {
			if s, ok := excelByNISN[nisnOCR]; ok {
				tmp := s
				matched = &tmp
			}
		}

		// fallback ke pencocokan nama jika NISN tidak cocok / kosong
		if matched == nil {
			namaOCR := strings.ToUpper(strings.TrimSpace(ocrData["nama"]))
			if namaOCR != "" && helper.IsValidNama(namaOCR) {
				m := helper.MatchNamaWithExcel(namaOCR, siswaList)
				if m != nil {
					matched = m
					nisnOCR = m.NISN
				}
			}
		}
		// fallback ke nama file
		if matched == nil {
			m := helper.MatchNamaWithExcel(helper.NormalizeNama(f.Name()), siswaList)
			if m != nil {
				matched = m
				nisnOCR = m.NISN
			}
		}

		// jika masih belum matched -> catat gagal
		if matched == nil {
			reason := "Tidak cocok dengan Excel (NISN/Nama tidak ditemukan)"
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, f.Name()+" ("+reason+")")
			helper.LogGagalUpload(batchID, f.Name(), reason, userID, now)
			continue
		}

		// Rename file menjadi nama siswa (sanitasi)
		namaFileBaru := fmt.Sprintf("IJAZAH-%s-%s.pdf",
			strings.ReplaceAll(helper.SanitizeFileName(matched.Nama), " ", "_"),
			matched.NISN)

		newPath := filepath.Join(extractedDir, namaFileBaru)
		if err := os.Rename(filePath, newPath); err != nil {
			reason := "Gagal rename file: " + err.Error()
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, f.Name()+" ("+reason+")")
			helper.LogGagalUpload(batchID, f.Name(), reason, userID, now)
			continue
		}

		// Pastikan NISN valid (10 digit)
		nisn := matched.NISN
		if len(nisn) != 10 {
			reason := "NISN harus 10 digit"
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, namaFileBaru+" ("+reason+")")
			helper.LogGagalUpload(batchID, f.Name(), reason, userID, now)
			_ = os.Remove(newPath)
			continue
		}

		// Tanggal & tempat lahir
		tempatLahir := strings.TrimSpace(ocrData["tempat_lahir"])
		if tempatLahir == "" {
			tempatLahir = matched.TempatLahir
		}
		var tanggalLahir time.Time
		if tanggalLahirStr := strings.TrimSpace(ocrData["tanggal_lahir"]); tanggalLahirStr != "" {
			parsed, err := helper.ParseTanggalLahir(tanggalLahirStr)
			if err != nil {
				reason := "Format tanggal OCR tidak valid"
				log.Printf("%s %s (%s)\n", logPrefix, reason, tanggalLahirStr)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
				_ = os.Remove(newPath)
				continue
			}
			tanggalLahir = parsed
		} else {
			tanggalLahir = matched.TanggalLahir
		}

		// Tahun lulus: prioritas OCR, fallback Excel
		finalTahunLulus := ""
		if tahunLulusOCR := strings.TrimSpace(ocrData["tahun_lulus"]); tahunLulusOCR != "" {
			if tahunLulusRegex.MatchString(tahunLulusOCR) {
				var a, b int
				if n, err := fmt.Sscanf(tahunLulusOCR, "%4d-%4d", &a, &b); err == nil && n == 2 && b == a+1 {
					finalTahunLulus = tahunLulusOCR
				}
			}
		}
		if finalTahunLulus == "" {
			finalTahunLulus = strings.TrimSpace(matched.Tahun)
		}
		if !tahunLulusRegex.MatchString(finalTahunLulus) {
			reason := fmt.Sprintf("Format tahun lulus '%s' tidak valid", finalTahunLulus)
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, namaFileBaru+" ("+reason+")")
			helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
			_ = os.Remove(newPath)
			continue
		}
		// Validasi logika tahun
		{
			var a, b int
			if n, err := fmt.Sscanf(finalTahunLulus, "%4d-%4d", &a, &b); err != nil || n != 2 || b != a+1 {
				reason := fmt.Sprintf("Logika tahun lulus '%s' tidak valid", finalTahunLulus)
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
				_ = os.Remove(newPath)
				continue
			}
		}

		// Nomor ijazah dari OCR (wajib kecuali allowEmpty)
		noIjazah := helper.SanitizeUTF8(strings.TrimSpace(ocrData["no_ijazah"]))
		if noIjazah == "" && !allowEmptyNoIjazah {
			reason := "Nomor ijazah kosong"
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, namaFileBaru+" ("+reason+")")
			helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
			_ = os.Remove(newPath)
			continue
		}
		// Cek duplicate no_ijazah
		if noIjazah != "" {
			var existingNo models.ArsipIjazah
			txNo := config.DB.Where("no_ijazah = ?", noIjazah).First(&existingNo)
			if txNo.Error != nil && !errors.Is(txNo.Error, gorm.ErrRecordNotFound) {
				reason := "DB error ketika cek duplicate no_ijazah: " + txNo.Error.Error()
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
				_ = os.Remove(newPath)
				continue
			}
			if txNo.RowsAffected > 0 {
				reason := fmt.Sprintf("Nomor ijazah %s sudah ada di database", noIjazah)
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
				_ = os.Remove(newPath)
				continue
			}
		}

		// No keputusan
		noKeputusan := strings.TrimSpace(ocrData["no_keputusan"])
		if noKeputusan == "" {
			noKeputusan = "-"
		}

		// Upload ke storage via helper.UploadFile (agnostik)
		fh, err := os.Open(newPath)
		if err != nil {
			reason := "Gagal membuka ulang file PDF untuk upload: " + err.Error()
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, namaFileBaru+" ("+reason+")")
			helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
			_ = os.Remove(newPath)
			continue
		}

		uploadResult, err := helper.UploadFile(storageType, fh, namaFileBaru, "")
		fh.Close()
		if err != nil {
			reason := "Gagal upload: " + err.Error()
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, namaFileBaru+" ("+reason+")")
			helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
			_ = os.Remove(newPath)
			continue
		}

		linkDrive := uploadResult.Link
		driveFileID := uploadResult.FileID
		// StorageRef not used right now but available in uploadResult.StorageRef

		// Jika FileID kosong treat as failure (helper harus return FileID)
		if driveFileID == "" {
			reason := "Upload mengembalikan FileID kosong"
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, namaFileBaru+" ("+reason+")")
			helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
			// cleanup (jika helper menyimpan link saja, DeleteFile mungkin no-op)
			if driveFileID != "" {
				_ = helper.DeleteFile(storageType, driveFileID)
			}
			_ = os.Remove(newPath)
			continue
		}

		// NOTE: MoveFile() dihapus karena sekarang setiap helper.UploadFile()
		// sudah otomatis mengunggah ke folder "Arsip Ijazah" sesuai storageType.
		// Memanggil MoveFile() lagi menyebabkan error "duplicated_or_nested_paths".

		// === Build agnostic updateMap (key = nama kolom DB) ===
		updateMap := map[string]any{
			"nama_siswa":    helper.SanitizeUTF8(matched.Nama),
			"nisn":          nisn,
			"tempat_lahir":  helper.CapitalizeWords(helper.SanitizeUTF8(tempatLahir)),
			"tanggal_lahir": tanggalLahir,
			"kelas":         strings.ToUpper(helper.SanitizeUTF8(matched.Kelas)),
			"tahun_lulus":   helper.SanitizeUTF8(finalTahunLulus),
			"nama_file":     namaFileBaru,
			"link_drive":    linkDrive,
			"drive_file_id": driveFileID,
			"storage_type":  storageType,
			"keterangan":    helper.SanitizeUTF8(helper.NormalizeKeterangan(matched.Keterangan)),
			"no_ijazah":     helper.SanitizeUTF8(noIjazah),
			"no_keputusan":  helper.SanitizeUTF8(noKeputusan),
			"uploaded_by":   userID,
		}

		// Cek existing by NISN
		var existing models.ArsipIjazah
		tx := config.DB.Where("nisn = ?", nisn).First(&existing)
		if tx.Error != nil && !errors.Is(tx.Error, gorm.ErrRecordNotFound) {
			reason := "DB error ketika cek existing by NISN: " + tx.Error.Error()
			log.Printf("%s %s\n", logPrefix, reason)
			gagal = append(gagal, namaFileBaru+" ("+reason+")")
			helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
			_ = helper.DeleteFile(storageType, driveFileID)
			_ = os.Remove(newPath)
			continue
		}

		if tx.RowsAffected > 0 {
			// update existing
			if err := config.DB.Model(&existing).Updates(updateMap).Error; err != nil {
				reason := "Gagal update record ijazah: " + err.Error()
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
				_ = helper.DeleteFile(storageType, driveFileID)
				_ = os.Remove(newPath)
				continue
			}
		} else {
			// gunakan struct agar CreatedAt/UpdatedAt terisi otomatis
			ijazah := models.ArsipIjazah{
				NamaSiswa:    helper.SanitizeUTF8(matched.Nama),
				NISN:         nisn,
				TempatLahir:  helper.CapitalizeWords(helper.SanitizeUTF8(tempatLahir)),
				TanggalLahir: tanggalLahir,
				Kelas:        strings.ToUpper(helper.SanitizeUTF8(matched.Kelas)),
				TahunLulus:   helper.SanitizeUTF8(finalTahunLulus),
				NamaFile:     namaFileBaru,
				LinkDrive:    linkDrive,
				DriveFileID:  driveFileID,
				StorageType:  storageType,
				Keterangan:   helper.SanitizeUTF8(helper.NormalizeKeterangan(matched.Keterangan)),
				NoIjazah:     helper.SanitizeUTF8(noIjazah),
				NoKeputusan:  helper.SanitizeUTF8(noKeputusan),
				UploadedBy:   userID,
			}

			if err := config.DB.Create(&ijazah).Error; err != nil {
				reason := "Gagal menyimpan record ijazah: " + err.Error()
				log.Printf("%s %s\n", logPrefix, reason)
				gagal = append(gagal, namaFileBaru+" ("+reason+")")
				helper.LogGagalUpload(batchID, namaFileBaru, reason, userID, now)
				_ = helper.DeleteFile(storageType, driveFileID)
				_ = os.Remove(newPath)
				continue
			}
		}

		// Sinkron & audit SKL (sesuai versi lama) — jika SKL tidak ditemukan, catat sebagai WARNING saja.
		var skl models.SKL
		txSKL := config.DB.Where("nisn = ?", nisn).First(&skl)
		if txSKL.Error != nil {
			if errors.Is(txSKL.Error, gorm.ErrRecordNotFound) {
				// SKL tidak ditemukan — jangan anggap sebagai 'gagal' yang dikirim balik ke frontend.
				log.Printf("%s INFO: Tidak ditemukan SKL untuk NISN %s — lanjut simpan ijazah saja.", logPrefix, nisn)
				// Optional: simpan ke tabel audit/pengecualian khusus jika Anda ingin melacaknya
				// _ = config.DB.Create(&models.LogWarningBatch{ ... })
			} else {
				// DB error serius -> log warn agar bisa investigasi
				log.Printf("%s WARN: error cek SKL: %v\n", logPrefix, txSKL.Error)
				// tetapi jangan mengganggu proses upload ijazah; lanjutkan.
			}
		} else {
			// SKL ditemukan — lakukan audit & update bila perlu (sama seperti versi lama)
			namaSKL := strings.TrimSpace(skl.NamaSiswa)
			kelasSKL := strings.TrimSpace(strings.ToUpper(skl.Kelas))
			tahunSKL := strings.TrimSpace(skl.TahunLulus)

			namaIjazah := strings.TrimSpace(helper.SanitizeUTF8(matched.Nama))
			kelasIjazah := strings.TrimSpace(strings.ToUpper(helper.SanitizeUTF8(matched.Kelas)))
			tahunIjazah := strings.TrimSpace(finalTahunLulus)

			if namaSKL != namaIjazah || kelasSKL != kelasIjazah || tahunSKL != tahunIjazah {
				_ = config.DB.Create(&models.LogPerubahanIjazah{
					NISNSebelum:       skl.NISN,
					NISNSesudah:       nisn,
					NamaSebelum:       skl.NamaSiswa,
					NamaSesudah:       saveStringOrDefault(namaIjazah),
					TempatSebelum:     skl.TempatLahir,
					TempatSesudah:     tempatLahir,
					TanggalSebelum:    skl.TanggalLahir,
					TanggalSesudah:    tanggalLahir,
					KelasSebelum:      skl.Kelas,
					KelasSesudah:      saveStringOrDefault(kelasIjazah),
					TahunSebelum:      skl.TahunLulus,
					TahunSesudah:      saveStringOrDefault(tahunIjazah),
					KeteranganSebelum: skl.Keterangan,
					KeteranganSesudah: helper.SanitizeUTF8(helper.NormalizeKeterangan(matched.Keterangan)),
					UpdatedBy:         userID,
				})
			}

			// Update SKL fields (non-NISN)
			updateSKL := map[string]any{
				"nama_siswa":  namaIjazah,
				"kelas":       kelasIjazah,
				"tahun_lulus": tahunIjazah,
			}
			_ = config.DB.Model(&skl).Updates(updateSKL)
		}

		// Jika sampai sini, file dianggap sukses
		sukses = append(sukses, namaFileBaru)
		// hapus file lokal
		_ = os.Remove(newPath)
	} // end loop files

	// Simpan log akhir batch
	if err := config.DB.Create(&models.LogUploadBatchIjazah{
		BatchID:        batchID,
		Status:         "selesai",
		TotalFiles:     len(files),
		FilesProcessed: len(sukses) + len(gagal),
		FilesSukses:    len(sukses),
		FilesGagal:     len(gagal),
		Message:        "Batch upload selesai diproses.",
		StartTime:      now,
		FinishTime:     &now,
		UploadedBy:     userID,
	}).Error; err != nil {
		log.Printf("[WARN] Gagal menyimpan log upload batch: %v\n", err)
	}

	log.Printf("[INFO] Mengirim response ke frontend: sukses=%d gagal=%d", len(sukses), len(gagal))

	// Kembalikan hasil ke frontend (frontend akan menampilkan modal berisi daftar gagal)
	response := gin.H{
		"message":  "Batch upload selesai diproses.",
		"batch_id": batchID,
		"sukses":   sukses,
		"gagal":    gagal,
	}

	log.Printf("[DEBUG] JSON Response: %+v", response)

	c.JSON(http.StatusOK, response)
}

// saveStringOrDefault helper kecil untuk mencegah string kosong bila perlu
func saveStringOrDefault(s string) string {
	if strings.TrimSpace(s) == "" {
		return "-"
	}
	return s
}
