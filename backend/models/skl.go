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
	Kelas        string       `gorm:"column:kelas" json:"kelas"`
	KelasID      *uint        `gorm:"column:kelas_id;index" json:"kelas_id"`
	KelasRef     *MasterKelas `gorm:"foreignKey:KelasID;references:Id;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"kelas_ref,omitempty"`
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
