// backend/controllers/masterTahunController.go
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"fmt"
	"net/http"
	"regexp"

	"github.com/gin-gonic/gin"
)

func GetAllMasterTahun(c *gin.Context) {
	var tahun []models.MasterTahun
	if err := config.DB.Order("nama_tahun").Find(&tahun).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Tahun Kelulusan tidak ditemukan"})
		return
	}
	c.JSON(http.StatusOK, tahun)
}

var MasterTahunRegex = regexp.MustCompile(`^\d{4}-\d{4}$`) // Inisialisasi di sini
func CreateMasterTahun(c *gin.Context) {
	var input models.MasterTahun
	if err := c.ShouldBindBodyWithJSON(&input); err != nil || input.NamaTahun == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama tahun harus diisi"})
		return
	}

	if len(input.NamaTahun) > 9 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Panjang tahun maksimal 9 karakter. Contoh 2024-2025"})
		return
	}

	// --- Mulai Validasi Bertingkat Tahun Lulus ---
	// 1. Validasi Format Umum YYYY-YYYY dengan Regexp
	match := MasterTahunRegex.MatchString(input.NamaTahun) // Perubahan di sini
	if !match {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun tidak valid. Harap gunakan format YYYY-YYYY (misalnya, 2024-2025)."})
		return
	}

	// 2. Validasi Logika Tahun Kedua = Tahun Pertama + 1 dengan fmt.Sscanf
	var tahunAwal, tahunAkhir int
	// itemsRead akan menyimpan jumlah item yang berhasil dipindai
	// scanErr akan menyimpan error jika ada masalah saat pemindaian
	itemsRead, scanErr := fmt.Sscanf(input.NamaTahun, "%4d-%4d", &tahunAwal, &tahunAkhir)

	// Periksa jika ada error pemindaian, jumlah item yang dibaca tidak sesuai, atau logika tahun tidak terpenuhi
	if scanErr != nil || itemsRead != 2 || tahunAkhir != tahunAwal+1 {
		// Log error internal jika konversi atau pemindaian gagal secara tak terduga
		if scanErr != nil {
			fmt.Printf("ERROR: Gagal memindai tahun lulus '%s': %v\n", input.NamaTahun, scanErr)
		}
		if itemsRead != 2 {
			fmt.Printf("ERROR: Hanya %d dari 2 tahun yang berhasil dipindai dari '%s'.\n", itemsRead, input.NamaTahun)
		}

		c.JSON(http.StatusBadRequest, gin.H{"error": "Tahun kedua pada tahun lulus harus merupakan tahun pertama + 1 (misalnya, 2024-2025)."})
		return
	}
	// --- Akhir Validasi Bertingkat Tahun Lulus ---

	// Cek apakah nama tahun yang dimasukkan sudah ada di database
	var existing models.MasterTahun
	if err := config.DB.Where("nama_tahun = ?", input.NamaTahun).First(&existing).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Tahun kelulusan sudah digunakan"})
		return
	}

	// Simpan ke database
	if err := config.DB.Create(&input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menambahkan tahun"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Berhasil menambahkan tahun " + input.NamaTahun})
}

func UpdateMasterTahun(c *gin.Context) {
	var id = c.Param("id")

	var tahun models.MasterTahun
	if err := config.DB.First(&tahun, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tahun tidak ditemukan"})
		return
	}

	var input models.MasterTahun
	if err := c.ShouldBindBodyWithJSON(&input); err != nil || input.NamaTahun == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tahun tidak boleh kosong"})
		return
	}

	if len(input.NamaTahun) > 9 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Panjang tahun maksimal 9 karakter. Contoh 2024-2025"})
		return
	}

	// 1. Validasi Format Umum YYYY-YYYY dengan Regexp
	match := MasterTahunRegex.MatchString(input.NamaTahun) // Perubahan di sini
	if !match {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun tidak valid. Harap gunakan format YYYY-YYYY (misalnya, 2024-2025)."})
		return
	}

	// 2. Validasi Logika Tahun Kedua = Tahun Pertama + 1 dengan fmt.Sscanf
	var tahunAwal, tahunAkhir int
	// itemsRead akan menyimpan jumlah item yang berhasil dipindai
	// scanErr akan menyimpan error jika ada masalah saat pemindaian
	itemsRead, scanErr := fmt.Sscanf(input.NamaTahun, "%4d-%4d", &tahunAwal, &tahunAkhir)

	// Periksa jika ada error pemindaian, jumlah item yang dibaca tidak sesuai, atau logika tahun tidak terpenuhi
	if scanErr != nil || itemsRead != 2 || tahunAkhir != tahunAwal+1 {
		// Log error internal jika konversi atau pemindaian gagal secara tak terduga
		if scanErr != nil {
			fmt.Printf("ERROR: Gagal memindai tahun lulus '%s': %v\n", input.NamaTahun, scanErr)
		}
		if itemsRead != 2 {
			fmt.Printf("ERROR: Hanya %d dari 2 tahun yang berhasil dipindai dari '%s'.\n", itemsRead, input.NamaTahun)
		}

		c.JSON(http.StatusBadRequest, gin.H{"error": "Tahun kedua pada tahun lulus harus merupakan tahun pertama + 1 (misalnya, 2024-2025)."})
		return
	}
	// --- Akhir Validasi Bertingkat Tahun Lulus ---

	// Cek apakah nama yang dimasukkan sudah ada di kelas lain
	var existing models.MasterTahun
	if err := config.DB.Where("nama_tahun = ? AND id != ?", input.NamaTahun, tahun.Id).First(&existing).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Nama tahun '" + input.NamaTahun + "' sudah digunakan oleh entri lain."})
		return
	}

	tahun.NamaTahun = input.NamaTahun
	if err := config.DB.Save(&tahun).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui tahun."})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Berhasil memperbarui tahun menjadi " + input.NamaTahun})
}

func DeleteMasterTahun(c *gin.Context) {
	var id = c.Param("id")

	if err := config.DB.Delete(&models.MasterTahun{}, id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus tahun"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Tahun " + id + " berhasil di hapus"})
}
