// backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go
package arsip_ijazahs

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
	"github.com/go-redis/redis/v8"
)

var tahunLulusRegex = regexp.MustCompile(`^\d{4}-\d{4}$`)

const MaxFilesPerBatch = 50

func UploadIjazahBatch(c *gin.Context) {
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

	tempDir := filepath.Join("tmp", "batch_ijazah", batchID)
	if err := os.MkdirAll(tempDir, 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat direktori sementara"})
		return
	}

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

	go processBatchAsync(batchID, userID, tempDir, extractedDir, pdfFiles, siswaList, storageType)

	c.JSON(http.StatusOK, gin.H{
		"message":  "Batch upload diterima dan sedang diproses di latar belakang.",
		"batch_id": batchID,
		"status":   "processing",
	})
}

func CheckBatchStatus(c *gin.Context) {
	batchID := c.Param("batch_id")
	key := "batch_progress:" + batchID

	if config.RedisClient == nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Redis client not initialized"})
		return
	}

	val, err := config.RedisClient.Get(context.Background(), key).Result()
	if err == redis.Nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Batch ID tidak ditemukan atau sudah kadaluarsa"})
		return
	} else if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil status redis"})
		return
	}

	var statusData map[string]interface{}
	json.Unmarshal([]byte(val), &statusData)

	c.JSON(http.StatusOK, statusData)
}

