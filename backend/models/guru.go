// FILE: backend/models/guru.go
package models

import "gorm.io/gorm"

type Guru struct {
	gorm.Model
	UserID uint `gorm:"not null;uniqueIndex" json:"user_id"`
	Role   string `gorm:"type:ENUM('admin','guru','superuser');not null;default:guru" json:"role"`

	NamaLengkap  string `gorm:"type:varchar(150)" json:"nama_lengkap"`
	TempatLahir  string `gorm:"type:varchar(100)" json:"tempat_lahir"`
	TanggalLahir string `gorm:"type:date" json:"tanggal_lahir"`
	JenisKelamin string `gorm:"type:varchar(10)" json:"jenis_kelamin"`

	// ✅ Sesuai Request: Data Personal Guru ditambahkan di sini
	// Agar Guru Mapel biasa (non-wali kelas) juga bisa punya NIP & No HP
	NipNiy string `gorm:"type:varchar(50)" json:"nip_niy"` // String agar bisa format spasi "1990... 1 001"
	NoHp   string `gorm:"type:varchar(20)" json:"no_hp"`   // String agar '0' di depan tidak hilang

	// Relasi Many-to-Many ke Jabatan
	Jabatans []MasterJabatan `gorm:"many2many:guru_jabatans;" json:"jabatans"`

	// Relasi balik ke Wali Kelas (Opsional, untuk mempermudah query)
	WaliKelas *WaliKelas `gorm:"foreignKey:GuruID" json:"wali_kelas,omitempty"`
}
