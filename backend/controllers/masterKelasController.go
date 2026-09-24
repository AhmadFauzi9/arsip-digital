// backend/controllers/masterKelasController.go
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

func GetAllMasterKelas(c *gin.Context) {
	var kelas []models.MasterKelas

	if err := config.DB.Order("nama_kelas").Find(&kelas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data kelas"})
		return
	}
	c.JSON(http.StatusOK, kelas)
}

func CreateMasterKelas(c *gin.Context) {
	var input models.MasterKelas

	if err := c.ShouldBindBodyWithJSON(&input); err != nil || input.NamaKelas == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama kelas harus diisi"})
		return
	}

	if len(input.NamaKelas) > 50 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Panjang nama kelas maksimal 50 karakter"})
		return
	}

	var existing models.MasterKelas
	if err := config.DB.Where("LOWER(nama_kelas) = LOWER(?)", input.NamaKelas).First(&existing).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Nama kelas sudah digunakan"})
		return
	}

	if err := config.DB.Create(&input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menambahkan kelas"})
		return
	}
	c.JSON(http.StatusCreated, input)
}

func UpdateMasterKelas(c *gin.Context) {
	id := c.Param("id")

	var kelas models.MasterKelas
	if err := config.DB.First(&kelas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Kelas tidak ditemukan"})
		return
	}

	var input models.MasterKelas
	if err := c.ShouldBindJSON(&input); err != nil || input.NamaKelas == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama kelas harus diisi"})
		return
	}

	if len(input.NamaKelas) > 50 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Panjang nama kelas maksimal 50 karakter"})
		return
	}

	var existing models.MasterKelas
	if err := config.DB.Where("LOWER(nama_kelas) = LOWER(?) AND id != ?", input.NamaKelas, input.Id).First(&existing).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Nama kelas sudah digunakan"})
		return
	}

	kelas.NamaKelas = input.NamaKelas
	if err := config.DB.Save(&kelas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengubah nama kelas"})
		return
	}
	c.JSON(http.StatusOK, kelas)
}

func DeleteMasterKelas(c *gin.Context) {
	id := c.Param("id")
	if err := config.DB.Unscoped().Delete(&models.MasterKelas{}, id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus kelas"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Kelas berhasil dihapus"})
}
