package models

import "gorm.io/gorm"

type MasterKelas struct {
	gorm.Model
	Id        uint   `json:"id" gorm:"primaryKey"`
	NamaKelas string `json:"nama_kelas" gorm:"unique;not null;size:50"`
}

// Kelas is an alias to MasterKelas for backward compatibility and semantic clarity
type Kelas = MasterKelas
