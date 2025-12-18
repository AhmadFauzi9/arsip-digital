// FILE: backend/controllers/berkas_siswa/deleteBerkasSiswaController.go
package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"net/http"
	"path"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// Helper untuk memindahkan/me-rename satu file ke Trash
func archiveOneFile(storageType string, berkas *models.BerkasSiswa, tipeFile string) (string, error) {
	var driveID *string
	var namaFile *string

	// Mapping ke Field Struct Baru
	switch tipeFile {
	case "IJAZAH_DEPAN":
		driveID = &berkas.DriveFileIDIjazahDepan
		namaFile = &berkas.NamaFileIjazahDepan
	case "IJAZAH_BELAKANG":
		driveID = &berkas.DriveFileIDIjazahBelakang
		namaFile = &berkas.NamaFileIjazahBelakang
	case "KK":
		driveID = &berkas.DriveFileIDKK
		namaFile = &berkas.NamaFileKK
	default:
		return "", fmt.Errorf("tipe file tidak valid")
	}

	// Cek apakah file ada
	if driveID == nil || *driveID == "" {
		return "", nil
	}

	archiveName := fmt.Sprintf("ARCHIVE_%s_%s_%d", tipeFile, *namaFile, time.Now().UnixNano())
	var trashFolderName string
	var newID string
	var err error

	// Proses pemindahan sesuai Storage Type
	switch storageType {
	case "DROPBOX":
		trashFolderName = config.GetEnv("DROPBOX_TRASH_BERKAS_SISWA_FOLDER", "/Trash Arsip Berkas Siswa")
		if err = helper.PastikanFolderDropbox(trashFolderName); err != nil {
			return *driveID, fmt.Errorf("gagal memastikan folder trash Dropbox: %w", err)
		}
		newPath := path.Join(trashFolderName, archiveName)
		if err = helper.MoveFile(storageType, *driveID, newPath); err != nil {
			// Jika gagal move, jangan stop, return error tapi biarkan ID lama
			return *driveID, fmt.Errorf("gagal memindahkan file %s Dropbox: %w", tipeFile, err)
		}
		newID = newPath

	case "GOOGLE_DRIVE":
		trashFolderName = config.GetEnv("DRIVE_TRASH_BERKAS_SISWA_FOLDER", "Trash Arsip Berkas Siswa")
		trashFolderID, e := helper.PastikanFolderGoogleDrive(trashFolderName)
		if e != nil {
			return *driveID, e
		}

		if e = helper.MoveFile(storageType, *driveID, trashFolderID); e != nil {
			return *driveID, e
		}
		if e = helper.RenameFile(storageType, *driveID, archiveName); e != nil {
			return *driveID, e
		}
		newID = *driveID

	case "IDCLOUDHOST":
		trashFolderName = config.GetEnv("IDCLOUDHOST_TRASH_BERKAS_SISWA_FOLDER", "/Trash Arsip Berkas Siswa")
		if err = helper.PastikanFolderIdCloudHost(trashFolderName); err != nil {
			return *driveID, err
		}

		newPath := path.Join(trashFolderName, archiveName)
		if err = helper.MoveFile(storageType, *driveID, newPath); err != nil {
			return *driveID, err
		}
		newID = newPath

	default:
		return *driveID, nil
	}

	*namaFile = archiveName
	return newID, nil
}

