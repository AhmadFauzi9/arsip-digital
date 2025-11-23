package models

import "gorm.io/gorm"

type MasterTahun struct {
	gorm.Model
	Id        uint   `json:"id" gorm:"primaryKey"`
	NamaTahun string `json:"nama_tahun" gorm:"unique;not null;size:50"`
}
