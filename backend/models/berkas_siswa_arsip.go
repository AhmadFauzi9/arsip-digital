// FILE: backend/models/berkas_siswa_arsip.go
package models

import "time"

// BerkasSiswaArsip: tabel arsip (read-only via API).
//
// Kenapa tidak embed BerkasSiswa?
//   - Model BerkasSiswa memiliki uniqueIndex untuk NISN (idx_berkas_nisn).
//     Jika di-embed, constraint unik itu ikut terbentuk di tabel arsip dan bisa
//     menghambat penyimpanan histori lintas tahun ajaran.
//
// Struktur sengaja mirip BerkasSiswa agar UI bisa reuse field yang sama.
// Tabel arsip idealnya hanya menyediakan endpoint GET (list/detail/view/download)
// tanpa POST/PUT/PATCH/DELETE (lihat diskusi di PDF).
type BerkasSiswaArsip struct {
	ID        uint      `gorm:"primarykey" json:"id"`
	CreatedAt time.Time `json:"-"`
	UpdatedAt time.Time `json:"-"`

	// Metadata Siswa
	NamaSiswa   string `gorm:"size:255;index" json:"nama_siswa"`
	Induk       string `gorm:"type:varchar(20);index" json:"induk"`
	NISN        string `gorm:"type:varchar(20);index" json:"nisn"`
	Kelas       string `gorm:"size:10;index" json:"kelas"`
	TahunAjaran string `gorm:"size:50;index" json:"tahun_ajaran"`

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

	// Audit arsip
	OriginalID uint      `gorm:"index" json:"original_id"`
	ArchivedAt time.Time `gorm:"index" json:"archived_at"`
	ArchivedBy *uint     `gorm:"index" json:"archived_by,omitempty"`
}

func (BerkasSiswaArsip) TableName() string {
	return "berkas_siswa_arsip"
}
