// backend/controllers/dashboardController.go
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

type DashboardStatsResponse struct {
	TotalSiswa           int64               `json:"total_siswa"`
	TotalGuru            int64               `json:"total_guru"`
	TotalKelas           int64               `json:"total_kelas"`
	TotalTahunAjaran     int64               `json:"total_tahun_ajaran"`
	TahunAjaranAktif     string              `json:"tahun_ajaran_aktif"`
	ArsipIjazah          ArsipFileStats      `json:"arsip_ijazah"`
	ArsipSKL             ArsipFileStats      `json:"arsip_skl"`
	BerkasSiswa          BerkasSiswaStats    `json:"berkas_siswa"`
	KelasTanpaWali       int64               `json:"kelas_tanpa_wali"`
	TrendUpload7Hari     []DailyUploadTrend  `json:"trend_upload_7hari"`
	DistribusiPerTingkat []TingkatDistribusi `json:"distribusi_per_tingkat"`
}

type ArsipFileStats struct {
	Total       int64 `json:"total"`
	SudahUpload int64 `json:"sudah_upload"`
	Belum       int64 `json:"belum"`
}

type BerkasSiswaStats struct {
	Total   int64 `json:"total"`
	Lengkap int64 `json:"lengkap"`
	Kurang  int64 `json:"kurang"`
}

type DailyUploadTrend struct {
	Date   string `json:"date"`
	Ijazah int64  `json:"ijazah"`
	SKL    int64  `json:"skl"`
	Berkas int64  `json:"berkas"`
}

type TingkatDistribusi struct {
	Tingkat int   `json:"tingkat"`
	Jumlah  int64 `json:"jumlah"`
}

