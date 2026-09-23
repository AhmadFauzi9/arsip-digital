package models

import "gorm.io/gorm"

type MasterKoordinator struct {
	gorm.Model
	Nama string `gorm:"type:varchar(150);not null;uniqueIndex" json:"nama"`
}
