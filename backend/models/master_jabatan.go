package models

import "gorm.io/gorm"

type MasterJabatan struct {
	gorm.Model
	NamaJabatan string `gorm:"type:varchar(150);unique" json:"nama_jabatan"`
	// Contoh isi: "Koordinator Media", "Humas", "Pembina Pramuka"
}
