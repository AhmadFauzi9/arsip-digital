// FILE: backend/models/wali_kelas.go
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

	// 1. Data Kelas
	Kelas       string `gorm:"uniqueIndex;size:10" json:"kelas"` // Contoh: 7-A
	TahunAjaran string `gorm:"size:50" json:"tahun_ajaran"`      // Contoh: 2024-2025

	// ✅ Sesuai Request: Jumlah Siswa ada di sini karena milik Kelas
	JumlahSiswa int `gorm:"type:int" json:"jumlah_siswa"`

	// 2. Relasi ke Guru (Pengganti NamaWaliKelas string)
	// Kita gunakan ID agar jika nama guru berubah/typo, data tetap aman
	GuruID uint `gorm:"not null" json:"guru_id"`
	Guru   Guru `gorm:"foreignKey:GuruID;constraint:OnUpdate:CASCADE,OnDelete:RESTRICT;" json:"guru"`

	// Catatan: NoHp dan NipNiy tidak ditulis disini agar tidak duplikat,
	// tapi akan otomatis terambil lewat relasi 'Guru' di atas.
}