// DashboardStats mengembalikan seluruh statistik ringkas dashboard secara efisien tanpa N+1.
func DashboardStats(c *gin.Context) {
	var totalSiswa int64
	config.DB.Model(&models.BerkasSiswa{}).Where("deleted_at IS NULL").Count(&totalSiswa)
	if totalSiswa == 0 {
		config.DB.Model(&models.Siswa{}).Count(&totalSiswa)
	}

	var totalGuru int64
	config.DB.Model(&models.Guru{}).Count(&totalGuru)

	var totalKelas int64
	config.DB.Model(&models.MasterKelas{}).Count(&totalKelas)

	var totalTahunAjaran int64
	config.DB.Model(&models.MasterTahunAjaran{}).Count(&totalTahunAjaran)

	var activeTahun models.MasterTahunAjaran
	_ = config.DB.Where("is_active = ?", true).First(&activeTahun)
	tahunAktif := "-"
	if activeTahun.Kode != "" {
		tahunAktif = activeTahun.Kode
	}

	// Statistik Ijazah
	var ijazahStats struct {
		Total       int64
		SudahUpload int64
	}
	config.DB.Model(&models.ArsipIjazah{}).
		Select("COUNT(*) as total, SUM(CASE WHEN (nama_file IS NOT NULL AND nama_file != '') OR (link_drive IS NOT NULL AND link_drive != '') THEN 1 ELSE 0 END) as sudah_upload").
		Where("deleted_at IS NULL").
		Scan(&ijazahStats)
	belumIjazah := ijazahStats.Total - ijazahStats.SudahUpload
	if belumIjazah < 0 {
		belumIjazah = 0
	}

	// Statistik SKL
	var sklStats struct {
		Total       int64
		SudahUpload int64
	}
	config.DB.Model(&models.SKL{}).
		Select("COUNT(*) as total, SUM(CASE WHEN (nama_file IS NOT NULL AND nama_file != '') OR (link_drive IS NOT NULL AND link_drive != '') THEN 1 ELSE 0 END) as sudah_upload").
		Where("deleted_at IS NULL").
		Scan(&sklStats)
	belumSKL := sklStats.Total - sklStats.SudahUpload
	if belumSKL < 0 {
		belumSKL = 0
	}

	// Statistik Berkas Siswa
	var berkasStats struct {
		Total   int64
		Lengkap int64
	}
	config.DB.Model(&models.BerkasSiswa{}).
		Select("COUNT(*) as total, SUM(CASE WHEN ((has_ijazah_depan = 1 AND has_ijazah_belakang = 1) OR has_ijazah = 1) AND has_kk = 1 THEN 1 ELSE 0 END) as lengkap").
		Where("deleted_at IS NULL").
		Scan(&berkasStats)
	kurangBerkas := berkasStats.Total - berkasStats.Lengkap
	if kurangBerkas < 0 {
		kurangBerkas = 0
	}

	// Kelas tanpa Wali
	var kelasTanpaWali int64
	config.DB.Model(&models.MasterKelas{}).Where("wali_kelas_id IS NULL OR wali_kelas_id = 0").Count(&kelasTanpaWali)

	// Trend Upload 7 Hari Terakhir
	type DateCount struct {
		Date  string
		Total int64
	}
	now := time.Now()
	sevenDaysAgo := now.AddDate(0, 0, -6).Format("2006-01-02 00:00:00")

	var ijazahTrend []DateCount
	config.DB.Model(&models.ArsipIjazah{}).
		Select("DATE(created_at) as date, COUNT(*) as total").
		Where("created_at >= ? AND deleted_at IS NULL", sevenDaysAgo).
		Group("DATE(created_at)").
		Scan(&ijazahTrend)

	var sklTrend []DateCount
	config.DB.Model(&models.SKL{}).
		Select("DATE(created_at) as date, COUNT(*) as total").
		Where("created_at >= ? AND deleted_at IS NULL", sevenDaysAgo).
		Group("DATE(created_at)").
		Scan(&sklTrend)

	var berkasTrend []DateCount
	config.DB.Model(&models.BerkasSiswa{}).
		Select("DATE(created_at) as date, COUNT(*) as total").
		Where("created_at >= ? AND deleted_at IS NULL", sevenDaysAgo).
		Group("DATE(created_at)").
		Scan(&berkasTrend)

	ijazahMap := make(map[string]int64)
	for _, item := range ijazahTrend {
		ijazahMap[item.Date] = item.Total
	}
	sklMap := make(map[string]int64)
	for _, item := range sklTrend {
		sklMap[item.Date] = item.Total
	}
	berkasMap := make(map[string]int64)
	for _, item := range berkasTrend {
		berkasMap[item.Date] = item.Total
	}

	trendList := make([]DailyUploadTrend, 7)
	for i := 0; i < 7; i++ {
		d := now.AddDate(0, 0, -6+i).Format("2006-01-02")
		trendList[i] = DailyUploadTrend{
			Date:   d,
			Ijazah: ijazahMap[d],
			SKL:    sklMap[d],
			Berkas: berkasMap[d],
		}
	}

	// Distribusi per tingkat (7, 8, 9)
	var distStats struct {
		T7 int64
		T8 int64
		T9 int64
	}
	config.DB.Model(&models.BerkasSiswa{}).
		Select("SUM(CASE WHEN (k.tingkat = 7 OR berkas_siswas.kelas LIKE '7%') THEN 1 ELSE 0 END) as t7, SUM(CASE WHEN (k.tingkat = 8 OR berkas_siswas.kelas LIKE '8%') THEN 1 ELSE 0 END) as t8, SUM(CASE WHEN (k.tingkat = 9 OR berkas_siswas.kelas LIKE '9%') THEN 1 ELSE 0 END) as t9").
		Joins("LEFT JOIN master_kelas k ON berkas_siswas.kelas_id = k.id").
		Where("berkas_siswas.deleted_at IS NULL").
		Scan(&distStats)

	distribusi := []TingkatDistribusi{
		{Tingkat: 7, Jumlah: distStats.T7},
		{Tingkat: 8, Jumlah: distStats.T8},
		{Tingkat: 9, Jumlah: distStats.T9},
	}

	c.JSON(http.StatusOK, DashboardStatsResponse{
		TotalSiswa:           totalSiswa,
		TotalGuru:            totalGuru,
		TotalKelas:           totalKelas,
		TotalTahunAjaran:     totalTahunAjaran,
		TahunAjaranAktif:     tahunAktif,
		ArsipIjazah:          ArsipFileStats{Total: ijazahStats.Total, SudahUpload: ijazahStats.SudahUpload, Belum: belumIjazah},
		ArsipSKL:             ArsipFileStats{Total: sklStats.Total, SudahUpload: sklStats.SudahUpload, Belum: belumSKL},
		BerkasSiswa:          BerkasSiswaStats{Total: berkasStats.Total, Lengkap: berkasStats.Lengkap, Kurang: kurangBerkas},
		KelasTanpaWali:       kelasTanpaWali,
		TrendUpload7Hari:     trendList,
		DistribusiPerTingkat: distribusi,
	})
}
