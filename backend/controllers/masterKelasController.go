// backend/controllers/masterKelasController.go
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetAllMasterKelas mengembalikan semua data master kelas (dropdown list).
// Diurutkan berdasarkan tahun DESC, nama_kelas ASC.
func GetAllMasterKelas(c *gin.Context) {
	var kelas []models.MasterKelas

	if err := config.DB.Preload("TahunAjaran").Preload("WaliKelas").Order("tahun_ajaran_id desc, nama_kelas asc").Find(&kelas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data kelas"})
		return
	}
	c.JSON(http.StatusOK, kelas)
}

// UpdateWaliKelasInput payload untuk mengubah wali kelas.
type UpdateWaliKelasInput struct {
	WaliKelasID *uint `json:"wali_kelas_id"`
}

// UpdateWaliKelas hanya memperbarui penugasan wali kelas pada entitas kelas yang telah ada.
func UpdateWaliKelas(c *gin.Context) {
	id := c.Param("id")

	var kelas models.MasterKelas
	if err := config.DB.First(&kelas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Kelas tidak ditemukan"})
		return
	}

	var input UpdateWaliKelasInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Payload tidak valid"})
		return
	}

	kelas.WaliKelasID = input.WaliKelasID
	if err := config.DB.Save(&kelas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui wali kelas: " + err.Error()})
		return
	}

	config.DB.Preload("TahunAjaran").Preload("WaliKelas").First(&kelas, id)
	c.JSON(http.StatusOK, gin.H{
		"message": "Wali kelas berhasil diperbarui",
		"data":    kelas,
	})
}
