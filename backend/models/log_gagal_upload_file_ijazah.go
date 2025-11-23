// backend/models/log_gagal_upload_file_ijazah.go
package models

import (
	"time"

	"gorm.io/gorm"
)

// Fungsi: Menyimpan 1 baris untuk setiap file gagal
type LogGagalUploadFileIjazah struct {
	gorm.Model
	BatchID       string `gorm:"type:varchar(100);index"` // Banyak file bisa punya batch_id sama
	NamaFileGagal string `gorm:"type:varchar(255)"`
	AlasanGagal   string `gorm:"type:text"`
	StartTime     time.Time
	UploadedBy    uint
}
