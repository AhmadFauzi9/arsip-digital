// backend/models/log_upload_batch_ijazah.go
package models

import (
	"time"

	"gorm.io/gorm"
)

type LogUploadBatchIjazah struct {
	gorm.Model
	BatchID        string                `gorm:"type:varchar(100);uniqueIndex" json:"batch_id"`
	FileName       string                `gorm:"type:varchar(255)" json:"nama_file"`
	Status         string                `gorm:"type:varchar(50)" json:"status"`
	TotalFiles     int                   `json:"total_files"`
	FilesProcessed int                   `json:"files_processed"`
	FilesSukses    int                   `json:"files_sukses"`
	FilesGagal     int                   `json:"files_gagal"`
	Message        string                `gorm:"type:text" json:"message"`
	StartTime      time.Time             `json:"start_time"`
	FinishTime     *time.Time            `json:"finish_time"`
	UploadedBy     uint                  `json:"uploaded_by"`
	CreatedAt      time.Time             `json:"created_at"`
	Files          []LogUploadFileIjazah `gorm:"foreignKey:BatchID;references:BatchID" json:"files,omitempty"`
}

func (LogUploadBatchIjazah) TableName() string {
	return "log_upload_batch_ijazahs"
}
