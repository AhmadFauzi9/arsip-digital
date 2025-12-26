// FILE: backend/models/berkas_siswa_arsip.go
package models

import "time"

// BerkasSiswaArsip memakai skema BerkasSiswa (embed) supaya semua metadata & file
// tersalin apa adanya, namun disimpan di table terpisah yang read-only via API.
//
// Catatan:
// - Saat memindahkan data, set arsip.ID = 0 agar auto-increment membuat ID baru.
// - Simpan OriginalID agar bisa ditelusuri ke record asal (opsional tapi berguna).
type BerkasSiswaArsip struct {
	BerkasSiswa

	OriginalID uint      `gorm:"index" json:"original_id"`
	ArchivedAt time.Time `gorm:"index" json:"archived_at"`
	ArchivedBy *uint     `gorm:"index" json:"archived_by,omitempty"`
}

func (BerkasSiswaArsip) TableName() string {
	return "berkas_siswa_arsip"
}
