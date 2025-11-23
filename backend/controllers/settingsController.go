package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// Ambil semua setting
func GetSettings(c *gin.Context) {
	var settings []models.Setting
	config.DB.Find(&settings)
	c.JSON(http.StatusOK, gin.H{"settings": settings})
}

// Update atau buat setting baru
func UpdateSetting(c *gin.Context) {
	var req models.Setting
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var existing models.Setting
	if err := config.DB.Where("key = ?", req.Key).First(&existing).Error; err == nil {
		// Update
		existing.Value = req.Value
		config.DB.Save(&existing)
	} else {
		// Insert baru
		config.DB.Create(&req)
	}

	c.JSON(http.StatusOK, gin.H{"message": "Setting updated successfully"})
}
