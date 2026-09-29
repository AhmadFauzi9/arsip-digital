// backend/helper/log_ijazah.go
package helper

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"log"
	"time"
)

func ToUint(v interface{}) uint {
	if v == nil {
		return 0
	}
	switch val := v.(type) {
	case uint:
		return val
	case int:
		return uint(val)
	case int64:
		return uint(val)
	case uint64:
		return uint(val)
	case float64:
		return uint(val)
	}
	return 0
}

func getStr(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// LogRiwayatUpload dinonaktifkan: Log Riwayat Perubahan Ijazah hanya mencatat modifikasi (edit/update)
func LogRiwayatUpload(data models.ArsipIjazah, userID uint) {
	// No-op: riwayat hanya mencatat edit/update
}

// LogRiwayatDelete dinonaktifkan: riwayat hanya mencatat edit/update data
func LogRiwayatDelete(data models.ArsipIjazah, aksi string, userID uint) {
	// No-op: riwayat hanya mencatat edit/update
}

func LogRiwayatRestore(data models.ArsipIjazah, userID uint) {
	// No-op: riwayat hanya mencatat edit/update
}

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
