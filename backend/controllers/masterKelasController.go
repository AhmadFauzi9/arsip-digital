// backend/controllers/masterKelasController.go
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// MasterKelasItem representasi kelas dengan jumlah siswa
type MasterKelasItem struct {
	models.MasterKelas
	JumlahSiswa int64 `json:"jumlah_siswa"`
}

// GetAllMasterKelas mengembalikan data master kelas dengan filter opsi tahun_id & tingkat.
func GetAllMasterKelas(c *gin.Context) {
	query := config.DB.Model(&models.MasterKelas{}).
		Preload("TahunAjaran").
		Preload("WaliKelas")

	if tahunID := strings.TrimSpace(c.Query("tahun_id")); tahunID != "" {
		query = query.Where("tahun_ajaran_id = ?", tahunID)
	}
	if tingkat := strings.TrimSpace(c.Query("tingkat")); tingkat != "" {
		query = query.Where("tingkat = ?", tingkat)
	}

	var kelas []models.MasterKelas
	if err := query.Order("tahun_ajaran_id desc, tingkat asc, nama_kelas asc").Find(&kelas).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data kelas"})
		return
	}

	// Agregasi jumlah siswa secara efisien (1 query per group)
	type KelasCount struct {
		KelasID uint
		Total   int64
	}
	var idCounts []KelasCount
	config.DB.Model(&models.BerkasSiswa{}).
		Select("kelas_id, count(*) as total").
		Where("kelas_id IS NOT NULL AND deleted_at IS NULL").
		Group("kelas_id").
		Scan(&idCounts)

	idCountMap := make(map[uint]int64)
	for _, c := range idCounts {
		idCountMap[c.KelasID] = c.Total
	}

	type KelasNameCount struct {
		Kelas string
		Total int64
	}
	var nameCounts []KelasNameCount
	config.DB.Model(&models.BerkasSiswa{}).
		Select("UPPER(TRIM(kelas)) as kelas, count(*) as total").
		Where("kelas_id IS NULL AND deleted_at IS NULL").
		Group("UPPER(TRIM(kelas))").
		Scan(&nameCounts)

	nameCountMap := make(map[string]int64)
	for _, nc := range nameCounts {
		nameCountMap[nc.Kelas] = nc.Total
	}

	result := make([]MasterKelasItem, len(kelas))
	for i, k := range kelas {
		total := idCountMap[k.ID]
		cleanName := strings.ToUpper(strings.TrimSpace(k.NamaKelas))
		if fallback, ok := nameCountMap[cleanName]; ok {
			total += fallback
		}
		result[i] = MasterKelasItem{
			MasterKelas: k,
			JumlahSiswa: total,
		}
	}

	c.JSON(http.StatusOK, result)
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
