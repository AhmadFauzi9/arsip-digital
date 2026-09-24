package arsip_skls

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// SoftDeleteSKL memindahkan 1 data SKL ke tong sampah (soft delete)
func SoftDeleteSKL(c *gin.Context) {
	id := c.Param("id")
	var skl models.SKL

	if err := config.DB.First(&skl, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "SKL tidak ditemukan"})
		return
	}

	if err := config.DB.Delete(&skl).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus SKL: " + err.Error()})
		return
	}

	helper.LogAudit(c, "DELETE", "SKL", id, fmt.Sprintf("Soft delete SKL ID %s (%s)", id, skl.NamaSiswa), skl.NamaSiswa)

	c.JSON(http.StatusOK, gin.H{"message": "SKL berhasil dipindahkan ke sampah"})
}

// ListTrashSKL menampilkan daftar SKL yang berada di tempat sampah
func ListTrashSKL(c *gin.Context) {
	var trash []models.SKL
	if err := config.DB.Unscoped().Where("deleted_at IS NOT NULL").Order("deleted_at desc").Find(&trash).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar sampah SKL"})
		return
	}
	c.JSON(http.StatusOK, trash)
}

// PermanentDeleteSKL menghapus data SKL permanen (alias untuk DeleteSKL)
var PermanentDeleteSKL = DeleteSKL

// DeleteSKL menghapus 1 data SKL + file permanen
func DeleteSKL(c *gin.Context) {
	id := c.Param("id")
	var skl models.SKL

	// Cari data SKL (termasuk yang soft-deleted jika diakses dari trash)
	if err := config.DB.Unscoped().First(&skl, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "SKL tidak ditemukan"})
		return
	}

	// Ambil storageType prioritas
	storageType := strings.ToUpper(strings.TrimSpace(skl.StorageType))
	if storageType == "" {
		storageType = "DROPBOX"
	}

	// Hapus file dan database secara aman (anti-orphan)
	if skl.DriveFileID != "" {
		if err := helper.SafePermanentDeleteWithRollback(storageType, skl.DriveFileID, func() error {
			return config.DB.Unscoped().Delete(&skl).Error
		}); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data SKL: " + err.Error()})
			return
		}
	} else {
		if err := config.DB.Unscoped().Delete(&skl).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data SKL"})
			return
		}
	}

	helper.LogAudit(c, "PERMANENT_DELETE", "SKL", id, fmt.Sprintf("Hapus permanen SKL ID %s (%s)", id, skl.NamaSiswa), skl.NamaSiswa)

	c.JSON(http.StatusOK, gin.H{"message": "SKL berhasil dihapus permanen"})
}

// RestoreSKL memulihkan 1 data SKL dari soft delete
func RestoreSKL(c *gin.Context) {
	id := c.Param("id")
	var skl models.SKL

	if err := config.DB.Unscoped().First(&skl, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "SKL tidak ditemukan"})
		return
	}

	if !skl.DeletedAt.Valid {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data belum berada di sampah"})
		return
	}

	if err := config.DB.Unscoped().Model(&skl).Update("deleted_at", nil).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulihkan data SKL"})
		return
	}

	helper.LogAudit(c, "RESTORE", "SKL", id, fmt.Sprintf("Memulihkan SKL ID %s (%s)", id, skl.NamaSiswa), skl.NamaSiswa)

	c.JSON(http.StatusOK, gin.H{"message": "SKL berhasil dipulihkan"})
}

// DeleteSKLBatch menghapus banyak SKL sekaligus + file permanen
func DeleteSKLBatch(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	var rows []models.SKL
	config.DB.Unscoped().Where("id IN ?", req.IDs).Find(&rows)

	deleted := 0
	for _, r := range rows {
		storageType := strings.ToUpper(strings.TrimSpace(r.StorageType))
		if storageType == "" {
			storageType = "DROPBOX"
		}

		if r.DriveFileID != "" {
			err := helper.SafePermanentDeleteWithRollback(storageType, r.DriveFileID, func() error {
				return config.DB.Unscoped().Delete(&r).Error
			})
			if err == nil {
				deleted++
			}
		} else {
			if err := config.DB.Unscoped().Delete(&r).Error; err == nil {
				deleted++
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data SKL berhasil dihapus permanen",
		"count":   deleted,
	})
}