// 🗑️ SoftDeleteBerkasSiswa: Memindahkan semua file (Depan, Belakang, KK) ke trash dan soft-delete data DB
func SoftDeleteBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	var berkas models.BerkasSiswa

	if err := config.DB.First(&berkas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// Archive Ijazah Depan
	newIDDepan, err := archiveOneFile(storageType, &berkas, "IJAZAH_DEPAN")
	if err == nil && newIDDepan != "" {
		berkas.DriveFileIDIjazahDepan = newIDDepan
		berkas.HasIjazahDepan = false
	}

	// Archive Ijazah Belakang
	newIDBelakang, err := archiveOneFile(storageType, &berkas, "IJAZAH_BELAKANG")
	if err == nil && newIDBelakang != "" {
		berkas.DriveFileIDIjazahBelakang = newIDBelakang
		berkas.HasIjazahBelakang = false
	}

	// Archive KK
	newIDKK, err := archiveOneFile(storageType, &berkas, "KK")
	if err == nil && newIDKK != "" {
		berkas.DriveFileIDKK = newIDKK
		berkas.HasKK = false
	}

	// Soft Delete Record
	if err := config.DB.Delete(&berkas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal soft-delete data: " + err.Error()})
		return
	}

	// Simpan perubahan path file di record yang sudah di-soft delete
	config.DB.Save(&berkas)

	c.JSON(http.StatusOK, gin.H{"message": "Data siswa dan berkas berhasil diarsipkan (soft-deleted)."})
}

// 🆕 SoftDeleteBerkasSiswaByClass: Bulk soft delete per kelas
func SoftDeleteBerkasSiswaByClass(c *gin.Context) {
	var req struct {
		Kelas string `json:"kelas" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Request tidak valid: " + err.Error()})
		return
	}

	kelas := strings.TrimSpace(req.Kelas)
	var siswaList []models.BerkasSiswa
	if err := config.DB.Where("kelas = ?", kelas).Find(&siswaList).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data siswa."})
		return
	}

	if len(siswaList) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tidak ada data siswa untuk kelas tersebut."})
		return
	}

	successCount := 0
	var errors []string

	for _, siswa := range siswaList {
		storageType := strings.ToUpper(strings.TrimSpace(siswa.StorageType))
		if storageType == "" {
			storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
		}

		// Archive Files
		archiveOneFile(storageType, &siswa, "IJAZAH_DEPAN")
		archiveOneFile(storageType, &siswa, "IJAZAH_BELAKANG")
		archiveOneFile(storageType, &siswa, "KK")

		// Update Flags
		siswa.HasIjazahDepan = false
		siswa.HasIjazahBelakang = false
		siswa.HasKK = false

		// Soft Delete
		if err := config.DB.Delete(&siswa).Error; err != nil {
			errors = append(errors, fmt.Sprintf("Gagal delete %s", siswa.NamaSiswa))
			continue
		}
		config.DB.Save(&siswa)
		successCount++
	}

	msg := fmt.Sprintf("%d data berhasil diarsipkan.", successCount)
	if len(errors) > 0 {
		msg += fmt.Sprintf(" Error: %s", strings.Join(errors, "; "))
	}
	c.JSON(http.StatusOK, gin.H{"message": msg})
}

// 💥 DeletePermanentBerkasSiswaByClass: Hapus permanen data dan file fisik per kelas (Bulk)
func DeletePermanentBerkasSiswaByClass(c *gin.Context) {
	var req struct {
		Kelas string `json:"kelas" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Request tidak valid: " + err.Error()})
		return
	}

	kelas := strings.TrimSpace(req.Kelas)
	var siswaList []models.BerkasSiswa

	// Menggunakan Unscoped() agar data yang sudah di-soft delete (di trash DB) juga ikut terambil dan dihapus permanen
	if err := config.DB.Unscoped().Where("kelas = ?", kelas).Find(&siswaList).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data siswa."})
		return
	}

	if len(siswaList) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tidak ada data siswa untuk kelas tersebut."})
		return
	}

	successCount := 0
	var errors []string

	for _, siswa := range siswaList {
		storageType := strings.ToUpper(strings.TrimSpace(siswa.StorageType))
		if storageType == "" {
			storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
		}

		// Helper delete local untuk loop ini
		del := func(fileID string) {
			if fileID != "" {
				// Abaikan error delete file fisik agar proses loop tidak berhenti,
				// tapi file ID akan hilang dari DB setelah ini.
				_ = helper.DeleteFile(storageType, fileID)
			}
		}

		// Hapus Fisik File
		del(siswa.DriveFileIDIjazahDepan)
		del(siswa.DriveFileIDIjazahBelakang)
		del(siswa.DriveFileIDKK)

		// Hapus Permanen dari Database
		if err := config.DB.Unscoped().Delete(&siswa).Error; err != nil {
			errors = append(errors, fmt.Sprintf("Gagal delete permanen %s", siswa.NamaSiswa))
			continue
		}
		successCount++
	}

	msg := fmt.Sprintf("%d data kelas %s berhasil dihapus permanen.", successCount, kelas)
	if len(errors) > 0 {
		msg += fmt.Sprintf(" Error: %s", strings.Join(errors, "; "))
	}
	c.JSON(http.StatusOK, gin.H{"message": msg})
}

