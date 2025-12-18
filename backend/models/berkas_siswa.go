// FILE: backend/models/berkas_siswa.go
package models

import (
	"time"

	"gorm.io/gorm"
)

type BerkasSiswa struct {
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"-"`
	UpdatedAt time.Time      `json:"-"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`

	// Metadata Siswa
	NamaSiswa   string `gorm:"size:255;index" json:"nama_siswa"`
	Induk       string `gorm:"type:varchar(20);index" json:"induk"`
	NISN        string `gorm:"type:varchar(20);uniqueIndex:idx_berkas_nisn" json:"nisn"`
	Kelas       string `gorm:"size:10;index" json:"kelas"`
	TahunAjaran string `gorm:"size:50" json:"tahun_ajaran"`

	// Status Global
	Keterangan string `gorm:"size:255" json:"keterangan"`

	// --- FILE 1: IJAZAH BAGIAN DEPAN (Identitas) ---
	HasIjazahDepan         bool   `gorm:"default:false" json:"has_ijazah_depan"`
	NamaFileIjazahDepan    string `gorm:"size:255" json:"nama_file_ijazah_depan"`
	LinkDriveIjazahDepan   string `gorm:"size:500" json:"link_drive_ijazah_depan"`
	DriveFileIDIjazahDepan string `gorm:"size:255" json:"drive_file_id_ijazah_depan"`

	// --- FILE 2: IJAZAH BAGIAN BELAKANG (Transkrip Nilai) ---
	HasIjazahBelakang         bool   `gorm:"default:false" json:"has_ijazah_belakang"`
	NamaFileIjazahBelakang    string `gorm:"size:255" json:"nama_file_ijazah_belakang"`
	LinkDriveIjazahBelakang   string `gorm:"size:500" json:"link_drive_ijazah_belakang"`
	DriveFileIDIjazahBelakang string `gorm:"size:255" json:"drive_file_id_ijazah_belakang"`

	// --- FILE 3: KARTU KELUARGA (KK) ---
	HasKK         bool   `gorm:"default:false" json:"has_kk"`
	NamaFileKK    string `gorm:"size:255" json:"nama_file_kk"`
	LinkDriveKK   string `gorm:"size:500" json:"link_drive_kk"`
	DriveFileIDKK string `gorm:"size:255;index" json:"drive_file_id_kk"`

	StorageType string `json:"storage_type" gorm:"type:varchar(20);default:'dropbox'"`
	UploadedBy  uint   `json:"uploaded_by"`
}

func CompareBerkasSiswa(a, b BerkasSiswa) bool {
	return a.NISN == b.NISN &&
		a.NamaSiswa == b.NamaSiswa &&
		a.Kelas == b.Kelas &&
		a.TahunAjaran == b.TahunAjaran &&
		a.HasIjazahDepan == b.HasIjazahDepan &&
		a.HasIjazahBelakang == b.HasIjazahBelakang &&
		a.HasKK == b.HasKK &&
		a.DriveFileIDIjazahDepan == b.DriveFileIDIjazahDepan &&
		a.DriveFileIDIjazahBelakang == b.DriveFileIDIjazahBelakang &&
		a.DriveFileIDKK == b.DriveFileIDKK &&
		a.Keterangan == b.Keterangan
}
