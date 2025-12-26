---
sidebar_position: 76
title: Restore Ijazah dari Trash (Single)
sidebar_label: restoreIjazahController.go
slug: Arsip-Digital/backend/controllers/arsip_ijazahs/restoreIjazahController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/restoreIjazahController.go`</Highlight>

`RestoreIjazah` memulihkan **1 ijazah** yang sudah soft delete:

- mengembalikan file dari trash ke folder utama (jika perlu)
- mengosongkan `deleted_at` di DB

Logika restore file dibuat reusable via helper internal:

- `restoreOneIjazah(ijazah *models.ArsipIjazah)`

---

## 🧾 Endpoint yang Dilayani (Umum)

| Fungsi | Method | Param | Output |
|---|---|---|---|
| `RestoreIjazah` | `PUT` | `:id` | JSON message |

---

## ✅ Validasi Awal

- Ambil data: `DB.Unscoped().First(...)`
- Jika data belum di trash (`DeletedAt` tidak valid) → `400`.

---

## ☁️ Restore File per Storage (Ringkas)

Storage type dipilih: DB → helper → env `DEFAULT_STORAGE_TYPE`.

- **DROPBOX**
  - candidates sumber: `DriveFileID`, `trash/archive_...`, `main/archive_...`
  - move ke `main/<NamaFile>` dan update `DriveFileID` jadi path main

- **GOOGLE_DRIVE**
  - ensure main folder: `DRIVE_TARGET_FOLDER_NAME` (default "Arsip Ijazah")
  - move + rename balik

- **IDCLOUDHOST**
  - ensure main folder: `IDCLOUDHOST_MAIN_FOLDER`
  - move dari kandidat sumber, update `DriveFileID`

---

## 🗃️ Restore DB

- `DB.Save()` menyimpan DriveFileID baru (jika ada perubahan)
- `DB.Unscoped().Model(...).UpdateColumn("deleted_at", nil)` untuk restore record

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

// RestoreIjazah mengembalikan satu data ijazah dari soft delete
func RestoreIjazah(c *gin.Context) {
	id := c.Param("id")
	var ijazah models.ArsipIjazah

	if err := config.DB.Unscoped().First(&ijazah, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}
	if !ijazah.DeletedAt.Valid {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data belum berada di sampah"})
		return
	}

	if err := restoreOneIjazah(&ijazah); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulihkan file", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Data berhasil dipulihkan dan file dikembalikan"})
}

// helper internal: restoreOneIjazah digunakan oleh RestoreIjazah dan RestoreIjazahBatch
func restoreOneIjazah(ijazah *models.ArsipIjazah) error {
	if ijazah.DriveFileID == "" {
		// nothing to move, still allow DB restore
		return nil
	}

	storageType := strings.ToUpper(strings.TrimSpace(ijazah.StorageType))
	if storageType == "" {
		storageType = strings.ToUpper(strings.TrimSpace(helper.GetCurrentStorageType()))
	}
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	switch storageType {
	case "DROPBOX":
		mainFolder := config.GetEnv("DROPBOX_MAIN_FOLDER", "/Arsip Ijazah")
		trashFolder := config.GetEnv("DROPBOX_TRASH_FOLDER", "/Trash Arsip Ijazah")

		// ensure folders exist
		if err := helper.PastikanFolderDropbox(mainFolder); err != nil {
			// non fatal: log and continue
			log.Printf("[restoreOneIjazah] warning ensure mainFolder: %v\n", err)
		}
		if err := helper.PastikanFolderDropbox(trashFolder); err != nil {
			log.Printf("[restoreOneIjazah] warning ensure trashFolder: %v\n", err)
		}

		archiveName := "archive_" + ijazah.NamaFile
		srcCandidates := []string{}
		// prefer current DriveFileID if it's an absolute path or id:
		if strings.HasPrefix(ijazah.DriveFileID, "/") || strings.HasPrefix(ijazah.DriveFileID, "id:") {
			srcCandidates = append(srcCandidates, ijazah.DriveFileID)
		}
		// also try trashFolder/archiveName
		srcCandidates = append(srcCandidates, path.Join(trashFolder, archiveName))
		// also try mainFolder/archiveName (in case softdelete only renamed in place)
		srcCandidates = append(srcCandidates, path.Join(mainFolder, archiveName))

		destPath := path.Join(mainFolder, ijazah.NamaFile)
		var lastErr error
		found := false
		for _, src := range srcCandidates {
			if strings.TrimSpace(src) == "" {
				continue
			}
			if err := helper.MoveFileInDropbox(src, destPath); err == nil {
				// success
				ijazah.DriveFileID = destPath
				found = true
				break
			} else {
				lastErr = err
			}
		}
		if !found {
			return fmt.Errorf("gagal memindahkan file ke arsip utama (Dropbox) tried=%v last_err=%v", srcCandidates, lastErr)
		}

	case "GOOGLE_DRIVE":
		// ensure main folder exists (get or create)
		mainFolderID, err := helper.PastikanFolderGoogleDrive(config.GetEnv("DRIVE_TARGET_FOLDER_NAME", "Arsip Ijazah"))
		if err != nil {
			return fmt.Errorf("gagal pastikan folder utama Google Drive: %w", err)
		}
		if err := helper.MoveFileInDrive(ijazah.DriveFileID, mainFolderID); err != nil {
			return fmt.Errorf("gagal memindahkan file ke folder utama (Drive): %w", err)
		}
		if err := helper.RenameFileInDrive(ijazah.DriveFileID, ijazah.NamaFile); err != nil {
			return fmt.Errorf("gagal me-rename file ke nama asli (Drive): %w", err)
		}
		// DriveFileID tetap id (tidak berubah)

	case "IDCLOUDHOST":
		mainFolder := config.GetEnv("IDCLOUDHOST_MAIN_FOLDER", "/Arsip Ijazah")
		if err := helper.PastikanFolderIdCloudHost(mainFolder); err != nil {
			return fmt.Errorf("gagal pastikan folder utama idcloudhost: %w", err)
		}
		// candidate src: DriveFileID, trash folder + archive_, mainFolder + archive_
		archiveName := "archive_" + ijazah.NamaFile
		candidates := []string{ijazah.DriveFileID, path.Join(config.GetEnv("IDCLOUDHOST_TRASH_FOLDER", "/Trash Arsip Ijazah"), archiveName), path.Join(mainFolder, archiveName)}
		dest := path.Join(mainFolder, ijazah.NamaFile)
		var lastErr error
		found := false
		for _, src := range candidates {
			if strings.TrimSpace(src) == "" {
				continue
			}
			if err := helper.MoveFileInIdCloudHost(src, dest); err == nil {
				ijazah.DriveFileID = dest
				found = true
				break
			} else {
				lastErr = err
			}
		}
		if !found {
			return fmt.Errorf("gagal memindahkan file ke arsip utama (IDCloudHost) tried=%v last_err=%v", candidates, lastErr)
		}

	default:
		return fmt.Errorf("storage type tidak dikenali: %s", storageType)
	}

	// update DB save new DriveFileID
	if err := config.DB.Save(ijazah).Error; err != nil {
		log.Printf("[restoreOneIjazah] gagal save DriveFileID: %v\n", err)
		// not fatal for restore; still treat as success
	}

	// finally unset deleted_at in DB for this record
	if err := config.DB.Unscoped().Model(ijazah).UpdateColumn("deleted_at", nil).Error; err != nil {
		return fmt.Errorf("gagal mengupdate DB deleted_at: %w", err)
	}

	return nil
}

~~~
