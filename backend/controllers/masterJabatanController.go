// backend/controllers/masterJabatanController.go
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetAllMasterJabatan mengambil semua data master jabatan dari database
func GetAllMasterJabatan(c *gin.Context) {
	var jabatans []models.MasterJabatan

	if err := config.DB.Order("id asc").Find(&jabatans).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data jabatan: " + err.Error()})
		return
	}

	// Auto-seed default jabatan jika tabel masih kosong
	if len(jabatans) == 0 {
		defaultPositions := []string{
			"Kepala Sekolah",
			"Waka Kurikulum",
			"Waka Kesiswaan",
			"Humas",
			"Koordinator Media",
			"Pembina Pramuka",
			"Guru Mapel",
		}
		for _, name := range defaultPositions {
			row := models.MasterJabatan{NamaJabatan: name}
			_ = config.DB.Create(&row)
		}
		_ = config.DB.Order("id asc").Find(&jabatans)
	}

	c.JSON(http.StatusOK, jabatans)
}
