// backend/helper/log_helper.go
package helper

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"log"
	"time"
)

// LogGagalUpload mencatat error upload file ke tabel LogGagalUploadFileIjazah.
// Fungsi ini dibuat aman dan tidak akan panic walaupun DB bermasalah.
func LogGagalUpload(batchID, namaFile, alasan string, userID uint, start time.Time) {
	if batchID == "" {
		batchID = "unknown_batch"
	}
	if namaFile == "" {
		namaFile = "(unknown)"
	}
	if alasan == "" {
		alasan = "(tidak diketahui)"
	}

	entry := models.LogGagalUploadFileIjazah{
		BatchID:       batchID,
		NamaFileGagal: namaFile,
		AlasanGagal:   alasan,
		UploadedBy:    userID,
		StartTime:     start,
	}

	if err := config.DB.Create(&entry).Error; err != nil {
		log.Printf("[WARN] Gagal menulis log upload gagal ke DB: %v (alasan: %s, file: %s)", err, alasan, namaFile)
	}
}
