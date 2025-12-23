package arsip_skls

import (
	"arsip-digital/backend/common"
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

var tahunLulusRegexSKL = regexp.MustCompile(`^\d{4}-\d{4}$`)

const MaxFilesPerBatch = 50

func UploadBatchSKL(c *gin.Context) {
	// 1. Setup Batch ID & User ID
	batchID := "batch_skl_" + time.Now().Format("20060102150405") + "_" + helper.GenerateRandomString(5)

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
			if parsed, err := strconv.Atoi(v); err == nil {
				userID = uint(parsed)
			}
		}
	}

	// 2. Persiapan Temp Dir
	tempDir := filepath.Join("tmp", "batch_skl", batchID)
	if err := os.MkdirAll(tempDir, 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat direktori sementara"})
		return
	}

	// 3. Proses Excel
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

	// 4. Proses ZIP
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

	// 5. Validasi Jumlah File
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

	// 6. Jalankan Proses Async (Goroutine)
	go processBatchSKLAsync(batchID, userID, tempDir, extractedDir, pdfFiles, siswaList, storageType)

	// 7. Return Response Cepat
	c.JSON(http.StatusOK, gin.H{
		"message":  "Batch upload SKL diterima dan sedang diproses di latar belakang.",
		"batch_id": batchID,
		"status":   "processing",
	})
}

