// FILE: backend/models/berkas_siswa.go
package models

import (
	"time"

	"gorm.io/gorm"
)

type BerkasSiswa struct {
	ID uint `gorm:"primaryKey" json:"id"`

	// Nama siswa di-index => wajib VARCHAR (jangan TEXT/LONGTEXT)
	NamaSiswa string `gorm:"type:varchar(255);index" json:"nama_siswa"`

	// ✅ ikut unique agar konsisten dengan MySQL (dan supaya restore bisa validasi juga)
	// UniqueIndex pada string => wajib VARCHAR dengan length jelas
	Induk string `gorm:"type:varchar(20);column:induk;uniqueIndex:idx_berkas_induk" json:"induk"`

	// ✅ sudah unique
	NISN string `gorm:"type:varchar(20);column:nisn;uniqueIndex:idx_berkas_nisn" json:"nisn"`

	// Kelas/TahunAjaran sering difilter => aman dibuat VARCHAR juga
	Kelas       string       `gorm:"type:varchar(20);column:kelas;index" json:"kelas"`
	KelasID     *uint        `gorm:"column:kelas_id;index" json:"kelas_id"`
	KelasRef    *MasterKelas `gorm:"foreignKey:KelasID;references:Id;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"kelas_ref,omitempty"`
	TahunAjaran string       `gorm:"type:varchar(50);column:tahun_ajaran;index" json:"tahun_ajaran"`
	Keterangan  string `gorm:"type:varchar(255);column:keterangan" json:"keterangan"`

	HasIjazahDepan         bool   `gorm:"column:has_ijazah_depan" json:"has_ijazah_depan"`
	NamaFileIjazahDepan    string `gorm:"type:varchar(255);column:nama_file_ijazah_depan" json:"nama_file_ijazah_depan"`
	LinkDriveIjazahDepan   string `gorm:"type:varchar(500);column:link_drive_ijazah_depan" json:"link_drive_ijazah_depan"`
	DriveFileIDIjazahDepan string `gorm:"type:varchar(255);column:drive_file_id_ijazah_depan" json:"drive_file_id_ijazah_depan"`

	HasIjazahBelakang         bool   `gorm:"column:has_ijazah_belakang" json:"has_ijazah_belakang"`
	NamaFileIjazahBelakang    string `gorm:"type:varchar(255);column:nama_file_ijazah_belakang" json:"nama_file_ijazah_belakang"`
	LinkDriveIjazahBelakang   string `gorm:"type:varchar(500);column:link_drive_ijazah_belakang" json:"link_drive_ijazah_belakang"`
	DriveFileIDIjazahBelakang string `gorm:"type:varchar(255);column:drive_file_id_ijazah_belakang" json:"drive_file_id_ijazah_belakang"`

	HasKK         bool   `gorm:"column:has_kk" json:"has_kk"`
	NamaFileKK    string `gorm:"type:varchar(255);column:nama_file_kk" json:"nama_file_kk"`
	LinkDriveKK   string `gorm:"type:varchar(500);column:link_drive_kk" json:"link_drive_kk"`
	DriveFileIDKK string `gorm:"type:varchar(255);column:drive_file_id_kk;index" json:"drive_file_id_kk"`

	// Legacy (biar aman kalau kolom lama masih ada)
	HasIjazah      bool   `gorm:"column:has_ijazah" json:"has_ijazah"`
	IjazahFileName string `gorm:"type:varchar(255);column:ijazah_file_name" json:"ijazah_file_name"`
	LinkDrive      string `gorm:"type:varchar(500);column:link_drive" json:"link_drive"`
	DriveFileID    string `gorm:"type:varchar(255);column:drive_file_id" json:"drive_file_id"`

	StorageType string `gorm:"type:varchar(20);column:storage_type" json:"storage_type"`
	UploadedBy  uint   `gorm:"column:uploaded_by" json:"uploaded_by"`

	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"deleted_at"`
}
