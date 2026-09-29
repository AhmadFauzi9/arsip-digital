package arsip_ijazahs

import (
	"arsip-digital/backend/common"
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

var tahunLulusRegex = regexp.MustCompile(`^\d{4}-\d{4}$`)

const MaxFilesPerBatch = 50

// TD-009 FIXED: Concurrency semaphore untuk membatasi beban CPU/RAM OCR simultan
var batchUploadSem = make(chan struct{}, 2)

func UploadIjazahBatch(c *gin.Context) {
	// 1. Setup ID & User
	batchID := "batch_" + time.Now().Format("20060102150405") + "_" + helper.GenerateRandomString(5)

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

	// 2. Setup Temp Directory
	tempDir := filepath.Join("tmp", "batch_ijazah", batchID)
	if err := os.MkdirAll(tempDir, 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat direktori sementara"})
		return
	}

	// 3. Process Excel
	excelFile, err := c.FormFile("data_excel")
	if err != nil {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusBadRequest, gin.H{"error": "File Excel tidak ditemukan"})
		return
	}
	excelPath := filepath.Join(tempDir, excelFile.Filename)
	if err := c.SaveUploadedFile(excelFile, excelPath); err != nil {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file Excel"})
		return
	}
	if !helper.IsValidExcelFile(excelPath) {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusBadRequest, gin.H{"error": "File Excel tidak valid"})
		return
	}
	siswaList, err := helper.ParseExcelSiswa(excelPath)
	if err != nil {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	// 4. Process Zip
	zipFile, err := c.FormFile("zip_file")
	if err != nil {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusBadRequest, gin.H{"error": "File ZIP tidak ditemukan"})
		return
	}
	zipPath := filepath.Join(tempDir, zipFile.Filename)
	if err := c.SaveUploadedFile(zipFile, zipPath); err != nil {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ZIP"})
		return
	}
	if !helper.IsValidZipFile(zipPath) {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusBadRequest, gin.H{"error": "File ZIP tidak valid"})
		return
	}
	extractedDir := filepath.Join(tempDir, "unzipped")
	if err := helper.ExtractZip(zipPath, extractedDir); err != nil {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengekstrak ZIP: " + err.Error()})
		return
	}

	// 5. Validate File Count
	allFiles, _ := os.ReadDir(extractedDir)
	var pdfFiles []os.DirEntry
	for _, f := range allFiles {
		if !f.IsDir() && strings.HasSuffix(strings.ToLower(f.Name()), ".pdf") {
			pdfFiles = append(pdfFiles, f)
		}
	}

	totalFiles := len(pdfFiles)
	if totalFiles > MaxFilesPerBatch {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusBadRequest, gin.H{
			"error": fmt.Sprintf("Jumlah file dalam ZIP (%d) melebihi batas maksimal (%d file). Silakan pecah menjadi beberapa batch.", totalFiles, MaxFilesPerBatch),
		})
		return
	}
	if totalFiles == 0 {
		os.RemoveAll(tempDir)
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tidak ditemukan file PDF dalam file ZIP."})
		return
	}

	storageType := c.PostForm("storage_type")
	if storageType == "" {
		storageType = helper.GetCurrentStorageType()
	}
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// TD-009 FIXED: Pre-create tracking record di DB sebelum proses async dimulai
	now := time.Now()
	_ = config.DB.Create(&models.LogUploadBatchIjazah{
		BatchID:        batchID,
		FileName:       zipFile.Filename,
		Status:         "processing",
		TotalFiles:     totalFiles,
		FilesProcessed: 0,
		FilesSukses:    0,
		FilesGagal:     0,
		Message:        "Batch sedang diproses di antrean worker",
		StartTime:      now,
		UploadedBy:     userID,
	})

	// 6. Start Async Processing dengan managed bounded semaphore (TD-009)
	go func() {
		batchUploadSem <- struct{}{}
		defer func() { <-batchUploadSem }()

		processBatchAsync(batchID, userID, tempDir, extractedDir, pdfFiles, siswaList, storageType)
	}()

	c.JSON(http.StatusOK, gin.H{
		"message":  "Batch upload diterima dan sedang diproses di latar belakang.",
		"batch_id": batchID,
		"status":   "processing",
	})
}

