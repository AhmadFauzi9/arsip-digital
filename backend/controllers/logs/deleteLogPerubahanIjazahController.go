// backend/controllers/deleteLogPerubahanIjazahController.go
package logs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
)

// Struktur untuk menerima array ID dari frontend
type DeleteBatchRequest struct {
	IDs []uint `json:"ids"`
}

func BatchDeleteLogPerubahanIjazah(c *gin.Context) {
	var req DeleteBatchRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}

	if len(req.IDs) == 0 {
		c.JSON(http.StatusOK, gin.H{"message": "Tidak ada ID yang dikirim. Tidak ada aksi dilakukan."})
		return
	}

	// Hapus log dari database berdasarkan ID
	// Perlu diperhatikan: menggunakan .Delete() pada model GORM akan melakukan HARD DELETE
	result := config.DB.Where("id IN ?", req.IDs).Delete(&models.LogPerubahanIjazah{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus log perubahan secara batch"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tidak ada log yang ditemukan untuk dihapus"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": fmt.Sprintf("%d log perubahan berhasil dihapus", result.RowsAffected)})
}
