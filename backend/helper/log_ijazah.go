// backend/helper/log_ijazah.go
package helper

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"log"
	"time"
)

func ToUint(v interface{}) uint {
	if v == nil {
		return 0
	}
	switch val := v.(type) {
	case uint:
		return val
	case int:
		return uint(val)
	case int64:
		return uint(val)
	case uint64:
		return uint(val)
	case float64:
		return uint(val)
	}
	return 0
}

func getStr(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func LogRiwayatUpload(data models.ArsipIjazah, userID uint) {
	logEntry := models.LogPerubahanIjazah{
		Aksi:               "UPLOAD",
		UpdatedBy:          userID,
		NISNSebelum:        "-",
		NISNSesudah:        data.NISN,
		NamaSebelum:        "-",
		NamaSesudah:        data.NamaSiswa,
		TempatSebelum:      "-",
		TempatSesudah:      data.TempatLahir,
		TanggalSebelum:     data.TanggalLahir,
		TanggalSesudah:     data.TanggalLahir,
		KelasSebelum:       "-",
		KelasSesudah:       data.Kelas,
		TahunSebelum:       "-",
		TahunSesudah:       data.TahunLulus,
		KeteranganSebelum:  "-",
		KeteranganSesudah:  data.Keterangan,
		NoIjazahSebelum:    "-",
		NoIjazahSesudah:    getStr(data.NoIjazah),
		NoKeputusanSebelum: "-",
		NoKeputusanSesudah: data.NoKeputusan,
	}
	if err := config.DB.Create(&logEntry).Error; err != nil {
		log.Printf("[ERROR] Gagal menulis LogRiwayatUpload: %v", err)
	}
}

func LogRiwayatDelete(data models.ArsipIjazah, aksi string, userID uint) {
	logEntry := models.LogPerubahanIjazah{
		Aksi:               aksi,
		UpdatedBy:          userID,
		NISNSebelum:        data.NISN,
		NISNSesudah:        data.NISN,
		NamaSebelum:        data.NamaSiswa,
		NamaSesudah:        data.NamaSiswa,
		TempatSebelum:      data.TempatLahir,
		TempatSesudah:      data.TempatLahir,
		TanggalSebelum:     data.TanggalLahir,
		TanggalSesudah:     data.TanggalLahir,
		KelasSebelum:       data.Kelas,
		KelasSesudah:       data.Kelas,
		TahunSebelum:       data.TahunLulus,
		TahunSesudah:       data.TahunLulus,
		KeteranganSebelum:  data.Keterangan,
		KeteranganSesudah:  data.Keterangan,
		NoIjazahSebelum:    getStr(data.NoIjazah),
		NoIjazahSesudah:    getStr(data.NoIjazah),
		NoKeputusanSebelum: data.NoKeputusan,
		NoKeputusanSesudah: data.NoKeputusan,
	}
	if err := config.DB.Create(&logEntry).Error; err != nil {
		log.Printf("[ERROR] Gagal menulis LogRiwayatDelete: %v", err)
	}
}

func LogRiwayatRestore(data models.ArsipIjazah, userID uint) {
	LogRiwayatDelete(data, "RESTORE", userID)
}

// LogUploadFileIjazah mencatat riwayat upload (Sukses/Gagal) ke database
func LogUploadFileIjazah(batchID, namaFile, status, keterangan string, userID uint, start time.Time) {
	if batchID == "" {
		batchID = "unknown_batch"
	}
	if namaFile == "" {
		namaFile = "(unknown)"
	}
	if keterangan == "" {
		keterangan = "(tidak diketahui)"
	}

	// Default status jika kosong
	if status == "" {
		status = "INFO"
	}

	entry := models.LogUploadFileIjazah{
		BatchID:    batchID,
		NamaFile:   namaFile,
		Status:     status, // Field baru untuk filter Sukses/Gagal
		Keterangan: keterangan,
		UploadedBy: userID,
		StartTime:  start,
	}

	if err := config.DB.Create(&entry).Error; err != nil {
		log.Printf("[WARN] Gagal menulis log upload Ijazah ke DB: %v (status: %s, file: %s)", err, status, namaFile)
	}
}