func processBatchAsync(batchID string, userID uint, tempDir, extractedDir string, files []os.DirEntry, siswaList []common.DataSiswaExel, storageType string) {
	defer os.RemoveAll(tempDir)

	totalFiles := len(files)
	var sukses, gagal []string
	now := time.Now()
	const MB = 1024 * 1024
	maxSizeMB := 2

	updateRedisProgress(batchID, "processing", 0, totalFiles, 0, 0)

	for i, f := range files {
		// --- DEKLARASI VARIABEL DI AWAL LOOP ---
		var (
			filePath       = filepath.Join(extractedDir, f.Name())
			errorReason    string
			ocrData        map[string]string
			matchedSiswa   *common.DataSiswaExel
			namaFileBaru   string
			newPath        string
			existingByNISN models.ArsipIjazah
			existingNo     models.ArsipIjazah
			// PERBAIKAN 1: Gunakan struct helper.UploadResult, bukan pointer
			uploadResult helper.UploadResult
			filePDF      *os.File
			skl          models.SKL
			save         models.ArsipIjazah
		)
		// --------------------------------------------------------------------

		fileStat, err := os.Stat(filePath)
		if err != nil {
			errorReason = "Gagal membaca file"
			goto HandleError
		}
		if float64(fileStat.Size())/float64(MB) > float64(maxSizeMB) {
			errorReason = fmt.Sprintf("Ukuran melebihi %dMB", maxSizeMB)
			goto HandleError
		}

		// OCR & Parsing
		{
			outputOCR, _ := helper.ScanOCR(filePath)
			_ = json.Unmarshal([]byte(outputOCR), &ocrData)
		}

		{
			namaOCR := strings.ToUpper(ocrData["nama"])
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

		if len(matchedSiswa.NISN) != 10 {
			errorReason = "NISN harus 10 digit"
			os.Remove(newPath)
			goto HandleError
		}

		if err := config.DB.Where("nisn = ?", matchedSiswa.NISN).First(&existingByNISN).Error; err == nil {
			errorReason = fmt.Sprintf("Data NISN %s sudah ada (Duplikat)", matchedSiswa.NISN)
			os.Remove(newPath)
			goto HandleError
		}

		{
			noIjazah := helper.SanitizeUTF8(ocrData["no_ijazah"])
			if noIjazah != "" {
				if config.DB.Where("no_ijazah = ?", noIjazah).First(&existingNo).RowsAffected > 0 {
					errorReason = fmt.Sprintf("Nomor ijazah %s sudah ada", noIjazah)
					os.Remove(newPath)
					goto HandleError
				}
			}
		}

		filePDF, err = os.Open(newPath)
		if err != nil {
			errorReason = "Gagal membuka file"
			os.Remove(newPath)
			goto HandleError
		}
		// UploadFile mengembalikan (UploadResult, error)
		uploadResult, err = helper.UploadFile(storageType, filePDF, namaFileBaru, "")
		filePDF.Close()
		if err != nil {
			errorReason = "Gagal upload: " + err.Error()
			os.Remove(newPath)
			goto HandleError
		}

		{
			tempatLahir := ocrData["tempat_lahir"]
			if tempatLahir == "" {
				tempatLahir = matchedSiswa.TempatLahir
			}

			var tanggalLahir time.Time
			if tglStr := ocrData["tanggal_lahir"]; tglStr != "" {
				parsed, _ := helper.ParseTanggalLahir(tglStr)
				tanggalLahir = parsed
			} else {
				tanggalLahir = matchedSiswa.TanggalLahir
			}

			finalTahunLulus := matchedSiswa.Tahun
			if tl := ocrData["tahun_lulus"]; tl != "" && tahunLulusRegex.MatchString(tl) {
				finalTahunLulus = tl
			}

			noIjazah := helper.SanitizeUTF8(ocrData["no_ijazah"])
			if noIjazah == "" {
				noIjazah = "-"
			}

			save = models.ArsipIjazah{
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
				Keterangan:   helper.SanitizeUTF8(helper.NormalizeKeterangan(matchedSiswa.Keterangan)),
				NoIjazah:     noIjazah,
				NoKeputusan:  helper.SanitizeUTF8(ocrData["no_keputusan"]),
				UploadedBy:   userID,
			}
		}

		if err := config.DB.Create(&save).Error; err != nil {
			errorReason = "DB Error: " + err.Error()
			helper.DeleteFile(storageType, uploadResult.FileID)
			os.Remove(newPath)
			goto HandleError
		}

		if config.DB.Where("nisn = ?", save.NISN).First(&skl).RowsAffected > 0 {
			config.DB.Model(&skl).Updates(map[string]interface{}{
				"nama_siswa":    save.NamaSiswa,
				"kelas":         save.Kelas,
				"tahun_lulus":   save.TahunLulus,
				"link_drive":    save.LinkDrive,
				"drive_file_id": save.DriveFileID,
			})
		}

		sukses = append(sukses, namaFileBaru)
		os.Remove(newPath)
		updateRedisProgress(batchID, "processing", i+1, totalFiles, len(sukses), len(gagal))
		continue

	HandleError:
		gagal = append(gagal, f.Name()+" ("+errorReason+")")
		// PERBAIKAN 2: Gunakan nama model yang benar: LogGagalUploadFileIjazah
		_ = config.DB.Create(&models.LogGagalUploadFileIjazah{
			BatchID:       batchID,
			NamaFileGagal: f.Name(),
			AlasanGagal:   errorReason,
			UploadedBy:    userID,
			StartTime:     now,
		})
		updateRedisProgress(batchID, "processing", i+1, totalFiles, len(sukses), len(gagal))
	}

	updateRedisProgress(batchID, "completed", totalFiles, totalFiles, len(sukses), len(gagal))

	// PERBAIKAN 3: Gunakan nama model yang benar: LogUploadBatchIjazah
	_ = config.DB.Create(&models.LogUploadBatchIjazah{
		BatchID:        batchID,
		Status:         "selesai",
		TotalFiles:     totalFiles,
		FilesProcessed: len(sukses) + len(gagal),
		FilesSukses:    len(sukses),
		FilesGagal:     len(gagal),
		StartTime:      now,
		FinishTime:     &now,
		UploadedBy:     userID,
	})
}

func updateRedisProgress(batchID, status string, processed, total, success, failed int) {
	percentage := 0
	if total > 0 {
		percentage = int((float64(processed) / float64(total)) * 100)
	}

	payload := map[string]interface{}{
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
