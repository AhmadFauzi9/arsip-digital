package worker

// worker/retentionCleaner.go

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"log"
	"time"
)

func CleanupExpiredIjazahs() {
	threshold := time.Now().AddDate(0, -3, 0)
	var expired []models.ArsipIjazah

	result := config.DB.Unscoped().Where("deleted_at IS NOT NULL AND deleted_at <= ?", threshold).Find(&expired)
	if result.Error != nil {
		log.Printf("[ERROR] Gagal mengambil ijazah expired: %v", result.Error)
		return
	}

	log.Printf("[INFO] Ditemukan %d ijazah yang sudah soft delete lebih dari 3 bulan.", len(expired))

	for _, ijazah := range expired {
		if ijazah.DriveFileID != "" {
			err := helper.DeleteFileFromDrive(ijazah.DriveFileID)
			if err != nil {
				log.Printf("[WARNING] Gagal hapus file Drive ID %s: %v", ijazah.DriveFileID, err)
			}
		}

		delResult := config.DB.Unscoped().Delete(&ijazah)
		if delResult.Error != nil {
			log.Printf("[ERROR] Gagal hapus permanen ijazah NISN %s: %v", ijazah.NISN, delResult.Error)
		} else {
			log.Printf("[INFO] Data ijazah NISN %s berhasil dihapus permanen.", ijazah.NISN)
		}
	}
}
