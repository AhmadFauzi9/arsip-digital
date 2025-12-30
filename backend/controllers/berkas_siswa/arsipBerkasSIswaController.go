// FILE: backend/controllers/berkas_siswa/arsipBerkasSiswaController.go
package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"arsip-digital/backend/services"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

type ArsipKelas9Request struct {
	TahunAjaran string `json:"tahun_ajaran" binding:"required"`
	// Optional: untuk arsip per kelas (mis: "9-A", "9A", "9 a").
	// Jika kosong, backend akan mengarsipkan semua kelas 9 pada tahun ajaran tsb.
	Kelas string `json:"kelas"`
}

func getUserIDFromContext(c *gin.Context) *uint {
	if v, ok := c.Get("user_id"); ok {
		switch t := v.(type) {
		case uint:
			return &t
		case int:
			u := uint(t)
			return &u
		case float64:
			u := uint(t)
			return &u
		}
	}
	if v, ok := c.Get("userID"); ok {
		switch t := v.(type) {
		case uint:
			return &t
		case int:
			u := uint(t)
			return &u
		case float64:
			u := uint(t)
			return &u
		}
	}
	return nil
}

// normalizeKelasParam: "9a", "9 a", "9-a", "9-A" -> "9A"
func normalizeKelasParam(kelas string) string {
	s := strings.ToUpper(strings.TrimSpace(kelas))
	s = strings.ReplaceAll(s, "-", "")
	s = strings.ReplaceAll(s, " ", "")
	if s == "" {
		return ""
	}
	return s
}

// ArsipkanBerkasSiswaKelas9:
// - jika req.Kelas diisi -> arsip per kelas aktif
// - jika kosong -> arsip semua kelas 9 (untuk kompatibilitas / rollover)
func ArsipkanBerkasSiswaKelas9(c *gin.Context) {
	var req ArsipKelas9Request
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	tahun := strings.TrimSpace(req.TahunAjaran)
	kelas := strings.TrimSpace(req.Kelas)

	userID := getUserIDFromContext(c)

	// Eksekusi business logic di service (ini yang benar)
	if kelas != "" {
		// kelas bisa "9", "9-A", "9A", dst. (service sudah handle "9" = semua 9*)
		if err := services.ArchiveKelas9ByKelasAndDeleteFromActive(tahun, kelas, userID); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
	} else {
		if err := services.ArchiveKelas9AndDeleteFromActive(tahun, userID); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
	}

	msg := "Berhasil arsipkan berkas siswa kelas 9"
	if kelas != "" {
		msg = "Berhasil arsipkan berkas siswa kelas " + kelas
	}

	c.JSON(http.StatusOK, gin.H{
		"message":      msg,
		"tahun_ajaran": tahun,
		"kelas":        kelas,
	})
}

// GetListBerkasSiswaArsip: read-only
func GetListBerkasSiswaArsip(c *gin.Context) {
	tahun := strings.TrimSpace(c.Query("tahun_ajaran"))
	kelas := strings.TrimSpace(c.Query("kelas"))
	prefix := strings.TrimSpace(c.Query("prefix_kelas"))

	q := config.DB.Model(&models.BerkasSiswaArsip{})

	if tahun != "" {
		q = q.Where("tahun_ajaran = ?", tahun)
	}

	// Karena field kelas di tabel arsip bisa "9-A", maka jangan pakai equality normalizeKelasParam().
	// Pakai match fleksibel seperti service: UPPER(REPLACE(REPLACE(kelas,'-',''),' ','')) ...
	if kelas != "" {
		nk := normalizeKelasParam(kelas)
		if nk == "9" {
			q = q.Where("kelas LIKE ?", "9%")
		} else {
			q = q.Where("UPPER(REPLACE(REPLACE(kelas,'-',''),' ','')) = ?", nk)
		}
	} else if prefix != "" {
		pk := normalizeKelasParam(prefix)
		if pk != "" {
			q = q.Where("UPPER(REPLACE(REPLACE(kelas,'-',''),' ','')) LIKE ?", pk+"%")
		}
	}

	var out []models.BerkasSiswaArsip
	if err := q.Order("kelas asc").Order("nama_siswa asc").Find(&out).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, out)
}

// ✅ Tambah fallback "ijazah"
func pickFileFromArsip(r *models.BerkasSiswaArsip, fileType string) (fileID string, fileName string, ok bool) {
	switch fileType {
	case "ijazah_depan":
		return r.DriveFileIDIjazahDepan, r.NamaFileIjazahDepan, r.HasIjazahDepan
	case "ijazah_belakang":
		return r.DriveFileIDIjazahBelakang, r.NamaFileIjazahBelakang, r.HasIjazahBelakang
	case "kk":
		return r.DriveFileIDKK, r.NamaFileKK, r.HasKK
	case "ijazah":
		if r.HasIjazahDepan && strings.TrimSpace(r.DriveFileIDIjazahDepan) != "" {
			return r.DriveFileIDIjazahDepan, r.NamaFileIjazahDepan, true
		}
		if r.HasIjazahBelakang && strings.TrimSpace(r.DriveFileIDIjazahBelakang) != "" {
			return r.DriveFileIDIjazahBelakang, r.NamaFileIjazahBelakang, true
		}
		return "", "", false
	default:
		return "", "", false
	}
}
