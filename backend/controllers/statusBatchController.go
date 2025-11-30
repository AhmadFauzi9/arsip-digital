// backend/controllers/statusBatchController.go
package controllers

import (
	"arsip-digital/backend/config"
	"context"
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/go-redis/redis/v8"
)

// Helper: Check Status (PENTING: Harus ada agar endpoint GET batch_status berfungsi)
func CheckBatchStatus(c *gin.Context) {
	batchID := c.Param("batch_id")
	key := "batch_progress:" + batchID

	if config.RedisClient == nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Redis client not initialized"})
		return
	}

	val, err := config.RedisClient.Get(context.Background(), key).Result()
	if err == redis.Nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Batch ID tidak ditemukan atau sudah kadaluarsa"})
		return
	} else if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil status redis", "details": err.Error()})
		return
	}

	var statusData map[string]any
	if err := json.Unmarshal([]byte(val), &statusData); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal parsing data status"})
		return
	}

	c.JSON(http.StatusOK, statusData)
}
