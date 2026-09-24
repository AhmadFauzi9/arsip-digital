// FILE: backend/controllers/getListLogUploaded.go
package logs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// =======================================
// === Log Uploaded File Ijazah & SKL ===
// ======================================

// Log Upload File Ijazah
func GetListLogUploadedIjazah(c *gin.Context) {
	var logUploadedIjazahs []models.LogUploadFileIjazah
	var totalRows int64

	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}
	query := config.DB.Model(&models.LogUploadFileIjazah{})

	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total log"})
			return
		}
	}

	if err := query.Scopes(helper.PaginateScope(page, limit)).Order("created_at desc").Find(&logUploadedIjazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(logUploadedIjazahs, totalRows, page, limit))
}

// Log Upload File SKL
func GetListLogUploadedSKL(c *gin.Context) {
	var logUploadedSKL []models.LogUploadFileSKL
	var totalRows int64

	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}
	query := config.DB.Model(&models.LogUploadFileSKL{})

	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total log"})
			return
		}
	}

	if err := query.Scopes(helper.PaginateScope(page, limit)).Order("created_at desc").Find(&logUploadedSKL).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(logUploadedSKL, totalRows, page, limit))
}

// =======================================
// === Log Uploaded Batch Ijazah & SKL ===
// =======================================

// Log Upload Batch Ijazah
func GetLogUploadedBatchIjazah(c *gin.Context) {
	var logUploadedBatchIjazahs []models.LogUploadBatchIjazah
	var totalRows int64

	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}
	query := config.DB.Model(&models.LogUploadBatchIjazah{})

	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total log batch"})
			return
		}
	}

	if err := query.Scopes(helper.PaginateScope(page, limit)).Order("created_at desc").Find(&logUploadedBatchIjazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(logUploadedBatchIjazahs, totalRows, page, limit))
}

// Log Upload Batch SKL
func GetLogUploadedBatchSKL(c *gin.Context) {
	var logUploadedBatchSKL []models.LogUploadBatchSKL
	var totalRows int64

	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}
	query := config.DB.Model(&models.LogUploadBatchSKL{})

	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total log batch SKL"})
			return
		}
	}

	if err := query.Scopes(helper.PaginateScope(page, limit)).Order("created_at desc").Find(&logUploadedBatchSKL).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(logUploadedBatchSKL, totalRows, page, limit))
}
