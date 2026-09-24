// backend/controllers/masterTahunController.go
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

// MasterTahunItem representasi tahun ajaran dengan jumlah kelas & siswa
type MasterTahunItem struct {
	models.MasterTahunAjaran
	JumlahKelas int64 `json:"jumlah_kelas"`
	JumlahSiswa int64 `json:"jumlah_siswa"`
}

// GetAllMasterTahun mengembalikan semua data master tahun ajaran beserta statistik jumlah kelas dan siswa.
func GetAllMasterTahun(c *gin.Context) {
	var list []models.MasterTahunAjaran
	if err := config.DB.Order("kode desc").Find(&list).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data tahun ajaran"})
		return
	}

	// 1. Hitung jumlah kelas per tahun_ajaran_id
	type TahunKelasCount struct {
		TahunAjaranID uint
		Total         int64
	}
	var tkCounts []TahunKelasCount
	config.DB.Model(&models.MasterKelas{}).
		Select("tahun_ajaran_id, count(*) as total").
		Where("tahun_ajaran_id IS NOT NULL").
		Group("tahun_ajaran_id").
		Scan(&tkCounts)

	kelasCountMap := make(map[uint]int64)
	for _, tc := range tkCounts {
		kelasCountMap[tc.TahunAjaranID] = tc.Total
	}

	// 2. Hitung jumlah siswa per tahun ajaran
	type TahunSiswaCount struct {
		TahunAjaran string
		Total       int64
	}
	var tsCounts []TahunSiswaCount
	config.DB.Model(&models.BerkasSiswa{}).
		Select("UPPER(TRIM(tahun_ajaran)) as tahun_ajaran, count(*) as total").
		Where("deleted_at IS NULL").
		Group("UPPER(TRIM(tahun_ajaran))").
		Scan(&tsCounts)

	siswaCountMap := make(map[string]int64)
	for _, sc := range tsCounts {
		siswaCountMap[sc.TahunAjaran] = sc.Total
	}

	result := make([]MasterTahunItem, len(list))
	for i, t := range list {
		cleanKode := strings.ToUpper(strings.TrimSpace(t.Kode))
		result[i] = MasterTahunItem{
			MasterTahunAjaran: t,
			JumlahKelas:       kelasCountMap[t.ID],
			JumlahSiswa:       siswaCountMap[cleanKode],
		}
	}

	c.JSON(http.StatusOK, result)
}

// SetActiveTahun mengeset hanya 1 tahun ajaran yang aktif
func SetActiveTahun(c *gin.Context) {
	id := c.Param("id")

	var target models.MasterTahunAjaran
	if err := config.DB.First(&target, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tahun ajaran tidak ditemukan"})
		return
	}

	tx := config.DB.Begin()
	if err := tx.Model(&models.MasterTahunAjaran{}).Where("1 = 1").Update("is_active", false).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal me-reset status aktif"})
		return
	}

	if err := tx.Model(&target).Update("is_active", true).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengaktifkan tahun ajaran terpilih"})
		return
	}

	tx.Commit()

	helper.LogAudit(c, "UPDATE", "MASTER_TAHUN", id, fmt.Sprintf("Set tahun aktif: %s", target.Kode), target.Kode)

	c.JSON(http.StatusOK, gin.H{
		"message": "Tahun ajaran aktif berhasil diperbarui",
		"data":    target,
	})
}

// UpdateMasterTahun memperbarui kode tahun ajaran
func UpdateMasterTahun(c *gin.Context) {
	id := c.Param("id")

	var input struct {
		Kode string `json:"kode" binding:"required"`
	}
	if err := c.ShouldBindJSON(&input); err != nil || strings.TrimSpace(input.Kode) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kode tahun ajaran wajib diisi"})
		return
	}

	var tahun models.MasterTahunAjaran
	if err := config.DB.First(&tahun, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tahun ajaran tidak ditemukan"})
		return
	}

	tahun.Kode = strings.TrimSpace(input.Kode)
	if err := config.DB.Save(&tahun).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengupdate kode tahun: " + err.Error()})
		return
	}

	helper.LogAudit(c, "UPDATE", "MASTER_TAHUN", id, fmt.Sprintf("Ubah kode tahun ajaran menjadi: %s", tahun.Kode), tahun.Kode)

	c.JSON(http.StatusOK, gin.H{
		"message": "Kode tahun ajaran berhasil diubah",
		"data":    tahun,
	})
}

