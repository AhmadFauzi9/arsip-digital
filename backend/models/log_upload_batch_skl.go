package models

import "time"

type LogUploadBatchSKL struct {
	ID             uint       `gorm:"primaryKey" json:"id"`
	BatchID        string     `gorm:"type:varchar(100);uniqueIndex" json:"batch_id"`
	Status         string     `gorm:"type:varchar(50)" json:"status"`
	TotalFiles     int        `json:"total_files"`
	FilesProcessed int        `json:"files_processed"`
	FilesSukses    int        `json:"files_sukses"`
	FilesGagal     int        `json:"files_gagal"`
	Message        string     `gorm:"type:text" json:"message"`
	StartTime      time.Time  `json:"start_time"`
	FinishTime     *time.Time `json:"finish_time"`
	UploadedBy     uint       `json:"uploaded_by"`
	CreatedAt      time.Time  `json:"created_at"`
}
