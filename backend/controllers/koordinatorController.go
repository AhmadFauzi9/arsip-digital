package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

var tahunAjaranRe = regexp.MustCompile(`^\d{4}-\d{4}$`)

type KoordinatorInput struct {
	MasterKoordinatorID uint   `json:"master_koordinator_id" binding:"required"`
	GuruID              uint   `json:"guru_id" binding:"required"`
	TahunAjaran         string `json:"tahun_ajaran" binding:"required"` // "2025-2026"
}

func validateTahunAjaran(s string) bool {
	s = strings.TrimSpace(s)
	if !tahunAjaranRe.MatchString(s) {
		return false
	}
	// Opsional: validasi tahun kedua = tahun pertama + 1 (biar tidak salah input)
	// Kalau Anda tidak mau strict, bisa dihapus.
	a, _ := strconv.Atoi(s[0:4])
	b, _ := strconv.Atoi(s[5:9])
	return b == a+1
}

func GetKoordinatorList(c *gin.Context) {
	year := strings.TrimSpace(c.Query("tahun_ajaran"))

	db := config.DB.
		Preload("MasterKoordinator").
		Preload("Guru").
		Preload("Guru.Jabatans").
		Model(&models.Koordinator{})

	if year != "" {
		db = db.Where("tahun_ajaran = ?", year)
	}

	var list []models.Koordinator
	if err := db.Order("tahun_ajaran desc, master_koordinator_id asc").Find(&list).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data koordinator", "details": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": list})
}

func CreateKoordinator(c *gin.Context) {
	var input KoordinatorInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Body JSON tidak valid", "details": err.Error()})
		return
	}

	if !validateTahunAjaran(input.TahunAjaran) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun_ajaran harus 'YYYY-YYYY' dan tahun kedua = tahun pertama + 1 (contoh: 2025-2026)"})
		return
	}

	// Validasi master koordinator
	var mk models.MasterKoordinator
	if err := config.DB.First(&mk, input.MasterKoordinatorID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Master koordinator tidak ditemukan"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal validasi master koordinator", "details": err.Error()})
		return
	}

	// Validasi guru
	var g models.Guru
	if err := config.DB.First(&g, input.GuruID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Guru tidak ditemukan"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal validasi guru", "details": err.Error()})
		return
	}

	row := models.Koordinator{
		MasterKoordinatorID: input.MasterKoordinatorID,
		GuruID:              input.GuruID,
		TahunAjaran:         strings.TrimSpace(input.TahunAjaran),
	}

	if err := config.DB.Create(&row).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat koordinator", "details": err.Error()})
		return
	}

	var out models.Koordinator
	_ = config.DB.Preload("MasterKoordinator").Preload("Guru").Preload("Guru.Jabatans").First(&out, row.ID).Error
	c.JSON(http.StatusOK, gin.H{"message": "Koordinator berhasil diset", "data": out})
}

func UpdateKoordinator(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}

	var input KoordinatorInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Body JSON tidak valid", "details": err.Error()})
		return
	}

	if !validateTahunAjaran(input.TahunAjaran) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun_ajaran harus 'YYYY-YYYY' dan tahun kedua = tahun pertama + 1 (contoh: 2025-2026)"})
		return
	}

	var row models.Koordinator
	if err := config.DB.First(&row, uint(id)).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data koordinator tidak ditemukan"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data", "details": err.Error()})
		return
	}

	row.MasterKoordinatorID = input.MasterKoordinatorID
	row.GuruID = input.GuruID
	row.TahunAjaran = strings.TrimSpace(input.TahunAjaran)

	if err := config.DB.Save(&row).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update koordinator", "details": err.Error()})
		return
	}

	var out models.Koordinator
	_ = config.DB.Preload("MasterKoordinator").Preload("Guru").Preload("Guru.Jabatans").First(&out, row.ID).Error
	c.JSON(http.StatusOK, gin.H{"message": "Update berhasil", "data": out})
}

func DeleteKoordinator(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}

	var row models.Koordinator
	if err := config.DB.First(&row, uint(id)).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data koordinator tidak ditemukan"})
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