// 💥 PermanentDeleteBerkasSiswa: Hapus permanen data dan file fisik
func PermanentDeleteBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	var berkas models.BerkasSiswa

	if err := config.DB.Unscoped().First(&berkas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// Helper delete local
	del := func(fileID string) {
		if fileID != "" {
			_ = helper.DeleteFile(storageType, fileID)
		}
	}

	del(berkas.DriveFileIDIjazahDepan)
	del(berkas.DriveFileIDIjazahBelakang)
	del(berkas.DriveFileIDKK)

	if err := config.DB.Unscoped().Delete(&berkas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus permanen DB: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Data dihapus permanen."})
}

// 🗑️ SoftDeleteSingleFileBerkasSiswa: Hapus spesifik file (Ijazah Depan, Belakang, atau KK)
// Param :file_type bisa: 'ijazah' (hapus semua ijazah), 'ijazah_depan', 'ijazah_belakang', 'kk'
func SoftDeleteSingleFileBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	fileType := strings.ToUpper(c.Param("file_type"))

	var berkas models.BerkasSiswa
	if err := config.DB.First(&berkas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	msg := ""

	// LOGIC HAPUS FILE
	switch fileType {
	case "IJAZAH":
		// Hapus Depan & Belakang (Legacy compatibility)
		archiveOneFile(storageType, &berkas, "IJAZAH_DEPAN")
		berkas.DriveFileIDIjazahDepan = ""
		berkas.NamaFileIjazahDepan = ""
		berkas.HasIjazahDepan = false

		archiveOneFile(storageType, &berkas, "IJAZAH_BELAKANG")
		berkas.DriveFileIDIjazahBelakang = ""
		berkas.NamaFileIjazahBelakang = ""
		berkas.HasIjazahBelakang = false

		msg = "Semua file Ijazah (Depan & Belakang) dihapus."

	case "IJAZAH_DEPAN":
		archiveOneFile(storageType, &berkas, "IJAZAH_DEPAN")
		berkas.DriveFileIDIjazahDepan = ""
		berkas.NamaFileIjazahDepan = ""
		berkas.HasIjazahDepan = false
		msg = "File Ijazah Bagian Depan dihapus."

	case "IJAZAH_BELAKANG":
		archiveOneFile(storageType, &berkas, "IJAZAH_BELAKANG")
		berkas.DriveFileIDIjazahBelakang = ""
		berkas.NamaFileIjazahBelakang = ""
		berkas.HasIjazahBelakang = false
		msg = "File Ijazah Bagian Belakang dihapus."

	case "KK":
		archiveOneFile(storageType, &berkas, "KK")
		berkas.DriveFileIDKK = ""
		berkas.NamaFileKK = ""
		berkas.HasKK = false
		msg = "File KK dihapus."

	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipe file tidak valid."})
		return
	}

	// UPDATE KETERANGAN OTOMATIS
	lengkapIjazah := berkas.HasIjazahDepan && berkas.HasIjazahBelakang

	if lengkapIjazah && berkas.HasKK {
		berkas.Keterangan = "Lengkap"
	} else if lengkapIjazah && !berkas.HasKK {
		berkas.Keterangan = "Kurang KK"
	} else if !lengkapIjazah && berkas.HasKK {
		if !berkas.HasIjazahDepan && !berkas.HasIjazahBelakang {
			berkas.Keterangan = "Kurang Ijazah"
		} else if !berkas.HasIjazahDepan {
			berkas.Keterangan = "Kurang Ijazah (Depan)"
		} else {
			berkas.Keterangan = "Kurang Ijazah (Transkrip)"
		}
	} else {
		berkas.Keterangan = "Belum Lengkap"
	}

	// Simpan DB
	if err := config.DB.Save(&berkas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update database: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": msg})
}

// 💥 PermanentDeleteSingleFileBerkasSiswa: Hapus permanen spesifik file (fisik & link DB)
// Param :file_type bisa: 'ijazah' (hapus semua ijazah), 'ijazah_depan', 'ijazah_belakang', 'kk'
func PermanentDeleteSingleFileBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	fileType := strings.ToUpper(c.Param("file_type"))

	var berkas models.BerkasSiswa
	if err := config.DB.First(&berkas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// Helper delete local scope (Hapus Fisik)
	del := func(fileID string) {
		if fileID != "" {
			_ = helper.DeleteFile(storageType, fileID)
		}
	}

	msg := ""

	// LOGIC HAPUS FILE PERMANEN
	switch fileType {
	case "IJAZAH":
		// Hapus Depan
		del(berkas.DriveFileIDIjazahDepan)
		berkas.DriveFileIDIjazahDepan = ""
		berkas.NamaFileIjazahDepan = ""
		berkas.HasIjazahDepan = false

		// Hapus Belakang
		del(berkas.DriveFileIDIjazahBelakang)
		berkas.DriveFileIDIjazahBelakang = ""
		berkas.NamaFileIjazahBelakang = ""
		berkas.HasIjazahBelakang = false

		msg = "Semua file Ijazah (Depan & Belakang) dihapus permanen."

	case "IJAZAH_DEPAN":
		del(berkas.DriveFileIDIjazahDepan)
		berkas.DriveFileIDIjazahDepan = ""
		berkas.NamaFileIjazahDepan = ""
		berkas.HasIjazahDepan = false
		msg = "File Ijazah Bagian Depan dihapus permanen."

	case "IJAZAH_BELAKANG":
		del(berkas.DriveFileIDIjazahBelakang)
		berkas.DriveFileIDIjazahBelakang = ""
		berkas.NamaFileIjazahBelakang = ""
		berkas.HasIjazahBelakang = false
		msg = "File Ijazah Bagian Belakang dihapus permanen."

	case "KK":
		del(berkas.DriveFileIDKK)
		berkas.DriveFileIDKK = ""
		berkas.NamaFileKK = ""
		berkas.HasKK = false
		msg = "File KK dihapus permanen."

	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipe file tidak valid."})
		return
	}

	// UPDATE KETERANGAN OTOMATIS (Sama persis dengan Soft Delete untuk menjaga konsistensi data)
	lengkapIjazah := berkas.HasIjazahDepan && berkas.HasIjazahBelakang

	if lengkapIjazah && berkas.HasKK {
		berkas.Keterangan = "Lengkap"
	} else if lengkapIjazah && !berkas.HasKK {
		berkas.Keterangan = "Kurang KK"
	} else if !lengkapIjazah && berkas.HasKK {
		if !berkas.HasIjazahDepan && !berkas.HasIjazahBelakang {
			berkas.Keterangan = "Kurang Ijazah"
		} else if !berkas.HasIjazahDepan {
			berkas.Keterangan = "Kurang Ijazah (Depan)"
		} else {
			berkas.Keterangan = "Kurang Ijazah (Belakang)"
		}
	} else {
		berkas.Keterangan = "Belum Lengkap"
	}

	// Simpan DB
	if err := config.DB.Save(&berkas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update database: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": msg})
}
