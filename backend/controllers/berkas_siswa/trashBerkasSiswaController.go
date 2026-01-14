// FILE: backend/controllers/berkas_siswa/trashBerkasSiswaController.go
package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

func ListTrashBerkasSiswa(c *gin.Context) {
	tahun := strings.TrimSpace(c.Query("tahun_ajaran"))
	kelas := strings.TrimSpace(c.Query("kelas"))

	q := config.DB.Model(&models.BerkasSiswaTrash{})
	if tahun != "" {
		q = q.Where("tahun_ajaran = ?", tahun)
	}
	if kelas != "" {
		q = q.Where("kelas = ?", kelas)
	}

	var out []models.BerkasSiswaTrash
	if err := q.Order("deleted_at desc").Order("kelas asc").Order("nama_siswa asc").Find(&out).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data trash: " + err.Error()})
		return
	}

	// ✅ frontend-mu expect array langsung
	c.JSON(http.StatusOK, out)
}
