package models

import "gorm.io/gorm"

type MasterMapel struct {
	gorm.Model
	Nama string `gorm:"type:varchar(120);not null;uniqueIndex" json:"nama"`
}
