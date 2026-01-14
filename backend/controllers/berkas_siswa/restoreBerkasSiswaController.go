// FILE: backend/controllers/berkas_siswa/restoreBerkasSiswaController.go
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
	"gorm.io/gorm"
)

type RestoreBatchRequest struct {
	IDs []uint `json:"ids" binding:"required"`
}

func normalizeKelasForFolder(kelas string) string {
	s := strings.ToUpper(strings.TrimSpace(kelas))
	s = strings.ReplaceAll(s, "-", "")
	s = strings.ReplaceAll(s, " ", "")
	if s == "" {
		return "UNKNOWN"
	}
	return s
}

func buildKelasTaFolderName(kelas, tahunAjaran string) string {
	k := normalizeKelasForFolder(kelas)
	ta := strings.TrimSpace(tahunAjaran)
	return fmt.Sprintf("Kelas %s TA %s", k, ta)
}

// buang prefix ARCHIVE_<timestamp>_<key>_
func cleanArchivePrefix(name string) string {
	n := strings.TrimSpace(name)
	if n == "" {
		return ""
	}

	upper := strings.ToUpper(n)
	if strings.HasPrefix(upper, "ARCHIVE_") {
		parts := strings.Split(n, "_")
		// minimal: ARCHIVE, ts, key, filename...
		if len(parts) >= 4 {
			return strings.Join(parts[3:], "_")
		}
		return strings.TrimPrefix(n, parts[0]+"_")
	}

	// fallback kalau versi lama "archive_"
	if strings.HasPrefix(strings.ToLower(n), "archive_") {
		parts := strings.Split(n, "_")
		if len(parts) >= 4 {
			return strings.Join(parts[3:], "_")
		}
		return strings.TrimPrefix(n, parts[0]+"_")
	}

	return n
}

func restoreOneFile(storageType string, trash *models.BerkasSiswaTrash, restored *models.BerkasSiswa, fileType string) error {
	ft := strings.ToUpper(strings.TrimSpace(fileType))

	var has bool
	var fileID, fileName string

	switch ft {
	case "IJAZAH_DEPAN":
		has = trash.HasIjazahDepan
		fileID = strings.TrimSpace(trash.DriveFileIDIjazahDepan)
		fileName = strings.TrimSpace(trash.NamaFileIjazahDepan)
	case "IJAZAH_BELAKANG":
		has = trash.HasIjazahBelakang
		fileID = strings.TrimSpace(trash.DriveFileIDIjazahBelakang)
		fileName = strings.TrimSpace(trash.NamaFileIjazahBelakang)
	case "KK":
		has = trash.HasKK
		fileID = strings.TrimSpace(trash.DriveFileIDKK)
		fileName = strings.TrimSpace(trash.NamaFileKK)
	default:
		return nil
	}

	if !has || fileID == "" {
		return nil
	}

	mainFolder := config.GetEnv("DROPBOX_MAIN_FOLDER_BERKAS", "/Berkas Siswa")
	destFolder := path.Join(mainFolder, buildKelasTaFolderName(trash.Kelas, trash.TahunAjaran))

	if strings.ToUpper(storageType) == "DROPBOX" {
		if err := helper.PastikanFolderDropbox(destFolder); err != nil {
			return fmt.Errorf("gagal memastikan folder '%s': %w", destFolder, err)
		}
	}

	baseName := cleanArchivePrefix(fileName)
	if baseName == "" {
		key := strings.TrimSpace(trash.NISN)
		if key == "" {
			key = strings.TrimSpace(trash.Induk)
		}
		if key == "" {
			key = fmt.Sprintf("id_%d", trash.ID)
		}
		switch ft {
		case "IJAZAH_DEPAN":
			baseName = fmt.Sprintf("Ijazah_Depan_%s.pdf", key)
		case "IJAZAH_BELAKANG":
			baseName = fmt.Sprintf("Transkrip_%s.pdf", key)
		case "KK":
			baseName = fmt.Sprintf("KK_%s.pdf", key)
		}
	}

	destPath := path.Join(destFolder, baseName)

	if err := helper.MoveFile(storageType, fileID, destPath); err != nil {
		return err
	}

	switch ft {
	case "IJAZAH_DEPAN":
		restored.HasIjazahDepan = true
		restored.NamaFileIjazahDepan = baseName
		restored.DriveFileIDIjazahDepan = destPath
	case "IJAZAH_BELAKANG":
		restored.HasIjazahBelakang = true
		restored.NamaFileIjazahBelakang = baseName
		restored.DriveFileIDIjazahBelakang = destPath
	case "KK":
		restored.HasKK = true
		restored.NamaFileKK = baseName
		restored.DriveFileIDKK = destPath
	}

	return nil
}

