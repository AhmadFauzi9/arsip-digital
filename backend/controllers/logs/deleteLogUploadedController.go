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
	var log_ijazahs models.LogUploadFileIjazah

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

// Delete Batch - Log Uploaded File Ijazah + permanen (TD-011 FIXED: Bulk delete 1 query)
func DeleteLogUploadedBatchFileIjazah(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	// TD-011 FIXED: Eliminasi N+1 query loop menjadi single bulk delete query
	result := config.DB.Unscoped().Where("id IN ?", req.IDs).Delete(&models.LogUploadFileIjazah{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data log ijazah"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   int(result.RowsAffected),
	})
}

// Delete - Log Uploaded File SKL + permanen
func DeleteLogUploadedSKL(c *gin.Context) {
	id := c.Param("id")
	var log_skl models.LogUploadFileSKL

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

// Delete Batch - Log Uploaded File SKL + permanen (TD-011 FIXED: Bulk delete 1 query)
func DeleteLogUploadedBatchFileSKL(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	// TD-011 FIXED: Eliminasi N+1 query loop menjadi single bulk delete query
	result := config.DB.Unscoped().Where("id IN ?", req.IDs).Delete(&models.LogUploadFileSKL{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data log SKL"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   int(result.RowsAffected),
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

// Batch Delete - Uploaded Batch Ijazah + permanen (TD-011 FIXED: Bulk delete 1 query)
func BatchDeleteLogUploadedBatchIjazah(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	// TD-011 FIXED: Eliminasi N+1 query loop menjadi single bulk delete query
	result := config.DB.Unscoped().Where("id IN ?", req.IDs).Delete(&models.LogUploadBatchIjazah{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data batch ijazah"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   int(result.RowsAffected),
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

// Batch Delete - Uploaded Batch SKL + permanen (TD-011 FIXED: Bulk delete 1 query)
func BatchDeleteLogUploadedBatchSKL(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	// TD-011 FIXED: Eliminasi N+1 query loop menjadi single bulk delete query
	result := config.DB.Unscoped().Where("id IN ?", req.IDs).Delete(&models.LogUploadBatchSKL{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data batch SKL"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   int(result.RowsAffected),
	})
}
