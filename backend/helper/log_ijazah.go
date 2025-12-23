// backend/helper/log_ijazah.go
package helper

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"log"
	"time"
)

// LogUploadFileIjazah mencatat riwayat upload (Sukses/Gagal) ke database
func LogUploadFileIjazah(batchID, namaFile, status, keterangan string, userID uint, start time.Time) {
	if batchID == "" {
		batchID = "unknown_batch"
	}
	if namaFile == "" {
		namaFile = "(unknown)"
	}
	if keterangan == "" {
		keterangan = "(tidak diketahui)"
	}

	// Default status jika kosong
	if status == "" {
		status = "INFO"
	}

	entry := models.LogUploadFileIjazah{
		BatchID:    batchID,
		NamaFile:   namaFile,
		Status:     status, // Field baru untuk filter Sukses/Gagal
		Keterangan: keterangan,
		UploadedBy: userID,
		StartTime:  start,
	}

	if err := config.DB.Create(&entry).Error; err != nil {
		log.Printf("[WARN] Gagal menulis log upload Ijazah ke DB: %v (status: %s, file: %s)", err, status, namaFile)
	}
}
