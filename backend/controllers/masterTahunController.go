// backend/controllers/masterTahunController.go
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetAllMasterTahun mengembalikan semua data master tahun ajaran untuk dropdown list.
// Diurutkan berdasarkan kode DESC.
func GetAllMasterTahun(c *gin.Context) {
	var list []models.MasterTahunAjaran
	if err := config.DB.Order("kode desc").Find(&list).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data tahun ajaran"})
		return
	}
	c.JSON(http.StatusOK, list)
}
