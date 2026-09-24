// backend/models/log_gagal_upload_file_skl.go
package models

import (
	"time"

	"gorm.io/gorm"
)

type LogUploadFileSKL struct {
	gorm.Model
	BatchID    string `gorm:"type:varchar(100);index"`
	NamaFile   string `gorm:"type:varchar(255)"`
	Status     string `gorm:"type:varchar(20);index"`
	Keterangan string `gorm:"type:text"`
	StartTime  time.Time
	UploadedBy uint
}

func (LogUploadFileSKL) TableName() string {
	return "log_gagal_upload_file_skls"
}