// --- WORKER FUNCTION (OCR INTEGRATED) ---
func processBatchSKLAsync(batchID string, userID uint, tempDir, extractedDir string, files []os.DirEntry, siswaList []common.DataSiswaExel, storageType string) {
	defer os.RemoveAll(tempDir)

	totalFiles := len(files)
	var sukses, gagal []string
	now := time.Now()
	const MB = 1024 * 1024
	maxSizeMB := 1

	// Init Redis Progress
	updateRedisProgressSKL(batchID, "processing", 0, totalFiles, 0, 0)

	for i, f := range files {
		var (
			filePath     = filepath.Join(extractedDir, f.Name())
			errorReason  string
			ocrResult    models.OCRResult // UPDATED: Use Struct
			matchedSiswa *common.DataSiswaExel
			namaFileBaru string
			newPath      string
			existing     models.SKL
			uploadResult helper.UploadResult
			filePDF      *os.File
			save         models.SKL
		)

		// 1. Cek Ukuran
		fileStat, err := os.Stat(filePath)
		if err != nil {
			errorReason = "Gagal membaca file"
			goto HandleError
		}
		if float64(fileStat.Size())/float64(MB) > float64(maxSizeMB) {
			errorReason = fmt.Sprintf("Ukuran melebihi %dMB", maxSizeMB)
			goto HandleError
		}

		// 2. OCR & Parsing (NEW ENGINE)
		{
			// Panggil helper yang mengembalikan Struct
			ocrResult, err = helper.ScanOCR(filePath)
			if err != nil {
				errorReason = "Gagal memproses OCR: " + err.Error()
				goto HandleError
			}

			// Validasi Jenis Dokumen
			// Jika OCR mendeteksi IJAZAH, tolak (karena ini controller upload SKL)
			if ocrResult.JenjangPendidikan == "IJAZAH" {
				errorReason = "File terdeteksi sebagai IJAZAH (memiliki nomor ijazah). Harap upload di menu Ijazah."
				goto HandleError
			}
		}

		// 3. Matching Data (Prioritas Excel)
		{
			// Gunakan Nama dari OCR Struct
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

		// 4. Rename File
		namaFileBaru = fmt.Sprintf("SKL-%s-%s.pdf",
			strings.ReplaceAll(helper.SanitizeFileName(matchedSiswa.Nama), " ", "_"),
			matchedSiswa.NISN)
		newPath = filepath.Join(extractedDir, namaFileBaru)
		if err := os.Rename(filePath, newPath); err != nil {
			errorReason = "Gagal rename file"
			goto HandleError
		}

		// 5. Validasi NISN
		if len(matchedSiswa.NISN) != 10 {
			errorReason = "NISN harus 10 digit"
			os.Remove(newPath)
			goto HandleError
		}

		// Cek Duplikat NISN
		if err := config.DB.Where("nisn = ?", matchedSiswa.NISN).First(&existing).Error; err == nil {
			errorReason = fmt.Sprintf("Data SKL dengan NISN %s sudah ada (Duplikat)", matchedSiswa.NISN)
			os.Remove(newPath)
			goto HandleError
		}

		// 6. Upload Cloud
		filePDF, err = os.Open(newPath)
		if err != nil {
			errorReason = "Gagal membuka file"
			os.Remove(newPath)
			goto HandleError
		}
		uploadResult, err = helper.UploadFile(storageType, filePDF, namaFileBaru, "")
		filePDF.Close()
		if err != nil {
			errorReason = "Gagal upload: " + err.Error()
			os.Remove(newPath)
			goto HandleError
		}

		// 7. Simpan DB (Gabungkan data Excel dengan OCR jika Excel kosong)
		{
			// Tempat Lahir (Fallback ke OCR jika Excel kosong, tapi biasanya Excel lengkap)
			tempatLahir := matchedSiswa.TempatLahir
			if tempatLahir == "" && ocrResult.TempatLahir != "" {
				tempatLahir = ocrResult.TempatLahir
			}

			// Tanggal Lahir
			tanggalLahir := matchedSiswa.TanggalLahir
			// Jika Excel kosong, coba parse dari OCR
			if tanggalLahir.IsZero() && ocrResult.TanggalLahir != "" {
				if parsed, err := helper.ParseTanggalLahir(ocrResult.TanggalLahir); err == nil {
					tanggalLahir = parsed
				}
			}

			// Tahun Lulus
			finalTahunLulus := matchedSiswa.Tahun
			if finalTahunLulus == "" && ocrResult.TahunLulus != "" {
				tlClean := strings.ReplaceAll(ocrResult.TahunLulus, "/", "-")
				if tahunLulusRegexSKL.MatchString(tlClean) {
					finalTahunLulus = tlClean
				}
			}

			// Keterangan
			keterangan := matchedSiswa.Keterangan
			if keterangan == "" && ocrResult.Keterangan != "" {
				keterangan = ocrResult.Keterangan // "LULUS"
			}

			save = models.SKL{
				NamaSiswa:    helper.SanitizeUTF8(matchedSiswa.Nama),
				NISN:         helper.SanitizeUTF8(matchedSiswa.NISN),
				TempatLahir:  helper.CapitalizeWords(helper.SanitizeUTF8(tempatLahir)),
				TanggalLahir: tanggalLahir,
				Kelas:        strings.ToUpper(helper.SanitizeUTF8(matchedSiswa.Kelas)),
				TahunLulus:   helper.SanitizeUTF8(finalTahunLulus),
				NamaFile:     namaFileBaru,
				LinkDrive:    uploadResult.Link,
				DriveFileID:  uploadResult.FileID,
				StorageType:  storageType,
				Keterangan:   helper.SanitizeUTF8(helper.NormalizeKeterangan(keterangan)),
				UploadedBy:   userID,
			}
		}

		if err := config.DB.Create(&save).Error; err != nil {
			errorReason = "DB Error: " + err.Error()
			helper.DeleteFile(storageType, uploadResult.FileID)
			os.Remove(newPath)
			goto HandleError
		}

		helper.LogUploadFileSKL(batchID, namaFileBaru, "SUKSES", "Berhasil diproses via Batch", userID, now)

		// SUKSES
		sukses = append(sukses, namaFileBaru)
		os.Remove(newPath)
		updateRedisProgressSKL(batchID, "processing", i+1, totalFiles, len(sukses), len(gagal))
		continue

	HandleError:
		// GAGAL
		gagal = append(gagal, f.Name()+" ("+errorReason+")")
		helper.LogUploadFileSKL(batchID, f.Name(), "GAGAL", errorReason, userID, now)
		updateRedisProgressSKL(batchID, "processing", i+1, totalFiles, len(sukses), len(gagal))
	}

	// Finalisasi Status
	updateRedisProgressSKL(batchID, "completed", totalFiles, totalFiles, len(sukses), len(gagal))

	finalStatus := "selesai"
	if len(gagal) > 0 {
		if len(sukses) == 0 {
			finalStatus = "gagal total"
		} else {
			finalStatus = "gagal sebagian"
		}
	}

	_ = config.DB.Create(&models.LogUploadBatchSKL{
		BatchID:        batchID,
		Status:         finalStatus,
		TotalFiles:     totalFiles,
		FilesProcessed: len(sukses) + len(gagal),
		FilesSukses:    len(sukses),
		FilesGagal:     len(gagal),
		Message:        fmt.Sprintf("Batch SKL selesai. Sukses: %d, Gagal: %d", len(sukses), len(gagal)),
		StartTime:      now,
		FinishTime:     &now,
		UploadedBy:     userID,
		CreatedAt:      time.Now(),
	})
}

// Helper: Update Redis
func updateRedisProgressSKL(batchID, status string, processed, total, success, failed int) {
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
