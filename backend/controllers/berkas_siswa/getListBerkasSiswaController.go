package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// 📄 GetListBerkasSiswa: Menampilkan daftar berkas siswa (aktif) dengan filter
func GetListBerkasSiswa(c *gin.Context) {
	var berkasSiswa []models.BerkasSiswa

	// 1. Ambil query parameter 'tingkat' dari URL (contoh: ?tingkat=kelas_7)
	tingkatParam := c.Query("tingkat")
	log.Printf("Backend: Received filter for tingkat: %s", tingkatParam)

	query := config.DB.Where("deleted_at IS NULL")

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

	// Eksekusi query
	result := query.Find(&berkasSiswa)
	if result.Error != nil {
		log.Printf("Backend: Database error: %v", result.Error)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data berkas siswa"})
		return
	}

	log.Printf("Backend: Found %d records.", len(berkasSiswa))
	c.JSON(http.StatusOK, gin.H{"data": berkasSiswa})
}
