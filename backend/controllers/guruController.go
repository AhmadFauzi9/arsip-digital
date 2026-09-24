package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type UpdateGuruInput struct {
	NamaLengkap  *string `json:"nama_lengkap"`
	TempatLahir  *string `json:"tempat_lahir"`
	TanggalLahir *string `json:"tanggal_lahir"`
	JenisKelamin *string `json:"jenis_kelamin"`
	NipNiy       *string `json:"nip_niy"`
	NoHp         *string `json:"no_hp"`

	// nil  => tidak mengubah jabatan
	// []   => mengosongkan jabatan
	JabatanIDs *[]uint `json:"jabatan_ids"`
}

func GetGuruList(c *gin.Context) {
	page, limit := helper.GetPaginationParams(c)
	// TD-021: Validasi batas maksimal pagination untuk mencegah OOM
	if limit > 100 {
		limit = 100
	}
	if page < 1 {
		page = 1
	}

	query := config.DB.Model(&models.Guru{}).
		Preload("Jabatans").
		Preload("WaliKelas")

	var totalRows int64
	if limit > 0 {
		if err := query.Count(&totalRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung total data guru", "details": err.Error()})
			return
		}
	}

	var gurus []models.Guru
	if err := query.Scopes(helper.PaginateScope(page, limit)).Find(&gurus).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data guru", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, helper.BuildPaginatedResponse(gurus, totalRows, page, limit))
}

func GetGuruByID(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}

	var guru models.Guru
	if err := config.DB.
		Preload("Jabatans").
		Preload("WaliKelas").
		First(&guru, uint(id)).Error; err != nil {

		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Guru tidak ditemukan"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil detail guru", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": guru})
}

func UpdateGuru(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}

	var input UpdateGuruInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Body JSON tidak valid", "details": err.Error()})
		return
	}

	tx := config.DB.Begin()
	if tx.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memulai transaksi", "details": tx.Error.Error()})
		return
	}
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	var guru models.Guru
	if err := tx.Preload("Jabatans").First(&guru, uint(id)).Error; err != nil {
		tx.Rollback()
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Guru tidak ditemukan"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data guru", "details": err.Error()})
		return
	}

	updates := map[string]interface{}{}
	if input.NamaLengkap != nil {
		updates["nama_lengkap"] = *input.NamaLengkap
	}
	if input.TempatLahir != nil {
		updates["tempat_lahir"] = *input.TempatLahir
	}
	if input.TanggalLahir != nil {
		updates["tanggal_lahir"] = *input.TanggalLahir
	}
	if input.JenisKelamin != nil {
		updates["jenis_kelamin"] = *input.JenisKelamin
	}
	if input.NipNiy != nil {
		updates["nip_niy"] = *input.NipNiy
	}
	if input.NoHp != nil {
		updates["no_hp"] = *input.NoHp
	}

	if len(updates) > 0 {
		if err := tx.Model(&guru).Updates(updates).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update data guru", "details": err.Error()})
			return
		}
	}

	// Update jabatan bila dikirim
	if input.JabatanIDs != nil {
		var jabatans []models.MasterJabatan
		if len(*input.JabatanIDs) > 0 {
			if err := tx.Where("id IN ?", *input.JabatanIDs).Find(&jabatans).Error; err != nil {
				tx.Rollback()
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil master jabatan", "details": err.Error()})
				return
			}
		}

		if err := tx.Model(&guru).Association("Jabatans").Replace(&jabatans); err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update jabatan guru", "details": err.Error()})
			return
		}
	}

	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal commit transaksi", "details": err.Error()})
		return
	}

	// Return updated data
	var out models.Guru
	if err := config.DB.Preload("Jabatans").Preload("WaliKelas").First(&out, uint(id)).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{"message": "Update berhasil"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Update berhasil", "data": out})
}
