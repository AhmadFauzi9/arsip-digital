package models

import "time"

type MasterKelas struct {
	ID            uint               `gorm:"primaryKey" json:"id"`
	Tingkat       int                `json:"tingkat"` // 7,8,9
	NamaKelas     string             `gorm:"size:10;not null" json:"nama_kelas"`
	TahunAjaranID *uint              `json:"tahun_ajaran_id"`
	TahunAjaran   *MasterTahunAjaran `gorm:"foreignKey:TahunAjaranID" json:"tahun_ajaran,omitempty"`
	WaliKelasID   *uint              `json:"wali_kelas_id"`
	WaliKelas     *Guru              `gorm:"foreignKey:WaliKelasID" json:"wali_kelas,omitempty"`
	CreatedAt     time.Time          `json:"created_at"`
	UpdatedAt     time.Time          `json:"updated_at"`
}

func (MasterKelas) TableName() string {
	return "master_kelas"
}

// Kelas is an alias to MasterKelas for backward compatibility and semantic clarity
type Kelas = MasterKelas
