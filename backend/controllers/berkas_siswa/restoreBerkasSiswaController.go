// File: restoreBerkasSiswaController.go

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

	"github.com/gin-gonic/gin"
)

// Helper untuk memulihkan satu file
func restoreOneFile(storageType string, berkas *models.BerkasSiswa, tipeFile string) error {
	var driveID *string
	var namaFile *string
	var prefix string

	if tipeFile == "IJAZAH" {
		driveID = &berkas.DriveFileIDIjazah
		namaFile = &berkas.NamaFileIjazah
		prefix = "archive_IJAZAH_"
	} else if tipeFile == "KK" {
		driveID = &berkas.DriveFileIDKK
		namaFile = &berkas.NamaFileKK
		prefix = "archive_KK_"
	} else {
		return fmt.Errorf("tipe file tidak valid")
	}

	if *driveID == "" {
		return nil // Tidak ada file, tidak perlu diproses
	}

	// 1. Tentukan folder utama sesuai Kelas dan Tahun Ajaran
	mainFolder := config.GetEnv("DROPBOX_MAIN_FOLDER_BERKAS", "/Arsip Berkas Siswa")
	kelasFolder := fmt.Sprintf("Berkas Siswa %s %s", berkas.Kelas, berkas.TahunAjaran)
	fullMainFolder := path.Join(mainFolder, kelasFolder)

	// Nama file yang bersih (tanpa 'archive_IJAZAH_/KK_')
	cleanFileName := strings.TrimPrefix(*namaFile, prefix)

	// Tujuan adalah path di folder utama/kelas dengan nama file yang bersih
	destPath := path.Join(fullMainFolder, cleanFileName)

	var err error

	switch storageType {
	case "DROPBOX":
		// Pastikan folder tujuan utama ada
		if err = helper.PastikanFolderDropbox(fullMainFolder); err != nil {
			return fmt.Errorf("gagal pastikan folder utama dropbox: %w", err)
		}

		// Pindahkan file: MoveFileInDropbox
		if err = helper.MoveFileInDropbox(*driveID, destPath); err != nil {
			return fmt.Errorf("gagal memindahkan file %s ke arsip utama (Dropbox): %w", tipeFile, err)
		}
		// Update DriveFileID menjadi path baru
		*driveID = destPath

	// Tambahkan logic untuk storage lain (Google Drive, idCloudHost) di sini
	default:
		log.Printf("Storage Type %s tidak mendukung file move untuk %s. Hanya restore DB.", storageType, tipeFile)
		return nil
	}

	// Update NamaFile di DB
	*namaFile = cleanFileName
	return nil
}

// RestoreBerkasSiswa mengembalikan satu data berkas siswa dari soft delete
func RestoreBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	var berkas models.BerkasSiswa

	// Ambil data yang sudah terhapus (Unscoped)
	if err := config.DB.Unscoped().First(&berkas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}
	// Cek apakah data benar-benar sudah di-soft delete
	if !berkas.DeletedAt.Valid {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data belum berada di sampah"})
		return
	}

	// 1. Pulihkan File Ijazah
	if err := restoreOneFile(berkas.StorageType, &berkas, "IJAZAH"); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulihkan file Ijazah", "details": err.Error()})
		return
	}

	// 2. Pulihkan File KK
	if err := restoreOneFile(berkas.StorageType, &berkas, "KK"); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulihkan file KK", "details": err.Error()})
		return
	}

	// 3. Restore DB (set deleted_at = NULL)
	if err := config.DB.Unscoped().Model(&berkas).Update("deleted_at", nil).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulihkan data DB", "details": err.Error()})
		return
	}

	// 4. Simpan perubahan DriveFileID dan NamaFile
	if err := config.DB.Save(&berkas).Error; err != nil {
		log.Printf("[RestoreBerkasSiswa] Gagal simpan DriveFileID baru setelah restore: %v", err)
	}

	c.JSON(http.StatusOK, gin.H{"message": "Data berhasil dipulihkan dan file dikembalikan"})
}
