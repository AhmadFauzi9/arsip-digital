package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// ✅ Tampilkan daftar data di Sampah
func ListTrashIjazah(c *gin.Context) {
	var trash []models.ArsipIjazah
	config.DB.Unscoped().Where("deleted_at IS NOT NULL").Find(&trash)
	c.JSON(http.StatusOK, trash)
}
