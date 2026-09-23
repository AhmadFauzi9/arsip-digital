// TD-010 FIXED: Package worker diaktifkan dengan scheduler retensi berkala & crash recovery
package worker

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"log"
	"strings"
	"time"
)

// CleanupExpiredIjazahs membersihkan arsip ijazah soft-delete > 3 bulan menggunakan SafePermanentDeleteWithRollback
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
		storageType := strings.ToUpper(strings.TrimSpace(ijazah.StorageType))
		if storageType == "" {
			storageType = "DROPBOX"
		}

		// Hapus cloud file atomik dengan rollback DB
		err := helper.SafePermanentDeleteWithRollback(storageType, ijazah.DriveFileID, func() error {
			return config.DB.Unscoped().Delete(&ijazah).Error
		})
		if err != nil {
			log.Printf("[ERROR] Gagal hapus permanen ijazah NISN %s: %v", ijazah.NISN, err)
		} else {
			log.Printf("[INFO] Data ijazah NISN %s berhasil dihapus permanen.", ijazah.NISN)
		}
	}
}

// CleanupExpiredSKL membersihkan arsip SKL soft-delete > 3 bulan
func CleanupExpiredSKL() {
	threshold := time.Now().AddDate(0, -3, 0)
	var expired []models.SKL

	result := config.DB.Unscoped().Where("deleted_at IS NOT NULL AND deleted_at <= ?", threshold).Find(&expired)
	if result.Error != nil {
		log.Printf("[ERROR] Gagal mengambil SKL expired: %v", result.Error)
		return
	}

	log.Printf("[INFO] Ditemukan %d SKL yang sudah soft delete lebih dari 3 bulan.", len(expired))

	for _, skl := range expired {
		storageType := strings.ToUpper(strings.TrimSpace(skl.StorageType))
		if storageType == "" {
			storageType = "DROPBOX"
		}

		err := helper.SafePermanentDeleteWithRollback(storageType, skl.DriveFileID, func() error {
			return config.DB.Unscoped().Delete(&skl).Error
		})
		if err != nil {
			log.Printf("[ERROR] Gagal hapus permanen SKL NISN %s: %v", skl.NISN, err)
		} else {
			log.Printf("[INFO] Data SKL NISN %s berhasil dihapus permanen.", skl.NISN)
		}
	}
}

// RecoverDanglingBatches memulihkan batch processing yang menggantung akibat restart server
func RecoverDanglingBatches() {
	now := time.Now()
	resIjazah := config.DB.Model(&models.LogUploadBatchIjazah{}).
		Where("status = ?", "processing").
		Updates(map[string]any{
			"status":      "gagal total",
			"message":     "Proses terhenti akibat restart server",
			"finish_time": &now,
		})
	if resIjazah.RowsAffected > 0 {
		log.Printf("[WORKER] Berhasil memulihkan %d batch ijazah menggantung.", resIjazah.RowsAffected)
	}

	resSKL := config.DB.Model(&models.LogUploadBatchSKL{}).
		Where("status = ?", "processing").
		Updates(map[string]any{
			"status":      "gagal total",
			"message":     "Proses terhenti akibat restart server",
			"finish_time": &now,
		})
	if resSKL.RowsAffected > 0 {
		log.Printf("[WORKER] Berhasil memulihkan %d batch SKL menggantung.", resSKL.RowsAffected)
	}
}

// StartRetentionScheduler menjalankan background ticker untuk pembersihan retensi berkala
func StartRetentionScheduler(interval time.Duration) {
	go func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()
		log.Printf("[WORKER] Retention cleaner scheduler aktif (interval: %v)", interval)
		for range ticker.C {
			log.Println("[WORKER] Menjalankan pembersihan retensi arsip kedaluwarsa...")
			CleanupExpiredIjazahs()
			CleanupExpiredSKL()
		}
	}()
}
