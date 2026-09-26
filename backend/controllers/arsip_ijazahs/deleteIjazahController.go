package arsip_ijazahs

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

// SoftDeleteIjazah: pindahkan file ke trash folder dan rename archive_<nama>, lalu soft-delete DB
func SoftDeleteIjazah(c *gin.Context) {
	id := c.Param("id")
	var ijazah models.ArsipIjazah

	if err := config.DB.First(&ijazah, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(ijazah.StorageType))
	if storageType == "" {
		storageType = strings.ToUpper(strings.TrimSpace(helper.GetCurrentStorageType()))
	}
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	if ijazah.DriveFileID != "" {
		archiveName := "archive_" + ijazah.NamaFile

		switch storageType {
		case "DROPBOX":
			mainFolder := config.GetEnv("DROPBOX_MAIN_FOLDER", "/Arsip Ijazah")
			trashFolder := config.GetEnv("DROPBOX_TRASH_FOLDER", "/Trash Arsip Ijazah")

			// buat folder jika belum ada
			if err := helper.PastikanFolderDropbox(trashFolder); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat folder trash Dropbox", "details": err.Error()})
				return
			}
			if err := helper.PastikanFolderDropbox(mainFolder); err != nil {
				// bukan fatal, tapi kita coba buat juga
				log.Printf("Warning: gagal pastikan mainFolder Dropbox: %v\n", err)
			}

			srcPath := ""
			// prefer path in DriveFileID if it looks like path or id:
			if strings.HasPrefix(ijazah.DriveFileID, "/") || strings.HasPrefix(ijazah.DriveFileID, "id:") {
				srcPath = ijazah.DriveFileID
			} else {
				// asumsikan file berada di mainFolder dengan nama NamaFile
				srcPath = path.Join(mainFolder, ijazah.NamaFile)
			}
			destPath := path.Join(trashFolder, archiveName)

			if err := helper.MoveFileInDropbox(srcPath, destPath); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memindahkan file ke trash Dropbox", "details": err.Error()})
				return
			}
			// simpan DriveFileID sebagai path baru agar referensi konsisten
			ijazah.DriveFileID = destPath

		default:
			c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Storage type tidak dikenali: %s", storageType)})
			return
		}
	}

	// update DB (save updated DriveFileID jika ada) lalu soft delete
	if err := config.DB.Save(&ijazah).Error; err != nil {
		log.Printf("[SoftDelete] gagal save perubahan: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan perubahan lokasi trash: " + err.Error()})
		return
	}
	if err := config.DB.Delete(&ijazah).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal melakukan soft delete data"})
		return
	}

	helper.LogAudit(c, "DELETE", "IJAZAH", id, fmt.Sprintf("Soft delete Ijazah ID %s (%s)", id, ijazah.NamaSiswa), ijazah.NamaSiswa)
	rawUserID, _ := c.Get("user_id")
	helper.LogRiwayatDelete(ijazah, "SOFT_DELETE", helper.ToUint(rawUserID))

	c.JSON(http.StatusOK, gin.H{"message": "Data berhasil dihapus (soft delete) dan file dipindah ke trash"})
}

