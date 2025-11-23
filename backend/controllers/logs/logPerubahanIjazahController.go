// backend/controllers/logPerubahanIjazahController.go
package logs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

func GetLogPerubahanIjazah(c *gin.Context) {
	nisn := c.Query("nisn")
	updatedBy := c.Query("updated_by")
	tanggal := c.Query("tanggal") // format: YYYY-MM-DD

	var logs []models.LogPerubahanIjazah
	db := config.DB

	if nisn != "" {
		// PERBAIKAN: Mencari di NISN Sebelum ATAU NISN Sesudah
		// Menggunakan LIKE untuk pencarian sebagian (sesuai kebutuhan frontend Anda)
		db = db.Where("nisn_sebelum LIKE ? OR nisn_sesudah LIKE ?", "%"+nisn+"%", "%"+nisn+"%")
	}

	if updatedBy != "" {
		// UpdatedBy sudah benar, mencari di kolom updated_by (yang berisi ID user)
		db = db.Where("updated_by = ?", updatedBy)
	}

	if tanggal != "" {
		if t, err := time.Parse("2006-01-02", tanggal); err == nil {
			start := t.Truncate(24 * time.Hour)
			end := start.Add(24 * time.Hour)
			// UpdatedAt adalah kolom yang menyimpan tanggal/waktu perubahan
			db = db.Where("updated_at >= ? AND updated_at < ?", start, end)
		}
	}

	// Kolom UpdatedBy akan otomatis disertakan karena merupakan field dari struct models.LogPerubahanIjazah
	err := db.Order("updated_at desc").Find(&logs).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data log perubahan"})
		return
	}

	c.JSON(http.StatusOK, logs)
}
