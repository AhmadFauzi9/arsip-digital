// FILE: backend/controllers/getListIjazah.go

package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetListIjazah menampilkan daftar ijazah yang belum dihapus (aktif)
func GetListIjazah(c *gin.Context) {
	var ijazahs []models.ArsipIjazah

	if err := config.DB.Find(&ijazahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data ijazah"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": ijazahs})
}