// ✅ Soft Delete Banyak Data (Batch)
func SoftDeleteBatchIjazah(c *gin.Context) {
	var request struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&request); err != nil || len(request.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	var ijazahs []models.ArsipIjazah
	if err := config.DB.Where("id IN ?", request.IDs).Find(&ijazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data", "details": err.Error()})
		return
	}

	var successCount int
	for _, ijazah := range ijazahs {
		archiveName := "archive_" + ijazah.NamaFile

		// Tentukan storageType: DB → helper → .env
		storageType := strings.ToUpper(strings.TrimSpace(ijazah.StorageType))
		if storageType == "" {
			storageType = strings.ToUpper(strings.TrimSpace(helper.GetCurrentStorageType()))
		}
		if storageType == "" {
			storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
		}

		if ijazah.DriveFileID != "" {
			switch storageType {
			case "DROPBOX":
				mainFolder := config.GetEnv("DROPBOX_MAIN_FOLDER", "/Arsip Ijazah")
				trashFolder := config.GetEnv("DROPBOX_TRASH_FOLDER", "/Trash Arsip Ijazah")

				if err := helper.PastikanFolderDropbox(trashFolder); err != nil {
					log.Printf("Gagal pastikan trash folder Dropbox: %v", err)
					continue
				}
				if err := helper.PastikanFolderDropbox(mainFolder); err != nil {
					log.Printf("Warning: gagal pastikan mainFolder Dropbox: %v", err)
				}

				srcPath := ""
				if strings.HasPrefix(ijazah.DriveFileID, "/") || strings.HasPrefix(ijazah.DriveFileID, "id:") {
					srcPath = ijazah.DriveFileID
				} else {
					srcPath = path.Join(mainFolder, ijazah.NamaFile)
				}
				destPath := path.Join(trashFolder, archiveName)

				if err := helper.MoveFileInDropbox(srcPath, destPath); err != nil {
					log.Printf("Gagal move file ke trash Dropbox: %v", err)
					continue
				}
				ijazah.DriveFileID = destPath


			default:
				log.Printf("Storage type tidak dikenali: %s", storageType)
				continue
			}
		}

		// Simpan perubahan DriveFileID lalu soft delete
		if err := config.DB.Save(&ijazah).Error; err != nil {
			log.Printf("[SoftDeleteBatch] gagal save perubahan: %v", err)
			continue
		}
		if err := config.DB.Delete(&ijazah).Error; err != nil {
			log.Printf("[SoftDeleteBatch] gagal soft delete: %v", err)
			continue
		}

		rawUserID, _ := c.Get("user_id")
		helper.LogRiwayatDelete(ijazah, "SOFT_DELETE_BATCH", helper.ToUint(rawUserID))

		successCount++
	}

	c.JSON(http.StatusOK, gin.H{
		"message": fmt.Sprintf("%d data berhasil dihapus (soft delete)", successCount),
		"count":   successCount,
	})
}

// ✅ Hapus Permanen Satu Data
func PermanentDeleteIjazah(c *gin.Context) {
	id := c.Param("id")
	var ijazah models.ArsipIjazah
	if err := config.DB.Unscoped().First(&ijazah, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}

	// Ambil storageType prioritas: DB → helper → .env
	storageType := strings.ToUpper(strings.TrimSpace(ijazah.StorageType))
	if storageType == "" {
		storageType = strings.ToUpper(strings.TrimSpace(helper.GetCurrentStorageType()))
	}
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// Hapus file dari cloud storage dan DB via SafePermanentDeleteWithRollback
	err := helper.SafePermanentDeleteWithRollback(storageType, ijazah.DriveFileID, func() error {
		return config.DB.Unscoped().Delete(&ijazah).Error
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data ijazah permanen: " + err.Error()})
		return
	}

	rawUserID, _ := c.Get("user_id")
	helper.LogRiwayatDelete(ijazah, "PERMANENT_DELETE", helper.ToUint(rawUserID))

	c.JSON(http.StatusOK, gin.H{"message": "Data dihapus permanen dari database dan file dihapus dari cloud"})
}

// ✅ Hapus Permanen Banyak Data (Batch)
func PermanentDeleteIjazahBatch(c *gin.Context) {
	var request struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&request); err != nil || len(request.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	var ijazahs []models.ArsipIjazah
	config.DB.Unscoped().Where("id IN ?", request.IDs).Find(&ijazahs)

	rawUserID, _ := c.Get("user_id")
	uid := helper.ToUint(rawUserID)

	var deletedCount int
	for _, ijazah := range ijazahs {
		// Ambil storageType prioritas: DB → helper → .env
		storageType := strings.ToUpper(strings.TrimSpace(ijazah.StorageType))
		if storageType == "" {
			storageType = strings.ToUpper(strings.TrimSpace(helper.GetCurrentStorageType()))
		}
		if storageType == "" {
			storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
		}

		item := ijazah
		err := helper.SafePermanentDeleteWithRollback(storageType, item.DriveFileID, func() error {
			return config.DB.Unscoped().Delete(&item).Error
		})
		if err == nil {
			deletedCount++
			helper.LogRiwayatDelete(item, "PERMANENT_DELETE_BATCH", uid)
		} else {
			log.Printf("[PermanentDeleteBatch] Gagal hapus ID %d: %v", item.ID, err)
		}
	}

	c.JSON(http.StatusOK, gin.H{"message": "Data berhasil dihapus", "count": deletedCount})
}
