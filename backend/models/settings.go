package models

import "gorm.io/gorm"

type Setting struct {
	gorm.Model
	ID    uint   `gorm:"primaryKey"`
	Key   string `gorm:"column:setting_key;type:varchar(191);uniqueIndex"`
	Value string `gorm:"type:text"`
}