// --- WORKER FUNCTION (UPDATED FOR NEW OCR ENGINE) ---
func processBatchAsync(batchID string, userID uint, tempDir, extractedDir string, files []os.DirEntry, siswaList []common.DataSiswaExel, storageType string) {
	defer os.RemoveAll(tempDir)

	// TD-009 FIXED: Supervisor panic recovery mencegah batch menggantung
	defer func() {
		if r := recover(); r != nil {
			log.Printf("[PANIC RECOVER] processBatchAsync batchID=%s: %v", batchID, r)
			finish := time.Now()
			config.DB.Model(&models.LogUploadBatchIjazah{}).Where("batch_id = ?", batchID).Updates(map[string]any{
				"status":      "gagal total",
				"message":     fmt.Sprintf("Worker panic crash: %v", r),
				"finish_time": &finish,
			})
			updateRedisProgress(batchID, "failed", len(files), len(files), 0, len(files))
		}
	}()

	totalFiles := len(files)
	var sukses, gagal []string
	now := time.Now()
	const MB = 1024 * 1024
	maxSizeMB := 2
	targetFolder := config.GetEnv("DROPBOX_MAIN_FOLDER", "/Arsip Ijazah")

	updateRedisProgress(batchID, "processing", 0, totalFiles, 0, 0)

	for i, f := range files {
		var (
			filePath     = filepath.Join(extractedDir, f.Name())
			errorReason  string
			ocrResult    models.OCRResult // UPDATED: Pakai struct
			matchedSiswa *common.DataSiswaExel
			namaFileBaru string
			newPath      string
			filePDF      *os.File
			skl          models.SKL
			save         models.ArsipIjazah

			// Variabel untuk No Ijazah Pointer
			finalNoIjazah *string
			rawNoIjazah   string
		)

		fileStat, err := os.Stat(filePath)
		if err != nil {
			errorReason = "Gagal membaca file"
			goto HandleError
		}
		if float64(fileStat.Size())/float64(MB) > float64(maxSizeMB) {
			errorReason = fmt.Sprintf("Ukuran melebihi %dMB", maxSizeMB)
			goto HandleError
		}

		// 1. OCR & Parsing (NEW IMPLEMENTATION)
		{
			// Panggil helper yang mengembalikan Struct
			ocrResult, err = helper.ScanOCR(filePath)
			if err != nil {
				errorReason = "Gagal memproses OCR: " + err.Error()
				goto HandleError
			}

			// Validasi Jenis Dokumen via Struct
			if ocrResult.JenjangPendidikan == "SKL" {
				errorReason = "File terdeteksi sebagai SKL (Surat Keterangan Lulus). Harap upload di menu SKL."
				goto HandleError
			}
		}

		// 2. Matching Data (Pakai Field Struct)
		{
			namaOCR := strings.ToUpper(ocrResult.NamaSiswa)
			if namaOCR != "" && helper.IsValidNama(namaOCR) {
				matchedSiswa = helper.MatchNamaWithExcel(namaOCR, siswaList)
			}
			if matchedSiswa == nil {
				matchedSiswa = helper.MatchNamaWithExcel(helper.NormalizeNama(f.Name()), siswaList)
			}
		}

		if matchedSiswa == nil {
			errorReason = "Tidak cocok dengan data Excel"
			goto HandleError
		}

		namaFileBaru = fmt.Sprintf("IJAZAH-%s-%s.pdf",
			strings.ReplaceAll(helper.SanitizeFileName(matchedSiswa.Nama), " ", "_"),
			matchedSiswa.NISN)
		newPath = filepath.Join(extractedDir, namaFileBaru)
		if err := os.Rename(filePath, newPath); err != nil {
			errorReason = "Gagal rename file"
			goto HandleError
		}

		// Validasi NISN
		if len(matchedSiswa.NISN) != 10 {
			errorReason = "NISN harus 10 digit"
			os.Remove(newPath)
			goto HandleError
		}

		// Cek Duplikat NISN (termasuk data yang sudah masuk Trash / soft delete)
		if msg, found, err := CheckDuplicateNISNMessage(matchedSiswa.NISN, matchedSiswa.Nama); err != nil {
			errorReason = "Gagal memeriksa duplikat NISN: " + err.Error()
			os.Remove(newPath)
			goto HandleError
		} else if found {
			errorReason = msg
			os.Remove(newPath)
			goto HandleError
		}

		// --- LOGIKA NO IJAZAH (POINTER & UNIQUE) ---
		rawNoIjazah = helper.SanitizeUTF8(ocrResult.NomorIjazah) // Ambil dari struct

		if rawNoIjazah != "" && rawNoIjazah != "-" {

			// Cek unik No Ijazah (termasuk data yang sudah masuk Trash / soft delete)
			if msg, found, err := CheckDuplicateNoIjazahMessage(rawNoIjazah, matchedSiswa.Nama); err != nil {
				errorReason = "Gagal memeriksa duplikat Nomor Ijazah: " + err.Error()
				os.Remove(newPath)
				goto HandleError
			} else if found {
				errorReason = msg
				os.Remove(newPath)
				goto HandleError
			}

			// Assign alamat string ke pointer
			finalNoIjazah = &rawNoIjazah
		}
		// --------------------------------------------------------

		// Prepare DB Data
		{
			tempatLahir := matchedSiswa.TempatLahir
			if tempatLahir == "" {
				tempatLahir = ocrResult.TempatLahir
			}

			// Prioritaskan tanggal lahir dari data Excel (matchedSiswa)
			tanggalLahir := matchedSiswa.TanggalLahir
			// Jika dari Excel kosong, fallback ke hasil scan OCR
			if tanggalLahir.IsZero() && ocrResult.TanggalLahir != "" {
				if parsed, err := helper.ParseTanggalLahir(ocrResult.TanggalLahir); err == nil && !parsed.IsZero() {
					tanggalLahir = parsed
				}
			}

			// Cegah Error 1292 MySQL jika tanggal masih zero (0001-01-01 -> 0000-00-00)
			if tanggalLahir.IsZero() {
				tanggalLahir = time.Date(1970, 1, 1, 0, 0, 0, 0, time.UTC)
			}

			finalTahunLulus := matchedSiswa.Tahun
			if tl := ocrResult.TahunLulus; tl != "" {
				tlClean := strings.ReplaceAll(tl, "/", "-")
				if tahunLulusRegex.MatchString(tlClean) {
					finalTahunLulus = tlClean
				}
			}

				matchedKelas := strings.ToUpper(helper.SanitizeUTF8(matchedSiswa.Kelas))
				var kelasID *uint
				if mk := helper.EnsureMasterKelas(matchedKelas, helper.SanitizeUTF8(finalTahunLulus)); mk != nil {
					kelasID = &mk.ID
				}

				save = models.ArsipIjazah{
					NamaSiswa:    helper.SanitizeUTF8(matchedSiswa.Nama),
					NISN:         helper.SanitizeUTF8(matchedSiswa.NISN),
					TempatLahir:  helper.CapitalizeWords(helper.SanitizeUTF8(tempatLahir)),
					TanggalLahir: tanggalLahir,
					Kelas:        matchedKelas,
					KelasID:      kelasID,
					TahunLulus:   helper.SanitizeUTF8(finalTahunLulus),
				NamaFile:     namaFileBaru,
				StorageType:  storageType,
				Keterangan:   helper.SanitizeUTF8(helper.NormalizeKeterangan(matchedSiswa.Keterangan)),
				NoIjazah:     finalNoIjazah,                                 // Pointer
				NoKeputusan:  helper.SanitizeUTF8(ocrResult.NomorKeputusan), // NEW
				UploadedBy:   userID,
			}
		}

		// Upload & Simpan Transaksional (Rollback otomatis jika DB gagal)
		filePDF, err = os.Open(newPath)
		if err != nil {
			errorReason = "Gagal membuka file"
			os.Remove(newPath)
			goto HandleError
		}

		_, err = helper.SafeUploadWithRollback(storageType, filePDF, namaFileBaru, targetFolder, func(uploadRes helper.UploadResult) error {
			save.LinkDrive = uploadRes.Link
			save.DriveFileID = uploadRes.FileID
			return config.DB.Create(&save).Error
		})
		filePDF.Close()

		if err != nil {
			os.Remove(newPath)
			// Jika error duplikat (1062), tampilkan pesan yang lebih informatif (termasuk status Trash)
			if friendly, ok := TryBuildFriendlyDuplicateMessageFromDBErr(err, save.NamaSiswa); ok {
				errorReason = friendly
			} else {
				errorReason = err.Error()
			}
			goto HandleError
		}

		// Update data SKL jika ada
		if config.DB.Where("nisn = ?", save.NISN).First(&skl).RowsAffected > 0 {
			config.DB.Model(&skl).Updates(map[string]any{
				"nama_siswa":    save.NamaSiswa,
				"kelas":         save.Kelas,
				"tahun_lulus":   save.TahunLulus,
				"link_drive":    save.LinkDrive,
				"drive_file_id": save.DriveFileID,
			})
		}

		helper.LogUploadFileIjazah(batchID, namaFileBaru, "SUKSES", "Berhasil diproses via Batch", userID, now)

		sukses = append(sukses, namaFileBaru)
		os.Remove(newPath)
		updateRedisProgress(batchID, "processing", i+1, totalFiles, len(sukses), len(gagal))
		continue

	HandleError:
		gagal = append(gagal, f.Name()+" ("+errorReason+")")
		helper.LogUploadFileIjazah(batchID, f.Name(), "GAGAL", errorReason, userID, now)
		updateRedisProgress(batchID, "processing", i+1, totalFiles, len(sukses), len(gagal))
	}

	updateRedisProgress(batchID, "completed", totalFiles, totalFiles, len(sukses), len(gagal))

	finalStatus := "SUKSES"
	summaryMessage := "Semua file berhasil diverifikasi dan disimpan."
	if len(gagal) > 0 {
		if len(sukses) == 0 {
			finalStatus = "GAGAL"
			summaryMessage = fmt.Sprintf("Semua file (%d) gagal diproses, periksa detail.", len(gagal))
		} else {
			finalStatus = "PARSIAL"
			summaryMessage = fmt.Sprintf("Terdapat %d file gagal diproses, periksa detail.", len(gagal))
		}
	}

	// TD-009 FIXED: Update record status akhir batch yang telah diinisialisasi
	finishNow := time.Now()
	config.DB.Model(&models.LogUploadBatchIjazah{}).Where("batch_id = ?", batchID).Updates(map[string]any{
		"status":          finalStatus,
		"files_processed": len(sukses) + len(gagal),
		"files_sukses":    len(sukses),
		"files_gagal":     len(gagal),
		"message":         summaryMessage,
		"finish_time":     &finishNow,
	})
}

func updateRedisProgress(batchID, status string, processed, total, success, failed int) {
	percentage := 0
	if total > 0 {
		percentage = int((float64(processed) / float64(total)) * 100)
	}

	payload := map[string]any{
		"status":          status,
		"total_files":     total,
		"files_processed": processed,
		"files_sukses":    success,
		"files_gagal":     failed,
		"percentage":      percentage,
	}

	jsonPayload, _ := json.Marshal(payload)
	key := "batch_progress:" + batchID

	if config.RedisClient != nil {
		config.RedisClient.Set(context.Background(), key, jsonPayload, 1*time.Hour)
	}
}
