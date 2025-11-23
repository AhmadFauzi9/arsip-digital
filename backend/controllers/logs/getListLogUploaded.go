// FILE: backend/controllers/getListIjazah.go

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

// Log Upload File Ijazah
func GetListLogUploadedIjazah(c *gin.Context) {
	var logUploadedIjazahs []models.LogGagalUploadFileIjazah

	if err := config.DB.Find(&logUploadedIjazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": logUploadedIjazahs})
}

// Log Upload File SKL
func GetListLogUploadedSKL(c *gin.Context) {
	var logUploadedSKL []models.LogGagalUploadFileSKL

	if err := config.DB.Find(&logUploadedSKL).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": logUploadedSKL})
}

// =======================================
// === Log Uploaded Batch Ijazah & SKL ===
// =======================================

// Log Upload Batch Ijazah
func GetLogUploadedBatchIjazah(c *gin.Context) {
	var logUploadedBatchIjazahs []models.LogUploadBatchIjazah

	if err := config.DB.Find(&logUploadedBatchIjazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": logUploadedBatchIjazahs})
}

// Log Upload Batch SKL
func GetLogUploadedBatchSKL(c *gin.Context) {
	var logUploadedBatchSKL []models.LogUploadBatchSKL

	if err := config.DB.Find(&logUploadedBatchSKL).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": logUploadedBatchSKL})
}
