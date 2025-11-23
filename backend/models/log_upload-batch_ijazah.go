// backend/models/log_batch_upload_ijazah.go
package models

import (
	"time"

	"gorm.io/gorm"
)

// Fungsi: Menyimpan 1 baris untuk setiap batch upload, berisi informasi global:
type LogUploadBatchIjazah struct {
	gorm.Model
	BatchID        string `gorm:"type:varchar(100);uniqueIndex"`
	Status         string `gorm:"type:varchar(50)"` // "selesai", "gagal sebagian", "gagal total"
	TotalFiles     int    // Total file dalam ZIP
	FilesProcessed int    // Jumlah file diproses
	FilesSukses    int    // Jumlah sukses
	FilesGagal     int    // Jumlah gagal
	Message        string `gorm:"type:text"`
	StartTime      time.Time
	FinishTime     *time.Time
	UploadedBy     uint
}
