// FILE: backend/models/berkas_siswa_trash.go
package models

import "time"

// Tabel trash terpisah supaya uniq (NISN/Induk) di tabel aktif tidak menghalangi input baru
// setelah data dihapus, namun histori tetap ada di trash.
type BerkasSiswaTrash struct {
	ID uint `gorm:"primaryKey" json:"id"`

	OriginalID uint `gorm:"column:original_id;index" json:"original_id"`

	// Jangan biarkan default (bisa jadi TEXT/LONGTEXT). Kunci ke VARCHAR.
	NamaSiswa string `gorm:"type:varchar(255);column:nama_siswa" json:"nama_siswa"`

	// Kolom ini pakai index => wajib VARCHAR juga
	Induk string `gorm:"type:varchar(20);column:induk;index" json:"induk"`
	NISN  string `gorm:"type:varchar(20);column:nisn;index" json:"nisn"`

	Kelas       string `gorm:"type:varchar(20);column:kelas;index" json:"kelas"`
	TahunAjaran string `gorm:"type:varchar(50);column:tahun_ajaran;index" json:"tahun_ajaran"`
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
	DriveFileIDKK string `gorm:"type:varchar(255);column:drive_file_id_kk" json:"drive_file_id_kk"`

	// Legacy
	HasIjazah      bool   `gorm:"column:has_ijazah" json:"has_ijazah"`
	IjazahFileName string `gorm:"type:varchar(255);column:ijazah_file_name" json:"ijazah_file_name"`
	LinkDrive      string `gorm:"type:varchar(500);column:link_drive" json:"link_drive"`
	DriveFileID    string `gorm:"type:varchar(255);column:drive_file_id" json:"drive_file_id"`

	StorageType string `gorm:"type:varchar(20);column:storage_type" json:"storage_type"`
	UploadedBy  uint   `gorm:"column:uploaded_by" json:"uploaded_by"`

	DeletedAt time.Time `gorm:"column:deleted_at;index" json:"deleted_at"`
	DeletedBy *uint     `gorm:"column:deleted_by" json:"deleted_by"`
}
