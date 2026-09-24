package models

import (
	"time"

	"gorm.io/gorm"
)

// tabel arsip_ijazahs
type ArsipIjazah struct {
	gorm.Model
	NamaSiswa    string
	NISN         string `gorm:"type:varchar(20);uniqueIndex:idx_user_nisn"`
	TempatLahir  string
	TanggalLahir time.Time `gorm:"type:date"`
	Kelas        string       `gorm:"column:kelas" json:"kelas"`
	KelasID      *uint        `gorm:"column:kelas_id;index" json:"kelas_id"`
	KelasRef     *MasterKelas `gorm:"foreignKey:KelasID;references:Id;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"kelas_ref,omitempty"`
	TahunLulus   string
	NamaFile     string
	// UBAH DI SINI: Gunakan pointer *string agar bisa menyimpan NULL di database
	NoIjazah    *string `gorm:"type:varchar(100);unique"`
	NoKeputusan string
	Keterangan  string
	LinkDrive   string
	DriveFileID string
	StorageType string `json:"storage_type" gorm:"type:varchar(20);default:'dropbox'"`
	UploadedBy  uint
}

// CompareIjazah membandingkan apakah dua data ArsipIjazah identik.
func CompareIjazah(a, b ArsipIjazah) bool {
	// Helper untuk membandingkan pointer string dengan aman
	matchNoIjazah := false
	if a.NoIjazah == nil && b.NoIjazah == nil {
		matchNoIjazah = true
	} else if a.NoIjazah != nil && b.NoIjazah != nil {
		matchNoIjazah = *a.NoIjazah == *b.NoIjazah
	}

	return a.NamaSiswa == b.NamaSiswa &&
		a.NISN == b.NISN &&
		a.TempatLahir == b.TempatLahir &&
		a.TanggalLahir.Equal(b.TanggalLahir) &&
		a.Kelas == b.Kelas &&
		a.TahunLulus == b.TahunLulus &&
		matchNoIjazah && // Gunakan logika pointer
		a.Keterangan == b.Keterangan
}
