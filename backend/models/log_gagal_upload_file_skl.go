// backend/models/log_gagal_upload_file_skl.go
package models

import "time"

type LogGagalUploadFileSKL struct {
	ID            uint      `gorm:"primaryKey" json:"id"`
	BatchID       string    `gorm:"type:varchar(100);index" json:"batch_id"`
	NamaFileGagal string    `gorm:"type:varchar(255)" json:"nama_file_gagal"`
	AlasanGagal   string    `gorm:"type:text" json:"alasan_gagal"`
	UploadedBy    uint      `json:"uploaded_by"`
	StartTime     time.Time `json:"start_time"`
	CreatedAt     time.Time `json:"created_at"`
}