// GetMasterStatistik mengembalikan ringkasan data statistik untuk Dashboard / Settings Tab 3
func GetMasterStatistik(c *gin.Context) {
	var totalTahun int64
	var totalKelas int64
	var kelasTanpaWali int64
	var activeTahun models.MasterTahunAjaran

	config.DB.Model(&models.MasterTahunAjaran{}).Count(&totalTahun)
	config.DB.Model(&models.MasterKelas{}).Count(&totalKelas)
	config.DB.Model(&models.MasterKelas{}).Where("wali_kelas_id IS NULL OR wali_kelas_id = 0").Count(&kelasTanpaWali)
	_ = config.DB.Where("is_active = ?", true).First(&activeTahun)

	activeStr := "-"
	if activeTahun.Kode != "" {
		activeStr = activeTahun.Kode
	}

	c.JSON(http.StatusOK, gin.H{
		"total_tahun":      totalTahun,
		"total_kelas":      totalKelas,
		"kelas_tanpa_wali": kelasTanpaWali,
		"active_tahun":     activeStr,
	})
}

// ExportMasterTahunExcel menghasilkan file spreadsheet .xlsx daftar master tahun ajaran
func ExportMasterTahunExcel(c *gin.Context) {
	var list []models.MasterTahunAjaran
	if err := config.DB.Order("kode desc").Find(&list).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data tahun ajaran"})
		return
	}

	type TahunKelasCount struct {
		TahunAjaranID uint
		Total         int64
	}
	var tkCounts []TahunKelasCount
	config.DB.Model(&models.MasterKelas{}).
		Select("tahun_ajaran_id, count(*) as total").
		Where("tahun_ajaran_id IS NOT NULL").
		Group("tahun_ajaran_id").
		Scan(&tkCounts)

	kelasCountMap := make(map[uint]int64)
	for _, tc := range tkCounts {
		kelasCountMap[tc.TahunAjaranID] = tc.Total
	}

	type TahunSiswaCount struct {
		TahunAjaran string
		Total       int64
	}
	var tsCounts []TahunSiswaCount
	config.DB.Model(&models.BerkasSiswa{}).
		Select("UPPER(TRIM(tahun_ajaran)) as tahun_ajaran, count(*) as total").
		Where("deleted_at IS NULL").
		Group("UPPER(TRIM(tahun_ajaran))").
		Scan(&tsCounts)

	siswaCountMap := make(map[string]int64)
	for _, sc := range tsCounts {
		siswaCountMap[sc.TahunAjaran] = sc.Total
	}

	f := excelize.NewFile()
	defer f.Close()

	sheetName := "Master Tahun Ajaran"
	f.SetSheetName("Sheet1", sheetName)

	headers := []string{"No", "Kode Tahun Ajaran", "Status Aktif", "Jumlah Kelas", "Jumlah Siswa"}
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

	for i, t := range list {
		row := i + 2
		cleanKode := strings.ToUpper(strings.TrimSpace(t.Kode))
		statusAktif := "Non-Aktif"
		if t.IsActive {
			statusAktif = "Aktif"
		}

		f.SetCellValue(sheetName, fmt.Sprintf("A%d", row), i+1)
		f.SetCellValue(sheetName, fmt.Sprintf("B%d", row), t.Kode)
		f.SetCellValue(sheetName, fmt.Sprintf("C%d", row), statusAktif)
		f.SetCellValue(sheetName, fmt.Sprintf("D%d", row), kelasCountMap[t.ID])
		f.SetCellValue(sheetName, fmt.Sprintf("E%d", row), siswaCountMap[cleanKode])
	}

	f.SetColWidth(sheetName, "A", "A", 8)
	f.SetColWidth(sheetName, "B", "C", 22)
	f.SetColWidth(sheetName, "D", "E", 18)

	c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	c.Header("Content-Disposition", "attachment; filename=master_tahun_ajaran.xlsx")
	c.Header("File-Name", "master_tahun_ajaran.xlsx")
	c.Header("Access-Control-Expose-Headers", "Content-Disposition, File-Name")

	if err := f.Write(c.Writer); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghasilkan file excel"})
		return
	}

	helper.LogAudit(c, "EXPORT", "MASTER_TAHUN", "ALL", fmt.Sprintf("Ekspor spreadsheet master tahun (%d tahun)", len(list)), "master_tahun_ajaran.xlsx")
}

