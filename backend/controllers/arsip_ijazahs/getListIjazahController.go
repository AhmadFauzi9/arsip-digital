// FILE: backend/controllers/getListIjazah.go

package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetListIjazah menampilkan daftar ijazah yang belum dihapus (aktif) dengan opsi pagination
func GetListIjazah(c *gin.Context) {
	var ijazahs []models.ArsipIjazah
	var totalRows int64

	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}
	query := config.DB.Model(&models.ArsipIjazah{})

	// Hitung total data jika server-side pagination diaktifkan
	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total data ijazah"})
			return
		}
	}

	if err := query.Preload("KelasRef").Scopes(helper.PaginateScope(page, limit)).Order("created_at desc").Find(&ijazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data ijazah"})
		return
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(ijazahs, totalRows, page, limit))
}
