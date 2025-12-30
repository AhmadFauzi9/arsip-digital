// FILE: backend/controllers/berkas_siswa/rolloverTahunAjaranController.go
package berkas_siswa

import (
	"arsip-digital/backend/services"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

type RolloverTahunAjaranBerkasSiswaRequest struct {
	FromTahunAjaran string `json:"from_tahun_ajaran" binding:"required"`
	ToTahunAjaran   string `json:"to_tahun_ajaran" binding:"required"`
}

func RolloverTahunAjaranBerkasSiswa(c *gin.Context) {
	var req RolloverTahunAjaranBerkasSiswaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	from := strings.TrimSpace(req.FromTahunAjaran)
	to := strings.TrimSpace(req.ToTahunAjaran)

	if from == "" || to == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "from_tahun_ajaran dan to_tahun_ajaran wajib diisi"})
		return
	}
	if from == to {
		c.JSON(http.StatusBadRequest, gin.H{"error": "from_tahun_ajaran dan to_tahun_ajaran tidak boleh sama"})
		return
	}

	// Ambil user_id (jaga-jaga beberapa middleware pakai key berbeda)
	var userID *uint
	if v, ok := c.Get("user_id"); ok {
		if u, ok2 := v.(uint); ok2 {
			userID = &u
		}
	}
	if userID == nil {
		if v, ok := c.Get("userID"); ok {
			if u, ok2 := v.(uint); ok2 {
				userID = &u
			}
		}
	}

	// IMPORTANT:
	// Sesuai requirement: kalau kelas 9 belum diarsipkan -> harus error (tidak auto-arsip).
	if err := services.RolloverTahunAjaran(from, to, userID); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":           "Berhasil rollover tahun ajaran",
		"from_tahun_ajaran": from,
		"to_tahun_ajaran":   to,
	})
}
