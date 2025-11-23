// File: backend/models/berkas_siswa.go
package models

import (
	"time"

	"gorm.io/gorm"
)

// BerkasSiswa menyimpan data arsip berkas per siswa
type BerkasSiswa struct {
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"-"`
	UpdatedAt time.Time      `json:"-"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`

	// Data Siswa (metadata)
	NamaSiswa   string `gorm:"size:255;index" json:"nama_siswa"`
	Induk       string `gorm:"type:varchar(20);index" json:"induk"`
	NISN        string `gorm:"type:varchar(20);uniqueIndex:idx_berkas_nisn" json:"nisn"`
	Kelas       string `gorm:"size:10;index" json:"kelas"`
	TahunAjaran string `gorm:"size:50" json:"tahun_ajaran"`

	// Status Kelengkapan Berkas
	BerkasIjazah string `gorm:"size:50" json:"berkas_ijazah"` // Contoh: ADA / TIDAK ADA / BLUR
	BerkasKK     string `gorm:"size:50" json:"berkas_kk"`     // Contoh: ADA / TIDAK ADA / BLUR
	Keterangan   string `gorm:"size:255" json:"keterangan"`

	// ✅ Data File Ijazah (SEBELUMNYA HANYA SATU FILE DIGANTI DENGAN INI)
	NamaFileIjazah    string `gorm:"size:255" json:"nama_file_ijazah"`
	LinkDriveIjazah   string `gorm:"size:500" json:"link_drive_ijazah"`
	DriveFileIDIjazah string `gorm:"size:255;index" json:"drive_file_id_ijazah"`

	// ✅ Data File KK
	NamaFileKK    string `gorm:"size:255" json:"nama_file_kk"`
	LinkDriveKK   string `gorm:"size:500" json:"link_drive_kk"`
	DriveFileIDKK string `gorm:"size:255;index" json:"drive_file_id_kk"`

	StorageType string `json:"storage_type" gorm:"type:varchar(20);default:'dropbox'"`
	UploadedBy  uint
}

// CompareBerkasSiswa (tidak ada perubahan pada logic, hanya field yang diverifikasi)
func CompareBerkasSiswa(a, b BerkasSiswa) bool {
	return a.NISN == b.NISN &&
		a.NamaSiswa == b.NamaSiswa &&
		a.Kelas == b.Kelas &&
		a.TahunAjaran == b.TahunAjaran &&
		a.BerkasIjazah == b.BerkasIjazah &&
		a.BerkasKK == b.BerkasKK &&
		a.Keterangan == b.Keterangan
}
