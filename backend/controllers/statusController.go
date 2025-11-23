// FILE: backend/controllers/berkas_siswa/statusController.go
package controllers

import (
	"arsip-digital/backend/config"
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetUploadStatus mengecek status proses upload konversi berdasarkan job_id
func GetUploadStatus(c *gin.Context) {
	jobID := c.Param("job_id")
	if jobID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "job_id diperlukan"})
		return
	}

	// Ambil semua data (status, error, pdf_url, dll) dari Redis Hash
	ctx := context.Background()
	statusData, err := config.RedisClient.HGetAll(ctx, "job:"+jobID).Result()

	if err != nil || len(statusData) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Job tidak ditemukan atau sudah kadaluarsa"})
		return
	}

	c.JSON(http.StatusOK, statusData)
}
