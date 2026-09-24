package arsip_skls

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

func GetListSKL(c *gin.Context) {
	var data []models.SKL
	var totalRows int64

	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}
	query := config.DB.Model(&models.SKL{})

	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total data SKL"})
			return
		}
	}

	if err := query.Scopes(helper.PaginateScope(page, limit)).Order("created_at desc").Find(&data).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data SKL"})
		return
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(data, totalRows, page, limit))
}
