// backend/controllers/berkas_siswa/updateBerkasSiswaController.go
package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// Digunakan untuk Update
type EditBerkasSiswaInput struct {
	Induk        string `json:"induk"`
	NISN         string `json:"nisn"`
	NamaSiswa    string `json:"nama_siswa"`
	Kelas        string `json:"kelas"`
	TahunAjaran  string `json:"tahun_ajaran"`
	BerkasIjazah string `json:"berkas_ijazah"`
	BerkasKK     string `json:"berkas_kk"`
	Keterangan   string `json:"keterangan"`
	StorageType  string `json:"storage_type"`
}

// 🔄 UpdateBerkasSiswa: Mengupdate data metadata (tanpa file)
func UpdateBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	var input EditBerkasSiswaInput
	var existing models.BerkasSiswa

	// 1. Validasi Input JSON
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input data tidak valid: " + err.Error()})
		return
	}

	// 2. Ambil Data Lama
	if err := config.DB.First(&existing, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data berkas siswa tidak ditemukan."})
		return
	}

	// 3. Siapkan Data Update
	updates := make(map[string]any)

	// Cek dan tambahkan hanya field yang diisi
	if input.Induk != "" {
		updates["induk"] = helper.SanitizeUTF8(input.Induk)
	}
	if input.NISN != "" {
		updates["nisn"] = helper.SanitizeUTF8(input.NISN)
	}
	if input.NamaSiswa != "" {
		updates["nama_siswa"] = helper.SanitizeUTF8(strings.ToUpper(input.NamaSiswa))
	}
	if input.Kelas != "" {
		updates["kelas"] = helper.SanitizeUTF8(strings.ToUpper(input.Kelas))
	}
	if input.TahunAjaran != "" {
		updates["tahun_ajaran"] = helper.SanitizeUTF8(input.TahunAjaran)
	}
	if input.BerkasIjazah != "" {
		updates["berkas_ijazah"] = helper.SanitizeUTF8(strings.ToUpper(input.BerkasIjazah))
	}
	if input.BerkasKK != "" {
		updates["berkas_kk"] = helper.SanitizeUTF8(strings.ToUpper(input.BerkasKK))
	}
	if input.Keterangan != "" {
		updates["keterangan"] = helper.SanitizeUTF8(helper.CapitalizeWords(input.Keterangan))
	}
	if input.StorageType != "" {
		updates["storage_type"] = helper.SanitizeUTF8(strings.ToUpper(input.StorageType))
	}

	if len(updates) == 0 {
		c.JSON(http.StatusOK, gin.H{"message": "Tidak ada perubahan data metadata."})
		return
	}

	// 4. Update Data di DB
	if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan perubahan data: " + err.Error()})
		return
	}

	// Ambil data terbaru setelah update untuk response
	config.DB.First(&existing, id)

	c.JSON(http.StatusOK, gin.H{"message": "Data metadata berkas siswa berhasil diperbarui.", "data": existing})
}
