// FILE: backend/models/users.go
package models

import "gorm.io/gorm"

type User struct {
	gorm.Model
	Name     string `gorm:"type:varchar(100);uniqueIndex" json:"name"` // Username / NISN
	Email    string `gorm:"type:varchar(100)" json:"email"`            // Email (Boleh kosong untuk siswa)
	Role     string `gorm:"type:ENUM('admin','guru','superuser','siswa');not null;default:guru" json:"role"` // superuser / admin / guru / siswa
	Password string `json:"-"`

	// Relasi (Opsional, untuk memudahkan query preload)
	Guru  *Guru  `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"guru,omitempty"`
	Siswa *Siswa `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"siswa,omitempty"`
}
