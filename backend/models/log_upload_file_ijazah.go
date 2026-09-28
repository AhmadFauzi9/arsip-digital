// backend/models/log_upload_file_ijazah.go
package models

import (
	"time"

	"gorm.io/gorm"
)

type LogUploadFileIjazah struct {
	gorm.Model
	BatchID    string    `gorm:"type:varchar(100);index" json:"batch_id"`
	NamaFile   string    `gorm:"type:varchar(255)" json:"nama_file"`
	Status     string    `gorm:"type:varchar(20);index" json:"status"`
	Keterangan string    `gorm:"type:text" json:"keterangan"`
	StartTime  time.Time `json:"start_time"`
	UploadedBy uint      `json:"uploaded_by"`
}

func (LogUploadFileIjazah) TableName() string {
	return "log_upload_file_ijazahs"
}
