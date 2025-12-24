---
sidebar_position: 43
title: Controller Upload Batch Ijazah
sidebar_label: uploadBatchIjazahController.go
Slug: Arsip-Digital/backend/controllers/arsip_ijazahs/uploadBatchIjazahController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go`</Highlight>

Controller ini menerima upload batch (Excel + ZIP), melakukan validasi awal, lalu memproses file PDF secara **async** (goroutine). Selama proses, progres disimpan ke Redis agar frontend bisa memantau menggunakan `batch_id`.

---

## 🧾 Kontrak Input/Output

### Input (multipart/form-data)
- `data_excel` (wajib)
- `zip_file` (wajib)
- `storage_type` (opsional)

### Output cepat (HTTP 200)
Berisi `batch_id` dan status awal `"processing"`.

---

## 🧩 Alur Utama `UploadIjazahBatch`

1. Buat `batch_id` + ambil `user_id` dari context Gin.
2. Buat folder sementara `tmp/batch_ijazah/<batch_id>`.
3. Simpan Excel, validasi, parse menjadi `siswaList`.
4. Simpan ZIP, validasi, extract ke folder `unzipped/`.
5. Hitung jumlah PDF, maksimal 50.
6. Tentukan `storageType`.
7. Jalankan worker async `processBatchAsync(...)`.
8. Kembalikan respon cepat berisi `batch_id`.

---

## ⚙️ Worker `processBatchAsync` (Ringkas)

Per PDF:
- cek ukuran (maks 2MB)
- OCR scan (`helper.ScanOCR` ➜ `models.OCRResult`)
- tolak jika dokumen terdeteksi SKL
- match nama ke Excel (OCR dulu, fallback nama file)
- rename jadi `IJAZAH-<Nama>-<NISN>.pdf`
- validasi NISN & cek duplikat NISN dan (opsional) duplikat no_ijazah
- upload ke storage + simpan record `models.ArsipIjazah`
- log sukses/gagal per file
- update progres Redis

Akhir proses:
- Redis status jadi `completed`
- ringkasan batch disimpan ke `models.LogUploadBatchIjazah`

---

## 🔁 Diagram High-Level

```mermaid
flowchart TD
  A[HTTP POST upload_batch] --> B[Validasi Excel & ZIP]
  B --> C[Extract ZIP]
  C --> D[Validasi PDF <= 50]
  D --> E[Return batch_id]
  E --> F[processBatchAsync goroutine]
  F --> G[Loop OCR+match+upload+DB]
  G --> H[Update Redis progress]
  F --> I[Save batch summary ke DB]
```

---

## ✅ Full Code (Sumber Utuh)

~~~go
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
)

var tahunLulusRegex = regexp.MustCompile(`^\d{4}-\d{4}$`)

const MaxFilesPerBatch = 50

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

	// 6. Start Async Processing
	go processBatchAsync(batchID, userID, tempDir, extractedDir, pdfFiles, siswaList, storageType)

	c.JSON(http.StatusOK, gin.H{
		"message":  "Batch upload diterima dan sedang diproses di latar belakang.",
		"batch_id": batchID,
		"status":   "processing",
	})
}

// --- WORKER FUNCTION (UPDATED FOR NEW OCR ENGINE) ---
func processBatchAsync(batchID string, userID uint, tempDir, extractedDir string, files []os.DirEntry, siswaList []common.DataSiswaExel, storageType string) {
	defer os.RemoveAll(tempDir)

	totalFiles := len(files)
	var sukses, gagal []string
	now := time.Now()
	const MB = 1024 * 1024
	maxSizeMB := 2

	updateRedisProgress(batchID, "processing", 0, totalFiles, 0, 0)

	for i, f := range files {
		var (
			filePath       = filepath.Join(extractedDir, f.Name())
			errorReason    string
			ocrResult      models.OCRResult // UPDATED: Pakai struct
			matchedSiswa   *common.DataSiswaExel
			namaFileBaru   string
			newPath        string
			existingByNISN models.ArsipIjazah
			existingNo     models.ArsipIjazah
			uploadResult   helper.UploadResult
			filePDF        *os.File
			skl            models.SKL
			save           models.ArsipIjazah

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
			ocrResult, err = helper.ScanOCR(filePath)
			if err != nil {
				errorReason = "Gagal memproses OCR: " + err.Error()
				goto HandleError
			}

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

		// Cek Duplikat NISN
		if err := config.DB.Where("nisn = ?", matchedSiswa.NISN).First(&existingByNISN).Error; err == nil {
			errorReason = fmt.Sprintf("Data NISN %s sudah ada (Duplikat)", matchedSiswa.NISN)
			os.Remove(newPath)
			goto HandleError
		}

		// --- LOGIKA NO IJAZAH (POINTER & UNIQUE) ---
		rawNoIjazah = helper.SanitizeUTF8(ocrResult.NomorIjazah)

		if rawNoIjazah != "" && rawNoIjazah != "-" {
			if config.DB.Where("no_ijazah = ?", rawNoIjazah).First(&existingNo).RowsAffected > 0 {
				errorReason = fmt.Sprintf("Nomor ijazah %s sudah digunakan oleh siswa lain", rawNoIjazah)
				os.Remove(newPath)
				goto HandleError
			}
			finalNoIjazah = &rawNoIjazah
		}

		// Upload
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

		// Prepare DB Data
		{
			tempatLahir := ocrResult.TempatLahir
			if tempatLahir == "" {
				tempatLahir = matchedSiswa.TempatLahir
			}

			var tanggalLahir time.Time
			if tglStr := ocrResult.TanggalLahir; tglStr != "" {
				parsed, _ := helper.ParseTanggalLahir(tglStr)
				tanggalLahir = parsed
			} else {
				tanggalLahir = matchedSiswa.TanggalLahir
			}

			finalTahunLulus := matchedSiswa.Tahun
			if tl := ocrResult.TahunLulus; tl != "" {
				tlClean := strings.ReplaceAll(tl, "/", "-")
				if tahunLulusRegex.MatchString(tlClean) {
					finalTahunLulus = tlClean
				}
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
				NoIjazah:     finalNoIjazah,
				NoKeputusan:  helper.SanitizeUTF8(ocrResult.NomorKeputusan),
				UploadedBy:   userID,
			}
		}

		if err := config.DB.Create(&save).Error; err != nil {
			errorReason = "DB Error: " + err.Error()
			helper.DeleteFile(storageType, uploadResult.FileID)
			os.Remove(newPath)
			goto HandleError
		}

		// Update data SKL jika ada
		var skl models.SKL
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

	finalStatus := "selesai"
	if len(gagal) > 0 {
		if len(sukses) == 0 {
			finalStatus = "gagal total"
		} else {
			finalStatus = "gagal sebagian"
		}
	}

	_ = config.DB.Create(&models.LogUploadBatchIjazah{
		BatchID:        batchID,
		Status:         finalStatus,
		TotalFiles:     totalFiles,
		FilesProcessed: len(sukses) + len(gagal),
		FilesSukses:    len(sukses),
		FilesGagal:     len(gagal),
		Message:        fmt.Sprintf("Batch selesai. Sukses: %d, Gagal: %d", len(sukses), len(gagal)),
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
~~~
