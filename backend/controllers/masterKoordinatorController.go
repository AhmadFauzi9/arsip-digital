package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type MasterKoordinatorInput struct {
	Nama string `json:"nama" binding:"required"`
}

func GetMasterKoordinatorList(c *gin.Context) {
	q := strings.TrimSpace(c.Query("q"))

	db := config.DB.Model(&models.MasterKoordinator{})
	if q != "" {
		db = db.Where("nama LIKE ?", "%"+q+"%")
	}

	var list []models.MasterKoordinator
	if err := db.Order("nama asc").Find(&list).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil master koordinator", "details": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": list})
}

func CreateMasterKoordinator(c *gin.Context) {
	var input MasterKoordinatorInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Body JSON tidak valid", "details": err.Error()})
		return
	}

	row := models.MasterKoordinator{
		Nama: input.Nama,
	}
	if err := config.DB.Create(&row).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat master koordinator", "details": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Berhasil dibuat", "data": row})
}

func UpdateMasterKoordinator(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}

	var input MasterKoordinatorInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Body JSON tidak valid", "details": err.Error()})
		return
	}

	var row models.MasterKoordinator
	if err := config.DB.First(&row, uint(id)).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data", "details": err.Error()})
		return
	}

	row.Nama = input.Nama

	if err := config.DB.Save(&row).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Update berhasil", "data": row})
}

func DeleteMasterKoordinator(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}

	var row models.MasterKoordinator
	if err := config.DB.First(&row, uint(id)).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data", "details": err.Error()})
		return
	}

	if err := config.DB.Delete(&row).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal hapus", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Hapus berhasil"})
}
