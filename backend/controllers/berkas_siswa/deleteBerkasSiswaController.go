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
		trashFolderName = config.GetEnv("DROPBOX_TRASH_BERKAS_SISWA_FOLDER", "/Trash Berkas Siswa")
		if err = helper.PastikanFolderDropbox(trashFolderName); err != nil {
			return *driveID, fmt.Errorf("gagal memastikan folder trash Dropbox: %w", err)
		}
		newPath := path.Join(trashFolderName, archiveName)
		if err = helper.MoveFile(storageType, *driveID, newPath); err != nil {
			return *driveID, fmt.Errorf("gagal memindahkan file %s Dropbox: %w", tipeFile, err)
		}
		newID = newPath

	case "GOOGLE_DRIVE":
		trashFolderName = config.GetEnv("DRIVE_TRASH_BERKAS_SISWA_FOLDER", "Trash Berkas Siswa")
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
		trashFolderName = config.GetEnv("IDCLOUDHOST_TRASH_BERKAS_SISWA_FOLDER", "/Trash Berkas Siswa")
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

func updateKeteranganBerkas(berkas *models.BerkasSiswa) {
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
}

func isCombinedIjazah(berkas *models.BerkasSiswa) bool {
	return berkas.DriveFileIDIjazahDepan != "" &&
		berkas.DriveFileIDIjazahBelakang != "" &&
		berkas.DriveFileIDIjazahDepan == berkas.DriveFileIDIjazahBelakang
}

func clearIjazahDepan(berkas *models.BerkasSiswa) {
	berkas.DriveFileIDIjazahDepan = ""
	berkas.NamaFileIjazahDepan = ""
	berkas.LinkDriveIjazahDepan = ""
	berkas.HasIjazahDepan = false
}

func clearIjazahBelakang(berkas *models.BerkasSiswa) {
	berkas.DriveFileIDIjazahBelakang = ""
	berkas.NamaFileIjazahBelakang = ""
	berkas.LinkDriveIjazahBelakang = ""
	berkas.HasIjazahBelakang = false
}

