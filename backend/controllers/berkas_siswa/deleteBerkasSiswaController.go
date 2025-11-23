// FILE: deleteBerkasSiswaController.go (VERSI PERBAIKAN)
package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"log"
	"net/http"
	"path"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// Helper untuk memindahkan/me-rename satu file
func archiveOneFile(storageType string, berkas *models.BerkasSiswa, tipeFile string) (string, error) {
	var driveID *string
	var namaFile *string

	if tipeFile == "IJAZAH" {
		driveID = &berkas.DriveFileIDIjazah
		namaFile = &berkas.NamaFileIjazah
	} else if tipeFile == "KK" {
		driveID = &berkas.DriveFileIDKK
		namaFile = &berkas.NamaFileKK
	} else {
		return "", fmt.Errorf("tipe file tidak valid")
	}

	if *driveID == "" {
		return *driveID, nil // Tidak ada file, tidak perlu diproses
	}

	archiveName := fmt.Sprintf("ARCHIVE_%s_%s_%d", tipeFile, *namaFile, time.Now().UnixNano())
	var trashFolderName string
	var newID string
	var err error

	switch storageType {
	case "DROPBOX":
		trashFolderName = config.GetEnv("DROPBOX_TRASH_BERKAS_SISWA_FOLDER", "/Trash Arsip Berkas Siswa")
		if err = helper.PastikanFolderDropbox(trashFolderName); err != nil {
			return *driveID, fmt.Errorf("gagal memastikan folder trash Dropbox: %w", err)
		}
		currentPath := *driveID
		newPath := path.Join(trashFolderName, archiveName)
		if err = helper.MoveFile(storageType, currentPath, newPath); err != nil {
			return *driveID, fmt.Errorf("gagal memindahkan file %s Dropbox (Soft Delete): %w", tipeFile, err)
		}
		newID = newPath

	case "GOOGLE_DRIVE":
		trashFolderName = config.GetEnv("DRIVE_TRASH_BERKAS_SISWA_FOLDER", "Trash Arsip Berkas Siswa")
		trashFolderID, e := helper.PastikanFolderGoogleDrive(trashFolderName)
		if e != nil {
			return *driveID, fmt.Errorf("gagal memastikan folder trash GD: %w", e)
		}
		if e = helper.MoveFile(storageType, *driveID, trashFolderID); e != nil {
			return *driveID, fmt.Errorf("gagal memindahkan file %s GD (Soft Delete): %w", tipeFile, e)
		}
		if e = helper.RenameFile(storageType, *driveID, archiveName); e != nil {
			return *driveID, fmt.Errorf("gagal me-rename file %s GD: %w", tipeFile, e)
		}
		newID = *driveID

	case "IDCLOUDHOST":
		trashFolderName = config.GetEnv("IDCLOUDHOST_TRASH_BERKAS_SISWA_FOLDER", "/Trash Arsip Berkas Siswa")
		if err = helper.PastikanFolderIdCloudHost(trashFolderName); err != nil {
			return *driveID, fmt.Errorf("gagal memastikan folder trash IDCloudHost: %w", err)
		}
		currentPath := *driveID
		newPath := path.Join(trashFolderName, archiveName)
		if err = helper.MoveFile(storageType, currentPath, newPath); err != nil {
			return *driveID, fmt.Errorf("gagal memindahkan file %s IDCloudHost (Soft Delete): %w", tipeFile, err)
		}
		newID = newPath

	default:
		log.Printf("Storage Type %s tidak dikenali, skip file operation.", storageType)
		return *driveID, nil
	}

	*namaFile = archiveName
	return newID, nil
}

// 🗑️ SoftDeleteBerkasSiswa: Memindahkan file ke trash folder, me-rename, dan soft-delete DB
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

	newIDIjazah, errIjazah := archiveOneFile(storageType, &berkas, "IJAZAH")
	if errIjazah != nil {
		log.Println(errIjazah)
	} else {
		berkas.DriveFileIDIjazah = newIDIjazah
	}

	newIDKK, errKK := archiveOneFile(storageType, &berkas, "KK")
	if errKK != nil {
		log.Println(errKK)
	} else {
		berkas.DriveFileIDKK = newIDKK
	}

	if err := config.DB.Delete(&berkas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal soft-delete data: " + err.Error()})
		return
	}

	config.DB.Save(&berkas)

	c.JSON(http.StatusOK, gin.H{"message": "Data berkas siswa berhasil diarsipkan (soft-deleted). File Ijazah dan KK di cloud telah dipindahkan/di-rename."})
}

