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

// Delete - Uploaded Batch Ijazah + permanen (Support both batch and single items)
func DeleteLogUploadedBatchIjazah(c *gin.Context) {
	id := c.Param("id")
	var log_ijazahs models.LogUploadBatchIjazah

	// 1. Coba hapus dari batch logs
	if err := config.DB.First(&log_ijazahs, id).Error; err == nil {
		if log_ijazahs.BatchID != "" {
			config.DB.Unscoped().Where("batch_id = ?", log_ijazahs.BatchID).Delete(&models.LogUploadFileIjazah{})
		}
		if err := config.DB.Unscoped().Delete(&log_ijazahs).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data batch"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "LOG berhasil dihapus"})
		return
	}

	// 2. Jika tidak ada di batch, coba hapus dari single file logs
	var log_file models.LogUploadFileIjazah
	if err := config.DB.First(&log_file, id).Error; err == nil {
		if err := config.DB.Unscoped().Delete(&log_file).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data log"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "LOG berhasil dihapus"})
		return
	}

	c.JSON(http.StatusNotFound, gin.H{"error": "Log tidak ditemukan"})
}

// Batch Delete - Uploaded Batch Ijazah + permanen (Support batch and standalone single files)
func BatchDeleteLogUploadedBatchIjazah(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	// 1. Hapus child file logs untuk semua batch yang cocok
	var batches []models.LogUploadBatchIjazah
	config.DB.Where("id IN ?", req.IDs).Find(&batches)
	var batchIDs []string
	for _, b := range batches {
		if b.BatchID != "" {
			batchIDs = append(batchIDs, b.BatchID)
		}
	}
	if len(batchIDs) > 0 {
		config.DB.Unscoped().Where("batch_id IN ?", batchIDs).Delete(&models.LogUploadFileIjazah{})
	}
	resBatch := config.DB.Unscoped().Where("id IN ?", req.IDs).Delete(&models.LogUploadBatchIjazah{})

	// 2. Hapus juga jika ada ID yang merupakan single upload file log
	resFile := config.DB.Unscoped().Where("id IN ?", req.IDs).Delete(&models.LogUploadFileIjazah{})

	totalAffected := resBatch.RowsAffected + resFile.RowsAffected

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   int(totalAffected),
	})
}

// Delete - Uploaded Batch SKL + permanen (Support both batch and single items)
func DeleteLogUploadedBatchSKL(c *gin.Context) {
	id := c.Param("id")
	var log_skl models.LogUploadBatchSKL

	// 1. Coba hapus dari batch logs
	if err := config.DB.First(&log_skl, id).Error; err == nil {
		if log_skl.BatchID != "" {
			config.DB.Unscoped().Where("batch_id = ?", log_skl.BatchID).Delete(&models.LogUploadFileSKL{})
		}
		if err := config.DB.Unscoped().Delete(&log_skl).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data batch SKL"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "LOG berhasil dihapus"})
		return
	}

	// 2. Jika tidak ada di batch, coba hapus dari single file logs
	var log_file models.LogUploadFileSKL
	if err := config.DB.First(&log_file, id).Error; err == nil {
		if err := config.DB.Unscoped().Delete(&log_file).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data log SKL"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "LOG berhasil dihapus"})
		return
	}

	c.JSON(http.StatusNotFound, gin.H{"error": "Log tidak ditemukan"})
}

// Batch Delete - Uploaded Batch SKL + permanen (Support batch and standalone single files)
func BatchDeleteLogUploadedBatchSKL(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input tidak valid"})
		return
	}

	// 1. Hapus child file logs untuk semua batch yang cocok
	var batches []models.LogUploadBatchSKL
	config.DB.Where("id IN ?", req.IDs).Find(&batches)
	var batchIDs []string
	for _, b := range batches {
		if b.BatchID != "" {
			batchIDs = append(batchIDs, b.BatchID)
		}
	}
	if len(batchIDs) > 0 {
		config.DB.Unscoped().Where("batch_id IN ?", batchIDs).Delete(&models.LogUploadFileSKL{})
	}
	resBatch := config.DB.Unscoped().Where("id IN ?", req.IDs).Delete(&models.LogUploadBatchSKL{})

	// 2. Hapus juga jika ada ID yang merupakan single upload file log
	resFile := config.DB.Unscoped().Where("id IN ?", req.IDs).Delete(&models.LogUploadFileSKL{})

	totalAffected := resBatch.RowsAffected + resFile.RowsAffected

	c.JSON(http.StatusOK, gin.H{
		"message": "Data LOG berhasil dihapus",
		"count":   int(totalAffected),
	})
}
