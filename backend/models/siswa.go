// FILE: backend/models/siswa.go
package models

import "gorm.io/gorm"

type Siswa struct {
	gorm.Model
	UserID       uint   `gorm:"not null;uniqueIndex" json:"user_id"`
	NISN         string `gorm:"type:varchar(20);uniqueIndex" json:"nisn"`
	Induk        string `gorm:"type:varchar(20)" json:"induk"`
	NamaLengkap  string `gorm:"type:varchar(150)" json:"nama_lengkap"` // Sesuai Ijazah
	TempatLahir  string `gorm:"type:varchar(100)" json:"tempat_lahir"`
	TanggalLahir string `gorm:"type:date" json:"tanggal_lahir"`
	JenisKelamin string `gorm:"type:varchar(10)" json:"jenis_kelamin"`
}
