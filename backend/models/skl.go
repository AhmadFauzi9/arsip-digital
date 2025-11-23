package models

import (
	"time"

	"gorm.io/gorm"
)

type SKL struct {
	gorm.Model
	NamaSiswa    string
	NISN         string `gorm:"type:varchar(20);uniqueIndex:idx_user_nisn"`
	TempatLahir  string
	TanggalLahir time.Time `gorm:"type:date"`
	Kelas        string
	TahunLulus   string
	Keterangan   string
	NamaFile     string
	LinkDrive    string
	DriveFileID  string
	StorageType  string `json:"storage_type" gorm:"type:varchar(20);default:'DROPBOX'"`
	CreatedAt    time.Time
	UpdatedAt    time.Time
	DeletedAt    gorm.DeletedAt
	UploadedBy   uint
}
