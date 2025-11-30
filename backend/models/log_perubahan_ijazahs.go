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
	NISNSebelum        string
	NISNSesudah        string
	NamaSebelum        string
	NamaSesudah        string
	TempatSebelum      string
	TempatSesudah      string
	TanggalSebelum     time.Time
	TanggalSesudah     time.Time
	KelasSebelum       string
	KelasSesudah       string
	TahunSebelum       string
	TahunSesudah       string
	KeteranganSebelum  string
	KeteranganSesudah  string
	NoIjazahSebelum    string
	NoIjazahSesudah    string
	NoKeputusanSebelum string
	NoKeputusanSesudah string
	UpdatedBy          uint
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
