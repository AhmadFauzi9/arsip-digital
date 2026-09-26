// backend/models/log_perubahan_ijazah.go
package models

import (
	"arsip-digital/backend/config"
	"fmt"
	"strconv"
	"time"

	"gorm.io/gorm"
)

type LogPerubahanIjazah struct {
	gorm.Model
	Aksi               string    `gorm:"type:varchar(20);column:aksi;default:'UPDATE'" json:"Aksi"`
	NISNSebelum        string    `json:"NISNSebelum"`
	NISNSesudah        string    `json:"NISNSesudah"`
	NamaSebelum        string    `json:"NamaSebelum"`
	NamaSesudah        string    `json:"NamaSesudah"`
	TempatSebelum      string    `json:"TempatSebelum"`
	TempatSesudah      string    `json:"TempatSesudah"`
	TanggalSebelum     time.Time `json:"TanggalSebelum"`
	TanggalSesudah     time.Time `json:"TanggalSesudah"`
	KelasSebelum       string    `json:"KelasSebelum"`
	KelasSesudah       string    `json:"KelasSesudah"`
	TahunSebelum       string    `json:"TahunSebelum"`
	TahunSesudah       string    `json:"TahunSesudah"`
	KeteranganSebelum  string    `json:"KeteranganSebelum"`
	KeteranganSesudah  string    `json:"KeteranganSesudah"`
	NoIjazahSebelum    string    `json:"NoIjazahSebelum"`
	NoIjazahSesudah    string    `json:"NoIjazahSesudah"`
	NoKeputusanSebelum string    `json:"NoKeputusanSebelum"`
	NoKeputusanSesudah string    `json:"NoKeputusanSesudah"`
	UpdatedBy          uint      `json:"UpdatedBy"`
}

// Helper: Mengubah *string (pointer) menjadi string biasa.
// Jika nil, kembalikan tanda "-"
func getStringFromPtr(ptr *string) string {
	if ptr == nil {
		return "-"
	}
	return *ptr
}

func SimpanLogPerubahanIjazah(lama ArsipIjazah, baru ArsipIjazah, uploadedBy string) error {
	db := config.DB

	logEntry := LogPerubahanIjazah{
		Aksi:              "UPDATE",
		NISNSebelum:       lama.NISN,
		NISNSesudah:       baru.NISN,
		NamaSebelum:       lama.NamaSiswa,
		NamaSesudah:       baru.NamaSiswa,
		TempatSebelum:     lama.TempatLahir,
		TempatSesudah:     baru.TempatLahir,
		TanggalSebelum:    lama.TanggalLahir.UTC(),
		TanggalSesudah:    baru.TanggalLahir.UTC(),
		KelasSebelum:      lama.Kelas,
		KelasSesudah:      baru.Kelas,
		TahunSebelum:      lama.TahunLulus,
		TahunSesudah:      baru.TahunLulus,
		KeteranganSebelum: lama.Keterangan,
		KeteranganSesudah: baru.Keterangan,
		// PERBAIKAN: Gunakan helper untuk konversi pointer ke string
		NoIjazahSebelum:    getStringFromPtr(lama.NoIjazah),
		NoIjazahSesudah:    getStringFromPtr(baru.NoIjazah),
		NoKeputusanSebelum: lama.NoKeputusan,
		NoKeputusanSesudah: baru.NoKeputusan,
	}

	// Konversi uploadedBy ke uint
	uploaderID64, err := strconv.ParseUint(uploadedBy, 10, 64)

	// PERBAIKAN LOGIKA: Error dicek jika TIDAK nil
	if err != nil {
		return fmt.Errorf("gagal mengonversi uploadedBy '%s' ke uint: %w", uploadedBy, err)
	}

	logEntry.UpdatedBy = uint(uploaderID64)

	return db.Create(&logEntry).Error
}
