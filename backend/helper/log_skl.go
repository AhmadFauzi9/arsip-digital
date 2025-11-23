// backend/helper/log_skl.go
package helper

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"log"
	"time"
)

// LogGagalUploadSKL mencatat error upload file SKL ke tabel LogGagalUploadFileSKL.
// Fungsi ini aman dipanggil walau ada field kosong atau error DB.
func LogGagalUploadSKL(batchID, namaFile, alasan string, userID uint, start time.Time) {
	if batchID == "" {
		batchID = "unknown_batch"
	}
	if namaFile == "" {
		namaFile = "(unknown)"
	}
	if alasan == "" {
		alasan = "(tidak diketahui)"
	}

	entry := models.LogGagalUploadFileSKL{
		BatchID:       batchID,
		NamaFileGagal: namaFile,
		AlasanGagal:   alasan,
		UploadedBy:    userID,
		StartTime:     start,
	}

	if err := config.DB.Create(&entry).Error; err != nil {
		log.Printf("[WARN] Gagal menulis log gagal upload SKL ke DB: %v (alasan: %s, file: %s)", err, alasan, namaFile)
	}
}