// 🆕 SoftDeleteBerkasSiswaByClass: Melakukan soft delete untuk semua siswa di satu kelas
// Path: /delete-by-class (Method: DELETE)
func SoftDeleteBerkasSiswaByClass(c *gin.Context) {
	// 1. Bind request body untuk mendapatkan nama kelas
	var req struct {
		Kelas string `json:"kelas" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Request tidak valid: " + err.Error()})
		return
	}

	kelas := strings.TrimSpace(req.Kelas)
	if kelas == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kelas tidak boleh kosong."})
		return
	}

	// 2. Cari semua siswa di kelas tersebut
	var siswaList []models.BerkasSiswa
	if err := config.DB.Where("kelas = ?", kelas).Find(&siswaList).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data siswa untuk kelas tersebut."})
		return
	}

	if len(siswaList) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tidak ada data siswa untuk kelas tersebut."})
		return
	}

	// 3. Iterasi setiap siswa dan lakukan soft delete
	successCount := 0
	var errors []string

	for _, siswa := range siswaList {
		storageType := strings.ToUpper(strings.TrimSpace(siswa.StorageType))
		if storageType == "" {
			storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
		}

		// Proses file Ijazah
		if _, err := archiveOneFile(storageType, &siswa, "IJAZAH"); err != nil {
			log.Printf("WARNING: Gagal memindahkan file ijazah untuk %s: %v\n", siswa.NamaSiswa, err)
			errors = append(errors, fmt.Sprintf("Gagal memindahkan file ijazah %s", siswa.NamaSiswa))
		}

		// Proses file KK
		if _, err := archiveOneFile(storageType, &siswa, "KK"); err != nil {
			log.Printf("WARNING: Gagal memindahkan file kk untuk %s: %v\n", siswa.NamaSiswa, err)
			errors = append(errors, fmt.Sprintf("Gagal memindahkan file kk %s", siswa.NamaSiswa))
		}

		// Soft delete di DB
		if err := config.DB.Delete(&siswa).Error; err != nil {
			log.Printf("WARNING: Gagal soft-delete DB untuk %s: %v\n", siswa.NamaSiswa, err)
			errors = append(errors, fmt.Sprintf("Gagal menghapus data %s", siswa.NamaSiswa))
			continue // Lanjut ke siswa berikutnya
		}

		// Simpan perubahan path file di DB
		config.DB.Save(&siswa)
		successCount++
	}

	// 4. Kembalikan response
	responseMessage := fmt.Sprintf("Proses selesai. %d data berhasil diarsipkan.", successCount)
	if len(errors) > 0 {
		responseMessage += fmt.Sprintf(" Terdapat %d error: %s", len(errors), strings.Join(errors, "; "))
		c.JSON(http.StatusMultiStatus, gin.H{"message": responseMessage})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": responseMessage})
}

// 💥 PermanentDeleteBerkasSiswa: Hapus permanen data dan file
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

	if berkas.DriveFileIDIjazah != "" {
		if err := helper.DeleteFile(storageType, berkas.DriveFileIDIjazah); err != nil {
			log.Printf("Gagal menghapus file Ijazah ID %s dari %s: %v", berkas.DriveFileIDIjazah, storageType, err)
		}
	}
	if berkas.DriveFileIDKK != "" {
		if err := helper.DeleteFile(storageType, berkas.DriveFileIDKK); err != nil {
			log.Printf("Gagal menghapus file KK ID %s dari %s: %v", berkas.DriveFileIDKK, storageType, err)
		}
	}

	if err := config.DB.Unscoped().Delete(&berkas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data permanen dari database: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Data dihapus permanen dari database dan file dihapus dari cloud"})
}

// FILE: deleteBerkasSiswaController.go

// 🗑️ DeleteSingleFileBerkasSiswa: Menghapus HANYA satu file (Ijazah/KK) tanpa menghapus data siswa
func DeleteSingleFileBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	fileType := strings.ToUpper(c.Param("file_type")) // IJAZAH atau KK

	var berkas models.BerkasSiswa
	if err := config.DB.First(&berkas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data siswa tidak ditemukan"})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	var msg string

	// 1. Logika Hapus File & Update Kolom File
	if fileType == "IJAZAH" {
		if berkas.DriveFileIDIjazah == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File Ijazah sudah kosong"})
			return
		}

		// Archive file di cloud
		_, err := archiveOneFile(storageType, &berkas, "IJAZAH")
		if err != nil {
			log.Printf("Warning: Gagal archive file Ijazah: %v", err)
		}

		// Kosongkan Data File Ijazah di DB
		berkas.DriveFileIDIjazah = "" // Kosongkan ID File
		berkas.NamaFileIjazah = ""    // Kosongkan Nama File
		berkas.BerkasIjazah = ""      // Update status indikator
		msg = "File Ijazah berhasil dihapus."

	} else if fileType == "KK" {
		if berkas.DriveFileIDKK == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File KK sudah kosong"})
			return
		}

		// Archive file di cloud
		_, err := archiveOneFile(storageType, &berkas, "KK")
		if err != nil {
			log.Printf("Warning: Gagal archive file KK: %v", err)
		}

		// Kosongkan Data File KK di DB
		berkas.DriveFileIDKK = ""
		berkas.NamaFileKK = ""
		berkas.BerkasKK = ""
		msg = "File KK berhasil dihapus."

	} else {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipe file tidak valid. Gunakan 'ijazah' atau 'kk'"})
		return
	}

	// 2. LOGIKA BARU: Update Kolom Keterangan Otomatis
	// Cek kondisi kedua file setelah penghapusan
	adaIjazah := berkas.DriveFileIDIjazah != ""
	adaKK := berkas.DriveFileIDKK != ""

	if adaIjazah && adaKK {
		berkas.Keterangan = "lengkap"
	} else if !adaIjazah && !adaKK {
		berkas.Keterangan = "kurang ijazah & kk"
	} else if !adaIjazah && adaKK {
		berkas.Keterangan = "kurang ijazah"
	} else if adaIjazah && !adaKK {
		berkas.Keterangan = "kurang kk"
	}

	// 3. Simpan Perubahan ke Database
	if err := config.DB.Save(&berkas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengupdate database: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": msg})
}
