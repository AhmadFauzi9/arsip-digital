// Model ArsipIjazah merepresentasikan data inti ijazah (nama, NISN, tempat & tanggal lahir, kelas, tahun lulus, nama file, link Google Drive, dll).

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
	Kelas        string
	TahunLulus   string
	NamaFile     string
	NoIjazah     string `gorm:"type:varchar(100);unique;"`
	NoKeputusan  string
	Keterangan   string
	LinkDrive    string
	DriveFileID  string
	StorageType  string `json:"storage_type" gorm:"type:varchar(20);default:'dropbox'"`
	UploadedBy   uint
}

// CompareIjazah membandingkan apakah dua data ArsipIjazah identik.
// untuk validasi update atau logging perubahan data.
func CompareIjazah(a, b ArsipIjazah) bool {
	return a.NamaSiswa == b.NamaSiswa &&
		a.NISN == b.NISN &&
		a.TempatLahir == b.TempatLahir &&
		a.TanggalLahir.Equal(b.TanggalLahir) &&
		a.Kelas == b.Kelas &&
		a.TahunLulus == b.TahunLulus &&
		a.Keterangan == b.Keterangan
}
