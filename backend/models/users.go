package models

import "gorm.io/gorm"

// tabel users
type User struct {
	gorm.Model        // ✅ Sudah menggunakan gorm.Model → otomatis ada ID, CreatedAt, dll.
	Name       string `gorm:"type:varchar(100)" json:"name"` // ← konsisten dengan frontend (was: "username")
	Email      string `gorm:"type:varchar(100);unique" json:"email"`
	Role       string `gorm:"type:varchar(50)" json:"role"` // admin / guru / karyawan
	Password   string `json:"-"`                            // disembunyikan saat di-encode JSON
}