func clearKK(berkas *models.BerkasSiswa) {
	berkas.DriveFileIDKK = ""
	berkas.NamaFileKK = ""
	berkas.LinkDriveKK = ""
	berkas.HasKK = false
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

	// Archive IJAZAH (handle gabungan)
	if isCombinedIjazah(&berkas) {
		tipe := "IJAZAH_DEPAN"
		if berkas.NamaFileIjazahDepan == "" && berkas.NamaFileIjazahBelakang != "" {
			tipe = "IJAZAH_BELAKANG"
		}

		newID, err := archiveOneFile(storageType, &berkas, tipe)
		if err == nil && newID != "" {
			archiveName := berkas.NamaFileIjazahDepan
			if tipe == "IJAZAH_BELAKANG" {
				archiveName = berkas.NamaFileIjazahBelakang
			}

			berkas.DriveFileIDIjazahDepan = newID
			berkas.DriveFileIDIjazahBelakang = newID
			if archiveName != "" {
				berkas.NamaFileIjazahDepan = archiveName
				berkas.NamaFileIjazahBelakang = archiveName
			}

			berkas.HasIjazahDepan = false
			berkas.HasIjazahBelakang = false
		}
	} else {
		newIDDepan, err := archiveOneFile(storageType, &berkas, "IJAZAH_DEPAN")
		if err == nil && newIDDepan != "" {
			berkas.DriveFileIDIjazahDepan = newIDDepan
			berkas.HasIjazahDepan = false
		}

		newIDBelakang, err := archiveOneFile(storageType, &berkas, "IJAZAH_BELAKANG")
		if err == nil && newIDBelakang != "" {
			berkas.DriveFileIDIjazahBelakang = newIDBelakang
			berkas.HasIjazahBelakang = false
		}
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

	// Simpan perubahan path file di record yang sudah di-soft delete (wajib Unscoped)
	if err := config.DB.Unscoped().Save(&berkas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan perubahan arsip: " + err.Error()})
		return
	}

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

		// Archive IJAZAH (handle gabungan)
		if isCombinedIjazah(&siswa) {
			tipe := "IJAZAH_DEPAN"
			if siswa.NamaFileIjazahDepan == "" && siswa.NamaFileIjazahBelakang != "" {
				tipe = "IJAZAH_BELAKANG"
			}
			newID, err := archiveOneFile(storageType, &siswa, tipe)
			if err != nil {
				errors = append(errors, fmt.Sprintf("Gagal arsip ijazah %s: %s", siswa.NamaSiswa, err.Error()))
				continue
			}
			if newID != "" {
				archiveName := siswa.NamaFileIjazahDepan
				if tipe == "IJAZAH_BELAKANG" {
					archiveName = siswa.NamaFileIjazahBelakang
				}
				siswa.DriveFileIDIjazahDepan = newID
				siswa.DriveFileIDIjazahBelakang = newID
				if archiveName != "" {
					siswa.NamaFileIjazahDepan = archiveName
					siswa.NamaFileIjazahBelakang = archiveName
				}
				siswa.HasIjazahDepan = false
				siswa.HasIjazahBelakang = false
			}
		} else {
			if newID, err := archiveOneFile(storageType, &siswa, "IJAZAH_DEPAN"); err == nil && newID != "" {
				siswa.DriveFileIDIjazahDepan = newID
				siswa.HasIjazahDepan = false
			}
			if newID, err := archiveOneFile(storageType, &siswa, "IJAZAH_BELAKANG"); err == nil && newID != "" {
				siswa.DriveFileIDIjazahBelakang = newID
				siswa.HasIjazahBelakang = false
			}
		}

		// Archive KK
		if newID, err := archiveOneFile(storageType, &siswa, "KK"); err == nil && newID != "" {
			siswa.DriveFileIDKK = newID
			siswa.HasKK = false
		}

		// Soft Delete
		if err := config.DB.Delete(&siswa).Error; err != nil {
			errors = append(errors, fmt.Sprintf("Gagal delete %s", siswa.NamaSiswa))
			continue
		}
		// Save perubahan ke record soft deleted
		_ = config.DB.Unscoped().Save(&siswa).Error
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

		seen := map[string]struct{}{}
		del := func(fileID string) {
			if fileID == "" {
				return
			}
			if _, ok := seen[fileID]; ok {
				return
			}
			seen[fileID] = struct{}{}
			_ = helper.DeleteFile(storageType, fileID)
		}

		// Hapus Fisik File (dedup)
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

	seen := map[string]struct{}{}
	del := func(fileID string) {
		if fileID == "" {
			return
		}
		if _, ok := seen[fileID]; ok {
			return
		}
		seen[fileID] = struct{}{}
		_ = helper.DeleteFile(storageType, fileID)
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

// 🗑️ SoftDeleteSingleFileBerkasSiswa: Hapus spesifik file (Ijazah Depan, Transkrip, atau KK)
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

	switch fileType {
	case "IJAZAH":
		// Legacy: hapus depan & belakang (handle gabungan)
		if isCombinedIjazah(&berkas) {
			tipe := "IJAZAH_DEPAN"
			if berkas.NamaFileIjazahDepan == "" && berkas.NamaFileIjazahBelakang != "" {
				tipe = "IJAZAH_BELAKANG"
			}
			if _, err := archiveOneFile(storageType, &berkas, tipe); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengarsipkan file ijazah gabungan: " + err.Error()})
				return
			}
			clearIjazahDepan(&berkas)
			clearIjazahBelakang(&berkas)
			msg = "File gabungan Ijazah (Depan & Transkrip) dihapus."
		} else {
			if _, err := archiveOneFile(storageType, &berkas, "IJAZAH_DEPAN"); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengarsipkan Ijazah Depan: " + err.Error()})
				return
			}
			clearIjazahDepan(&berkas)

			if _, err := archiveOneFile(storageType, &berkas, "IJAZAH_BELAKANG"); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengarsipkan Transkrip: " + err.Error()})
				return
			}
			clearIjazahBelakang(&berkas)

			msg = "Semua file Ijazah (Depan & Transkrip) dihapus."
		}

	case "IJAZAH_DEPAN":
		if berkas.DriveFileIDIjazahDepan == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File Ijazah Depan tidak ditemukan."})
			return
		}

		// Jika gabungan, hapus keduanya
		if isCombinedIjazah(&berkas) {
			tipe := "IJAZAH_DEPAN"
			if berkas.NamaFileIjazahDepan == "" && berkas.NamaFileIjazahBelakang != "" {
				tipe = "IJAZAH_BELAKANG"
			}
			if _, err := archiveOneFile(storageType, &berkas, tipe); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengarsipkan file ijazah gabungan: " + err.Error()})
				return
			}
			clearIjazahDepan(&berkas)
			clearIjazahBelakang(&berkas)
			msg = "File gabungan Ijazah (Depan & Transkrip) dihapus."
		} else {
			if _, err := archiveOneFile(storageType, &berkas, "IJAZAH_DEPAN"); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengarsipkan Ijazah Depan: " + err.Error()})
				return
			}
			clearIjazahDepan(&berkas)
			msg = "File Ijazah Depan dihapus."
		}

	case "IJAZAH_BELAKANG":
		if berkas.DriveFileIDIjazahBelakang == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File Transkrip tidak ditemukan."})
			return
		}

		// Jika gabungan, hapus keduanya
		if isCombinedIjazah(&berkas) {
			tipe := "IJAZAH_DEPAN"
			if berkas.NamaFileIjazahDepan == "" && berkas.NamaFileIjazahBelakang != "" {
				tipe = "IJAZAH_BELAKANG"
			}
			if _, err := archiveOneFile(storageType, &berkas, tipe); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengarsipkan file ijazah gabungan: " + err.Error()})
				return
			}
			clearIjazahDepan(&berkas)
			clearIjazahBelakang(&berkas)
			msg = "File gabungan Ijazah (Depan & Transkrip) dihapus."
		} else {
			if _, err := archiveOneFile(storageType, &berkas, "IJAZAH_BELAKANG"); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengarsipkan Transkrip: " + err.Error()})
				return
			}
			clearIjazahBelakang(&berkas)
			msg = "File Transkrip dihapus."
		}

	case "KK":
		if berkas.DriveFileIDKK == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File KK tidak ditemukan."})
			return
		}
		if _, err := archiveOneFile(storageType, &berkas, "KK"); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengarsipkan KK: " + err.Error()})
			return
		}
		clearKK(&berkas)
		msg = "File KK dihapus."

	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipe file tidak valid."})
		return
	}

	updateKeteranganBerkas(&berkas)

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
	// Unscoped: agar bisa dipakai juga pada record yang sudah soft-deleted (halaman Trash)
	if err := config.DB.Unscoped().First(&berkas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	seen := map[string]struct{}{}
	del := func(fileID string) {
		if fileID == "" {
			return
		}
		if _, ok := seen[fileID]; ok {
			return
		}
		seen[fileID] = struct{}{}
		_ = helper.DeleteFile(storageType, fileID)
	}

	msg := ""

	switch fileType {
	case "IJAZAH":
		// delete depan & belakang (handle gabungan via dedup)
		del(berkas.DriveFileIDIjazahDepan)
		del(berkas.DriveFileIDIjazahBelakang)
		clearIjazahDepan(&berkas)
		clearIjazahBelakang(&berkas)
		msg = "Semua file Ijazah (Depan & Transkrip) dihapus permanen."

	case "IJAZAH_DEPAN":
		if berkas.DriveFileIDIjazahDepan == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File Ijazah Depan tidak ditemukan."})
			return
		}

		// Jika gabungan, hapus keduanya (sesuai konfirmasi frontend)
		if isCombinedIjazah(&berkas) {
			del(berkas.DriveFileIDIjazahDepan)
			clearIjazahDepan(&berkas)
			clearIjazahBelakang(&berkas)
			msg = "File gabungan Ijazah (Depan & Transkrip) dihapus permanen."
		} else {
			del(berkas.DriveFileIDIjazahDepan)
			clearIjazahDepan(&berkas)
			msg = "File Ijazah Depan dihapus permanen."
		}

	case "IJAZAH_BELAKANG":
		if berkas.DriveFileIDIjazahBelakang == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File Transkrip tidak ditemukan."})
			return
		}

		// Jika gabungan, hapus keduanya (sesuai konfirmasi frontend)
		if isCombinedIjazah(&berkas) {
			del(berkas.DriveFileIDIjazahBelakang)
			clearIjazahDepan(&berkas)
			clearIjazahBelakang(&berkas)
			msg = "File gabungan Ijazah (Depan & Transkrip) dihapus permanen."
		} else {
			del(berkas.DriveFileIDIjazahBelakang)
			clearIjazahBelakang(&berkas)
			msg = "File Transkrip dihapus permanen."
		}

	case "KK":
		if berkas.DriveFileIDKK == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File KK tidak ditemukan."})
			return
		}
		del(berkas.DriveFileIDKK)
		clearKK(&berkas)
		msg = "File KK dihapus permanen."

	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipe file tidak valid."})
		return
	}

	updateKeteranganBerkas(&berkas)

	// Unscoped Save: agar bisa menyimpan perubahan meski record soft-deleted
	if err := config.DB.Unscoped().Save(&berkas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update database: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": msg})
}
