// File: backend/controllers/berkas_siswa/restoreBerkasSiswaController.go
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
// Fungsi ini akan mengembalikan file dari nama 'archive_...' ke nama aslinya
// dan memindahkan file kembali ke folder kelas yang aktif.
func restoreOneFile(storageType string, berkas *models.BerkasSiswa, tipeFile string) error {
	var driveID *string
	var namaFile *string
	// Gunakan slice string untuk prefix agar support Legacy format (archive_IJAZAH_) dan New format (archive_IJAZAH_DEPAN_)
	var possiblePrefixes []string

	switch tipeFile {
	case "IJAZAH_DEPAN":
		driveID = &berkas.DriveFileIDIjazahDepan
		namaFile = &berkas.NamaFileIjazahDepan
		possiblePrefixes = []string{"archive_IJAZAH_DEPAN_", "archive_IJAZAH_"} // Support legacy "archive_IJAZAH_"
	case "IJAZAH_BELAKANG":
		driveID = &berkas.DriveFileIDIjazahBelakang
		namaFile = &berkas.NamaFileIjazahBelakang
		possiblePrefixes = []string{"archive_IJAZAH_BELAKANG_"}
	case "KK":
		driveID = &berkas.DriveFileIDKK
		namaFile = &berkas.NamaFileKK
		possiblePrefixes = []string{"archive_KK_"}
	default:
		return fmt.Errorf("tipe file tidak valid")
	}

	// Cek apakah file ada (pointer tidak nil dan string tidak kosong)
	if driveID == nil || *driveID == "" {
		return nil // Tidak ada file, tidak perlu diproses
	}

	// 1. Tentukan folder utama sesuai Kelas dan Tahun Ajaran
	mainFolder := config.GetEnv("DROPBOX_MAIN_FOLDER_BERKAS", "/Arsip Berkas Siswa")
	kelasFolder := fmt.Sprintf("Berkas Siswa %s %s", berkas.Kelas, berkas.TahunAjaran)
	fullMainFolder := path.Join(mainFolder, kelasFolder)

	// 2. Bersihkan Nama File (Hapus Prefix 'archive_...')
	cleanFileName := *namaFile
	for _, prefix := range possiblePrefixes {
		if strings.HasPrefix(cleanFileName, prefix) {
			cleanFileName = strings.TrimPrefix(cleanFileName, prefix)
			break // Keluar loop jika sudah ketemu prefix yang cocok
		}
	}

	// Tujuan adalah path di folder utama/kelas dengan nama file yang bersih
	destPath := path.Join(fullMainFolder, cleanFileName)

	var err error

	// 3. Pindahkan File di Storage
	switch storageType {
	case "DROPBOX":
		// Pastikan folder tujuan utama ada
		if err = helper.PastikanFolderDropbox(fullMainFolder); err != nil {
			return fmt.Errorf("gagal pastikan folder utama dropbox: %w", err)
		}

		// Pindahkan file: MoveFileInDropbox
		// Note: *driveID saat ini berisi path lama (mungkin di folder sampah atau path dengan nama archive)
		if err = helper.MoveFileInDropbox(*driveID, destPath); err != nil {
			// Log error tapi jangan gagalkan request sepenuhnya jika file fisik tidak ketemu (mungkin sudah dipindah manual)
			log.Printf("[WARNING] Gagal memindahkan file %s ke arsip utama (Dropbox): %v", tipeFile, err)
		} else {
			// Hanya update path jika move berhasil
			*driveID = destPath
		}

	default:
		log.Printf("Storage Type %s tidak mendukung file move otomatis untuk %s. Hanya restore data DB.", storageType, tipeFile)
	}

	// 4. Update NamaFile di Struct (Pointer ke struct asli)
	*namaFile = cleanFileName
	return nil
}

// RestoreBerkasSiswa mengembalikan data berkas siswa dari soft delete
func RestoreBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	var berkas models.BerkasSiswa

	// 1. Ambil data yang sudah terhapus (Unscoped)
	// Note: Karena kita sudah pakai AfterFind hook di model,
	// field Legacy akan otomatis ter-mapping ke field IjazahDepan jika field baru kosong.
	if err := config.DB.Unscoped().First(&berkas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}

	// Cek apakah data benar-benar sudah di-soft delete
	if !berkas.DeletedAt.Valid {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data aktif (bukan sampah), tidak perlu dipulihkan."})
		return
	}

	// 2. Pulihkan File Fisik (Rename & Move)
	// Ijazah Depan
	if err := restoreOneFile(berkas.StorageType, &berkas, "IJAZAH_DEPAN"); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulihkan file Ijazah Depan", "details": err.Error()})
		return
	}

	// Ijazah Belakang
	if err := restoreOneFile(berkas.StorageType, &berkas, "IJAZAH_BELAKANG"); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulihkan file Ijazah Belakang", "details": err.Error()})
		return
	}

	// KK
	if err := restoreOneFile(berkas.StorageType, &berkas, "KK"); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulihkan file KK", "details": err.Error()})
		return
	}

	// 3. Update Status File (Boolean Flags)
	// Pastikan flag Has... benar setelah restore
	if berkas.DriveFileIDIjazahDepan != "" {
		berkas.HasIjazahDepan = true
	}
	if berkas.DriveFileIDIjazahBelakang != "" {
		berkas.HasIjazahBelakang = true
	}
	if berkas.DriveFileIDKK != "" {
		berkas.HasKK = true
	}

	// 4. Restore DB (set deleted_at = NULL)
	if err := config.DB.Unscoped().Model(&berkas).Update("deleted_at", nil).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulihkan data DB", "details": err.Error()})
		return
	}

	// 5. Simpan perubahan DriveFileID, NamaFile, dan Flag yang sudah diubah oleh restoreOneFile
	// Menggunakan Save untuk memastikan semua field terupdate
	if err := config.DB.Save(&berkas).Error; err != nil {
		log.Printf("[RestoreBerkasSiswa] Gagal simpan data setelah restore: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan perubahan akhir", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Data siswa dan berkas berhasil dipulihkan."})
}
