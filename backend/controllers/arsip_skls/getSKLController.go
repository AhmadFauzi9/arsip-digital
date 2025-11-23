package arsip_skls

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

func GetListSKL(c *gin.Context) {
	var data []models.SKL
	if err := config.DB.Find(&data).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data SKL"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": data})
}
