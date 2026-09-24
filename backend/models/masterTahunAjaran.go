package models

import "time"

type MasterTahunAjaran struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	Kode      string    `gorm:"size:20;unique;not null" json:"kode"` // 2024/2025
	IsActive  bool      `json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (MasterTahunAjaran) TableName() string {
	return "master_tahun_ajarans"
}
