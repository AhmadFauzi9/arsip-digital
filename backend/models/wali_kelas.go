package models

import (
	"time"

	"gorm.io/gorm"
)

// WaliKelas menyimpan data pemetaan Kelas dan Wali Kelas
type WaliKelas struct {
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"-"`
	UpdatedAt time.Time      `json:"-"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`

	// Data Kelas & Wali Kelas
	Kelas         string `gorm:"uniqueIndex;size:10" json:"kelas"` // Contoh: 7-A
	NamaWaliKelas string `gorm:"size:255" json:"nama_wali_kelas"`  // Contoh: KUMALASARI, S.Pd

	// Gunakan int atau uint (int lebih umum didukung database standar)
	JumlahSiswa int `gorm:"type:int" json:"jumlah_siswa"`

	// Gunakan string agar angka '0' di depan tidak hilang dan Size 20 cukup untuk menampung +628... atau 08...
	NoHp string `gorm:"size:20" json:"no_hp"`
	// String agar bisa format "1990... 1 001" (spasi)
	NipNiy string `gorm:"size:50" json:"nip_niy"`

	TahunAjaran string `gorm:"size:50" json:"tahun_ajaran"` // Contoh: 2024-2025
}
