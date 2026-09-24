package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// 📄 GetListBerkasSiswa: Menampilkan daftar berkas siswa (aktif) dengan filter dan opsi pagination
func GetListBerkasSiswa(c *gin.Context) {
	var berkasSiswa []models.BerkasSiswa
	var totalRows int64

	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}

	// 1. Ambil query parameter 'tingkat' dari URL (contoh: ?tingkat=kelas_7)
	tingkatParam := c.Query("tingkat")
	log.Printf("Backend: Received filter for tingkat: %s", tingkatParam)

	query := config.DB.Model(&models.BerkasSiswa{}).Where("deleted_at IS NULL")

	// 2. Jika parameter 'tingkat' ada, tambahkan ke filter berdasarkan prefix kelas
	if tingkatParam != "" {
		var kelasPrefix string
		// Petakan URL parameter ke prefix kelas
		switch tingkatParam {
		case "kelas_7":
			kelasPrefix = "7"
		case "kelas_8":
			kelasPrefix = "8"
		case "kelas_9":
			kelasPrefix = "9"
		case "kelas_10":
			kelasPrefix = "X"
		case "kelas_11":
			kelasPrefix = "XI"
		case "kelas_12":
			kelasPrefix = "XII"
		}

		if kelasPrefix != "" {
			// Filter berdasarkan prefix kolom kelas
			query = query.Where("kelas LIKE ?", kelasPrefix+"%")
			log.Printf("Backend: Applying filter 'kelas LIKE %s%%'", kelasPrefix)
		}
	}

	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total berkas siswa"})
			return
		}
	}

	// Eksekusi query dengan paginasi dinamis
	result := query.Scopes(helper.PaginateScope(page, limit)).Order("id desc").Find(&berkasSiswa)
	if result.Error != nil {
		log.Printf("Backend: Database error: %v", result.Error)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data berkas siswa"})
		return
	}

	log.Printf("Backend: Found %d records.", len(berkasSiswa))
	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(berkasSiswa, totalRows, page, limit))
}
