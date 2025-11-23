// backend/worker/batchWorker.go
package worker

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"context"
	"encoding/json"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// Worker untuk memproses 1 batch ijazah
func ProcessSingleIjazahBatch(job models.BatchJobPayload) {
	batchID := job.BatchID
	tempDir := job.TempDir
	zipPath := job.ZipPath
	userID := job.UserID
	siswaList := job.SiswaList

	log.Printf("Starting processing for batch ID: %s", batchID)

	defer func() {
		if r := recover(); r != nil {
			log.Printf("[FATAL] Worker panic recovered: %v", r)
			config.DB.Model(&models.LogUploadBatchIjazah{}).Where("batch_id = ?", batchID).Updates(map[string]interface{}{
				"status":      "Failed - Panic Crash",
				"finish_time": time.Now(),
			})
		}
	}()

	defer os.RemoveAll(tempDir)

	// Ekstrak ZIP
	extractedDir := filepath.Join(tempDir, "unzipped")
	if err := helper.ExtractZip(zipPath, extractedDir); err != nil {
		log.Printf("[ERROR] Gagal ekstrak ZIP batch %s: %v", batchID, err)
		config.DB.Model(&models.LogUploadBatchIjazah{}).Where("batch_id = ?", batchID).Updates(map[string]interface{}{
			"status":      "Failed - Extraction Error",
			"finish_time": time.Now(),
		})
		return
	}

	files, err := os.ReadDir(extractedDir)
	if err != nil {
		log.Printf("[ERROR] Gagal baca direktori %s: %v", extractedDir, err)
		config.DB.Model(&models.LogUploadBatchIjazah{}).Where("batch_id = ?", batchID).Updates(map[string]interface{}{
			"status":      "Failed - Read Dir Error",
			"finish_time": time.Now(),
		})
		return
	}

	var totalFiles, suksesCount, gagalCount int
	for _, f := range files {
		if !f.IsDir() && strings.HasSuffix(strings.ToLower(f.Name()), ".pdf") {
			totalFiles++
		}
	}

	config.DB.Model(&models.LogUploadBatchIjazah{}).Where("batch_id = ?", batchID).Updates(map[string]interface{}{
		"total_files": totalFiles,
		"status":      "Processing",
	})

	for _, f := range files {
		if f.IsDir() || !strings.HasSuffix(strings.ToLower(f.Name()), ".pdf") {
			continue
		}

		filePath := filepath.Join(extractedDir, f.Name())

		err := HandleSingleIjazahFile(filePath, batchID, userID, siswaList)
		if err != nil {
			log.Printf("[ERROR] Gagal proses file %s: %v", f.Name(), err)

			gagalCount++
			_ = config.DB.Create(&models.LogGagalUploadFileIjazah{
				BatchID:       batchID,
				NamaFileGagal: f.Name(),
				AlasanGagal:   err.Error(),
				UploadedBy:    userID,
				StartTime:     time.Now(),
			})
		} else {
			suksesCount++
		}

		totalProcessed := suksesCount + gagalCount

		// Update progres ke DB (ringkasan)
		config.DB.Model(&models.LogUploadBatchIjazah{}).Where("batch_id = ?", batchID).Updates(map[string]interface{}{
			"files_processed": totalProcessed,
		})

		// Publish progres tiap 10 file atau akhir batch
		if totalProcessed%10 == 0 || totalProcessed == totalFiles {
			progress := map[string]interface{}{
				"batch_id":        batchID,
				"status":          "Processing",
				"total_files":     totalFiles,
				"files_processed": totalProcessed,
				"files_sukses":    suksesCount,
				"files_gagal":     gagalCount,
			}
			publishBatchStatus(progress)
		}
	}

	// Update status akhir
	status := "Completed"
	if gagalCount > 0 {
		status = "Completed with Errors"
		if suksesCount == 0 {
			status = "Failed - All Files Failed"
		}
	}

	config.DB.Model(&models.LogUploadBatchIjazah{}).Where("batch_id = ?", batchID).Updates(map[string]interface{}{
		"status":          status,
		"files_sukses":    suksesCount,
		"files_gagal":     gagalCount,
		"files_processed": suksesCount + gagalCount,
		"finish_time":     time.Now(),
	})

	publishBatchStatus(map[string]interface{}{
		"batch_id":     batchID,
		"status":       status,
		"completed":    true,
		"files_sukses": suksesCount,
		"files_gagal":  gagalCount,
	})

	log.Printf("Batch %s selesai. Berhasil: %d, Gagal: %d", batchID, suksesCount, gagalCount)
}

// Redis pub/sub untuk notifikasi real-time
func publishBatchStatus(statusMessage interface{}) {
	jsonData, err := json.Marshal(statusMessage)
	if err != nil {
		return
	}
	ctx := context.Background()
	config.RedisClient.Publish(ctx, models.RedisBatchStatusChannel, jsonData)
}
