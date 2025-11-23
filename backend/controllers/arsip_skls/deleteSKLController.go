// controllers/deleteSKLController.go
package arsip_skls

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// DeleteSKL menghapus 1 data SKL + file permanen
func DeleteSKL(c *gin.Context) {
	id := c.Param("id")
	var skl models.SKL

	// Cari data SKL
	if err := config.DB.First(&skl, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "SKL tidak ditemukan"})
		return
	}

	// Hapus file dari storage jika ada
	if skl.DriveFileID != "" {
		switch strings.ToUpper(strings.TrimSpace(skl.StorageType)) {
		case "DROPBOX":
			_ = helper.DeleteFileFromDropbox(skl.DriveFileID)
		case "GOOGLE_DRIVE":
			_ = helper.DeleteFileFromDrive(skl.DriveFileID)
		case "IDCLOUDHOST":
			_ = helper.DeleteFileFromIdCloudHost(skl.DriveFileID)
		}
	}

	// Hard delete (hapus permanen)
	if err := config.DB.Unscoped().Delete(&skl).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data SKL"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "SKL berhasil dihapus permanen"})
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
	config.DB.Where("id IN ?", req.IDs).Find(&rows)

	deleted := 0
	for _, r := range rows {
		// Hapus file dari storage
		if r.DriveFileID != "" {
			_ = helper.DeleteFile(strings.ToUpper(strings.TrimSpace(r.StorageType)), r.DriveFileID)
		}

		// Hard delete
		if err := config.DB.Unscoped().Delete(&r).Error; err == nil {
			deleted++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data SKL berhasil dihapus permanen",
		"count":   deleted,
	})
}
