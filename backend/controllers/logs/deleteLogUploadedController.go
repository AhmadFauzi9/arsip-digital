// backend/controllers/deleteLogUploadedController.go
package logs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// =======================================
// === Log Uploaded File Ijazah & SKL ===
// ======================================

// Delete - Log Uploaded File Ijazah + permanen
func DeleteLogUploadedIjazah(c *gin.Context) {
	id := c.Param("id")
	var log_ijazahs models.LogGagalUploadFileIjazah

	// Cari data Ijazah
	if err := config.DB.First(&log_ijazahs, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Ijazah tidak ditemukan"})
		return
	}

	// Hard delete (hapus permanen)
	if err := config.DB.Unscoped().Delete(&log_ijazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "LOG berhasil dihapus"})
}

// Delete Batch - Log Uploaded File Ijazah + permanen
func DeleteLogUploadedBatchFileIjazah(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	var rows []models.LogGagalUploadFileIjazah
	config.DB.Where("id IN ?", req.IDs).Find(&rows)

	deleted := 0
	for _, r := range rows {
		// Hard delete
		if err := config.DB.Unscoped().Delete(&r).Error; err == nil {
			deleted++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   deleted,
	})
}

// Delete - Log Uploaded File SKL + permanen
func DeleteLogUploadedSKL(c *gin.Context) {
	id := c.Param("id")
	var log_skl models.LogGagalUploadFileSKL

	// Cari data SKL
	if err := config.DB.First(&log_skl, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "SKL tidak ditemukan"})
		return
	}

	// Hard delete (hapus permanen)
	if err := config.DB.Unscoped().Delete(&log_skl).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "LOG berhasil dihapus"})
}

// Delete Batch - Log Uploaded File SKL + permanen
func DeleteLogUploadedBatchFileSKL(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	var rows []models.LogGagalUploadFileSKL
	config.DB.Where("id IN ?", req.IDs).Find(&rows)

	deleted := 0
	for _, r := range rows {
		// Hard delete
		if err := config.DB.Unscoped().Delete(&r).Error; err == nil {
			deleted++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   deleted,
	})
}

// =======================================
// === Log Uploaded Batch Ijazah & SKL ===
// =======================================

// Delete - Uploaded Batch Ijazah + permanen
func DeleteLogUploadedBatchIjazah(c *gin.Context) {
	id := c.Param("id")
	var log_ijazahs models.LogUploadBatchIjazah

	// Cari data Ijazah
	if err := config.DB.First(&log_ijazahs, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Ijazah tidak ditemukan"})
		return
	}

	// Hard delete (hapus permanen)
	if err := config.DB.Unscoped().Delete(&log_ijazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "LOG berhasil dihapus"})
}

// Batch Delete - Uploaded Batch Ijazah + permanen
func BatchDeleteLogUploadedBatchIjazah(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	var rows []models.LogUploadBatchIjazah
	config.DB.Where("id IN ?", req.IDs).Find(&rows)

	deleted := 0
	for _, r := range rows {
		// Hard delete
		if err := config.DB.Unscoped().Delete(&r).Error; err == nil {
			deleted++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   deleted,
	})
}

// Delete - Uploaded Batch SKL + permanen
func DeleteLogUploadedBatchSKL(c *gin.Context) {
	id := c.Param("id")
	var log_skl models.LogUploadBatchSKL

	// Cari data SKL
	if err := config.DB.First(&log_skl, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "SKL tidak ditemukan"})
		return
	}

	// Hard delete (hapus permanen)
	if err := config.DB.Unscoped().Delete(&log_skl).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "LOG berhasil dihapus"})
}

// Batch Delete - Uploaded Batch SKL + permanen
func BatchDeleteLogUploadedBatchSKL(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	var rows []models.LogUploadBatchSKL
	config.DB.Where("id IN ?", req.IDs).Find(&rows)

	deleted := 0
	for _, r := range rows {
		// Hard delete
		if err := config.DB.Unscoped().Delete(&r).Error; err == nil {
			deleted++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   deleted,
	})
}
