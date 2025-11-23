package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// ListTrashBerkasSiswa: Tampilkan daftar data di Sampah
func ListTrashBerkasSiswa(c *gin.Context) {
	var berkasSiswa []models.BerkasSiswa

	// Ambil semua data yang soft-deleted (menggunakan Unscoped dan Where DeletedAt IS NOT NULL)
	if err := config.DB.Unscoped().Where("deleted_at IS NOT NULL").Find(&berkasSiswa).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data sampah berkas siswa"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": berkasSiswa})
}
