---
sidebar_position: 73
title: Delete Ijazah (Soft Delete & Permanent)
sidebar_label: deleteIjazahController.go
slug: Arsip-Digital/backend/controllers/arsip_ijazahs/deleteIjazahController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/deleteIjazahController.go`</Highlight>

Controller ini menyediakan:

- **Soft delete** (pindah ke trash + soft delete DB)
- **Permanent delete** (hapus permanen DB + hapus file cloud)

Masing-masing tersedia untuk **single** dan **batch**.

---

## 🧾 Endpoint yang Dilayani (Umum)

| Fungsi | Method | Input | Output |
|---|---|---|---|
| `SoftDeleteIjazah` | `DELETE` | `:id` | JSON message |
| `SoftDeleteBatchIjazah` | `DELETE/POST` | JSON `{"ids":[...]}` | JSON count |
| `PermanentDeleteIjazah` | `DELETE` | `:id` | JSON message |
| `PermanentDeleteIjazahBatch` | `DELETE/POST` | JSON `{"ids":[...]}` | JSON count |

---

## 🗑️ Soft Delete: Move + Rename

Jika `DriveFileID` ada, file dipindah ke trash dan di-rename:

- nama trash: `archive_<NamaFile>`

Per storage:

- **DROPBOX**
  - env: `DROPBOX_MAIN_FOLDER`, `DROPBOX_TRASH_FOLDER`
  - ensure folder: `PastikanFolderDropbox`
  - move: `MoveFileInDropbox`
  - `DriveFileID` diupdate jadi path baru

- **GOOGLE_DRIVE**
  - ensure folder trash: `PastikanFolderGoogleDrive`
  - move: `MoveFileInDrive`
  - rename: `RenameFileInDrive`
  - `DriveFileID` tetap ID

- **IDCLOUDHOST**
  - env: `IDCLOUDHOST_TRASH_FOLDER`
  - ensure folder: `PastikanFolderIdCloudHost`
  - move: `MoveFileInIdCloudHost`
  - `DriveFileID` diupdate jadi path baru

Setelah itu:
- `DB.Save()` (menyimpan DriveFileID baru)
- `DB.Delete()` (soft delete)

---

## ❌ Permanent Delete: Unscoped + DeleteFile

- Ambil record pakai `Unscoped()`
- Hapus file cloud: `helper.DeleteFile(storageType, DriveFileID)`
- Hapus record DB: `Unscoped().Delete(...)`

---

## ✅ Full Code (Sumber Utuh)

~~~go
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

		case "GOOGLE_DRIVE":
			// Pastikan folder trash ada (buat jika perlu) lalu move & rename
			trashFolderID, err := helper.PastikanFolderGoogleDrive(config.GetEnv("GOOGLE_DRIVE_TRASH_FOLDER_NAME", "Trash Arsip Ijazah"))
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal pastikan folder trash di Google Drive", "details": err.Error()})
				return
			}
			// move file to trash folder id
			if err := helper.MoveFileInDrive(ijazah.DriveFileID, trashFolderID); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memindahkan file ke trash Google Drive", "details": err.Error()})
				return
			}
			if err := helper.RenameFileInDrive(ijazah.DriveFileID, archiveName); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal rename file di Google Drive", "details": err.Error()})
				return
			}
			// untuk Google Drive, DriveFileID tetap id (tidak berubah) jadi no update needed

		case "IDCLOUDHOST":
			trashFolder := config.GetEnv("IDCLOUDHOST_TRASH_FOLDER", "/Trash Arsip Ijazah")
			if err := helper.PastikanFolderIdCloudHost(trashFolder); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat folder trash IDCloudHost", "details": err.Error()})
				return
			}
			dest := path.Join(trashFolder, archiveName)
			if err := helper.MoveFileInIdCloudHost(ijazah.DriveFileID, dest); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memindahkan file ke trash IDCloudHost", "details": err.Error()})
				return
			}
			ijazah.DriveFileID = dest
		default:
			c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Storage type tidak dikenali: %s", storageType)})
			return
		}
	}

	// update DB (save updated DriveFileID jika ada) lalu soft delete
	if err := config.DB.Save(&ijazah).Error; err != nil {
		log.Printf("[SoftDelete] gagal save perubahan: %v\n", err)
	}
	if err := config.DB.Delete(&ijazah).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal melakukan soft delete data"})
		return
	}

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

			case "GOOGLE_DRIVE":
				trashFolderID, err := helper.PastikanFolderGoogleDrive(config.GetEnv("GOOGLE_DRIVE_TRASH_FOLDER_NAME", "Trash Arsip Ijazah"))
				if err != nil {
					log.Printf("Gagal pastikan trash folder Google Drive: %v", err)
					continue
				}
				if err := helper.MoveFileInDrive(ijazah.DriveFileID, trashFolderID); err != nil {
					log.Printf("Gagal move file di Google Drive: %v", err)
					continue
				}
				if err := helper.RenameFileInDrive(ijazah.DriveFileID, archiveName); err != nil {
					log.Printf("Gagal rename file di Google Drive: %v", err)
					continue
				}
				// DriveFileID tetap sama di Google Drive

			case "IDCLOUDHOST":
				trashFolder := config.GetEnv("IDCLOUDHOST_TRASH_FOLDER", "/Trash Arsip Ijazah")
				if err := helper.PastikanFolderIdCloudHost(trashFolder); err != nil {
					log.Printf("Gagal pastikan trash folder IDCloudHost: %v", err)
					continue
				}
				dest := path.Join(trashFolder, archiveName)
				if err := helper.MoveFileInIdCloudHost(ijazah.DriveFileID, dest); err != nil {
					log.Printf("Gagal move file di IDCloudHost: %v", err)
					continue
				}
				ijazah.DriveFileID = dest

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

	// Hapus file dari storage sesuai type
	if ijazah.DriveFileID != "" {
		if err := helper.DeleteFile(storageType, ijazah.DriveFileID); err != nil {
			log.Printf("Gagal hapus file ID %s dari %s: %v", ijazah.DriveFileID, storageType, err)
		}
	}

	config.DB.Unscoped().Delete(&ijazah)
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

		if ijazah.DriveFileID != "" {
			if err := helper.DeleteFile(storageType, ijazah.DriveFileID); err != nil {
				log.Printf("Gagal hapus file ID %s dari %s: %v", ijazah.DriveFileID, storageType, err)
			}
		}

		if err := config.DB.Unscoped().Delete(&ijazah).Error; err == nil {
			deletedCount++
		}
	}

	c.JSON(http.StatusOK, gin.H{"message": "Data berhasil dihapus", "count": deletedCount})
}

~~~