func restoreOne(tx *gorm.DB, trashID uint) error {
	var t models.BerkasSiswaTrash
	if err := tx.First(&t, trashID).Error; err != nil {
		return fmt.Errorf("trash id %d tidak ditemukan", trashID)
	}

	// validasi uniq agar restore tidak bentrok dengan data aktif yang mungkin sudah dibuat ulang
	if strings.TrimSpace(t.NISN) != "" {
		var cnt int64
		if err := tx.Model(&models.BerkasSiswa{}).Where("nisn = ?", t.NISN).Count(&cnt).Error; err != nil {
			return err
		}
		if cnt > 0 {
			return fmt.Errorf("restore gagal: NISN %s sudah ada di data aktif", t.NISN)
		}
	}
	if strings.TrimSpace(t.Induk) != "" {
		var cnt int64
		if err := tx.Model(&models.BerkasSiswa{}).Where("induk = ?", t.Induk).Count(&cnt).Error; err != nil {
			return err
		}
		if cnt > 0 {
			return fmt.Errorf("restore gagal: INDUK %s sudah ada di data aktif", t.Induk)
		}
	}

	storageType := strings.ToUpper(strings.TrimSpace(t.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	restored := models.BerkasSiswa{
		NamaSiswa: t.NamaSiswa,
		Induk:     t.Induk,
		NISN:      t.NISN,

		Kelas:       t.Kelas,
		TahunAjaran: t.TahunAjaran,
		Keterangan:  t.Keterangan,

		HasIjazahDepan:         false,
		NamaFileIjazahDepan:    "",
		LinkDriveIjazahDepan:   "",
		DriveFileIDIjazahDepan: "",

		HasIjazahBelakang:         false,
		NamaFileIjazahBelakang:    "",
		LinkDriveIjazahBelakang:   "",
		DriveFileIDIjazahBelakang: "",

		HasKK:         false,
		NamaFileKK:    "",
		LinkDriveKK:   "",
		DriveFileIDKK: "",

		HasIjazah:      t.HasIjazah,
		IjazahFileName: t.IjazahFileName,
		LinkDrive:      t.LinkDrive,
		DriveFileID:    t.DriveFileID,

		StorageType: t.StorageType,
		UploadedBy:  t.UploadedBy,

		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}

	// handle ijazah gabungan: kalau path sama, move sekali
	if strings.TrimSpace(t.DriveFileIDIjazahDepan) != "" &&
		strings.TrimSpace(t.DriveFileIDIjazahBelakang) != "" &&
		strings.TrimSpace(t.DriveFileIDIjazahDepan) == strings.TrimSpace(t.DriveFileIDIjazahBelakang) {

		moveType := "IJAZAH_DEPAN"
		if strings.TrimSpace(t.NamaFileIjazahDepan) == "" && strings.TrimSpace(t.NamaFileIjazahBelakang) != "" {
			moveType = "IJAZAH_BELAKANG"
		}

		if err := restoreOneFile(storageType, &t, &restored, moveType); err != nil {
			return fmt.Errorf("gagal restore ijazah gabungan: %w", err)
		}

		// samakan kedua field ke hasil restore
		if moveType == "IJAZAH_DEPAN" && restored.DriveFileIDIjazahDepan != "" {
			restored.HasIjazahBelakang = true
			restored.DriveFileIDIjazahBelakang = restored.DriveFileIDIjazahDepan
			restored.NamaFileIjazahBelakang = restored.NamaFileIjazahDepan
		}
		if moveType == "IJAZAH_BELAKANG" && restored.DriveFileIDIjazahBelakang != "" {
			restored.HasIjazahDepan = true
			restored.DriveFileIDIjazahDepan = restored.DriveFileIDIjazahBelakang
			restored.NamaFileIjazahDepan = restored.NamaFileIjazahBelakang
		}
	} else {
		if err := restoreOneFile(storageType, &t, &restored, "IJAZAH_DEPAN"); err != nil {
			return fmt.Errorf("gagal restore ijazah depan: %w", err)
		}
		if err := restoreOneFile(storageType, &t, &restored, "IJAZAH_BELAKANG"); err != nil {
			return fmt.Errorf("gagal restore transkrip: %w", err)
		}
	}

	if err := restoreOneFile(storageType, &t, &restored, "KK"); err != nil {
		return fmt.Errorf("gagal restore KK: %w", err)
	}

	if err := tx.Create(&restored).Error; err != nil {
		return err
	}

	if err := tx.Delete(&models.BerkasSiswaTrash{}, t.ID).Error; err != nil {
		return err
	}

	return nil
}

func RestoreBerkasSiswa(c *gin.Context) {
	idStr := c.Param("id")

	var trash models.BerkasSiswaTrash
	if err := config.DB.First(&trash, idStr).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data trash tidak ditemukan"})
		return
	}

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		return restoreOne(tx, trash.ID)
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal restore: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Berhasil restore."})
}

func RestoreBerkasSiswaBatch(c *gin.Context) {
	var req RestoreBatchRequest
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ids wajib diisi"})
		return
	}

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		for _, id := range req.IDs {
			if err := restoreOne(tx, id); err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal restore batch: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": fmt.Sprintf("Berhasil restore %d item.", len(req.IDs))})
}
