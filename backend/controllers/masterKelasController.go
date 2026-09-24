// backend/controllers/masterKelasController.go
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/xuri/excelize/v2"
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

	waliName := "-"
	if kelas.WaliKelas != nil && kelas.WaliKelas.NamaLengkap != "" {
		waliName = kelas.WaliKelas.NamaLengkap
	}
	helper.LogAudit(c, "UPDATE", "MASTER_KELAS", id, fmt.Sprintf("Penugasan wali kelas untuk %s: %s", kelas.NamaKelas, waliName), kelas.NamaKelas)

	c.JSON(http.StatusOK, gin.H{
		"message": "Wali kelas berhasil diperbarui",
		"data":    kelas,
	})
}

// ExportMasterKelasExcel menghasilkan file spreadsheet .xlsx daftar master kelas
func ExportMasterKelasExcel(c *gin.Context) {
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

	helper.LogAudit(c, "EXPORT", "MASTER_KELAS", "ALL", fmt.Sprintf("Ekspor spreadsheet master kelas (%d kelas)", len(kelas)), "master_kelas.xlsx")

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
	for _, cnt := range idCounts {
		idCountMap[cnt.KelasID] = cnt.Total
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

	f := excelize.NewFile()
	defer f.Close()

	sheetName := "Master Kelas"
	f.SetSheetName("Sheet1", sheetName)

	headers := []string{"No", "Nama Kelas", "Tingkat", "Tahun Ajaran", "Wali Kelas", "Jumlah Siswa", "Status Wali"}
	for colIdx, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(colIdx+1, 1)
		f.SetCellValue(sheetName, cell, h)
	}

	headerStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"0D6EFD"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
	})
	f.SetRowStyle(sheetName, 1, 1, headerStyle)

	for i, k := range kelas {
		row := i + 2
		total := idCountMap[k.ID]
		cleanName := strings.ToUpper(strings.TrimSpace(k.NamaKelas))
		if fallback, ok := nameCountMap[cleanName]; ok {
			total += fallback
		}

		tahunStr := "-"
		if k.TahunAjaran != nil && k.TahunAjaran.Kode != "" {
			tahunStr = k.TahunAjaran.Kode
		}

		waliStr := "-"
		statusWali := "Belum Ditugaskan"
		if k.WaliKelas != nil && k.WaliKelas.NamaLengkap != "" {
			waliStr = k.WaliKelas.NamaLengkap
			statusWali = "Sudah Ditugaskan"
		}

		f.SetCellValue(sheetName, fmt.Sprintf("A%d", row), i+1)
		f.SetCellValue(sheetName, fmt.Sprintf("B%d", row), k.NamaKelas)
		f.SetCellValue(sheetName, fmt.Sprintf("C%d", row), fmt.Sprintf("Kelas %d", k.Tingkat))
		f.SetCellValue(sheetName, fmt.Sprintf("D%d", row), tahunStr)
		f.SetCellValue(sheetName, fmt.Sprintf("E%d", row), waliStr)
		f.SetCellValue(sheetName, fmt.Sprintf("F%d", row), total)
		f.SetCellValue(sheetName, fmt.Sprintf("G%d", row), statusWali)
	}

	f.SetColWidth(sheetName, "A", "A", 8)
	f.SetColWidth(sheetName, "B", "C", 16)
	f.SetColWidth(sheetName, "D", "E", 25)
	f.SetColWidth(sheetName, "F", "G", 18)

	c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	c.Header("Content-Disposition", "attachment; filename=master_kelas.xlsx")
	c.Header("File-Name", "master_kelas.xlsx")
	c.Header("Access-Control-Expose-Headers", "Content-Disposition, File-Name")

	if err := f.Write(c.Writer); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghasilkan file excel"})
	}
}

