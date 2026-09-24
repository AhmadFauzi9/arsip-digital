// backend/helper/ensureMaster.go
package helper

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"log"
	"regexp"
	"strconv"
	"strings"
)

// parseTingkat extracts the grade level (7, 8, 9, 10, 11, 12) from class name.
func parseTingkat(nama string) int {
	s := strings.ToUpper(strings.TrimSpace(nama))
	if strings.HasPrefix(s, "XII") {
		return 12
	}
	if strings.HasPrefix(s, "XI") {
		return 11
	}
	if strings.HasPrefix(s, "X") {
		return 10
	}
	if strings.HasPrefix(s, "IX") {
		return 9
	}
	if strings.HasPrefix(s, "VIII") {
		return 8
	}
	if strings.HasPrefix(s, "VII") {
		return 7
	}

	re := regexp.MustCompile(`^(\d+)`)
	matches := re.FindStringSubmatch(s)
	if len(matches) > 1 {
		if val, err := strconv.Atoi(matches[1]); err == nil {
			return val
		}
	}
	return 7 // default fallback untuk tingkat SMP/MTs
}

// EnsureMasterTahun checks if the academic year exists by kode, and creates it if not.
func EnsureMasterTahun(kode string) *models.MasterTahunAjaran {
	k := strings.TrimSpace(kode)
	if k == "" {
		return nil
	}
	k = strings.ToUpper(k)

	var tahun models.MasterTahunAjaran
	err := config.DB.Where("UPPER(TRIM(kode)) = ?", k).First(&tahun).Error
	if err == nil {
		return &tahun
	}

	newTahun := models.MasterTahunAjaran{
		Kode:     k,
		IsActive: false,
	}
	if err := config.DB.Create(&newTahun).Error; err != nil {
		log.Printf("[AUTO-SEED-TAHUN-ERROR] gagal membuat tahun ajaran '%s': %v", k, err)
		return nil
	}
	log.Printf("[AUTO-SEED-TAHUN] Berhasil mendaftarkan tahun ajaran baru: %s (ID: %d)", k, newTahun.ID)
	return &newTahun
}

// EnsureMasterKelas ensures a class exists for the given name and academic year, creating it if needed.
func EnsureMasterKelas(namaKelas string, tahunKode string) *models.MasterKelas {
	nk := strings.TrimSpace(namaKelas)
	if nk == "" {
		return nil
	}
	nk = strings.ToUpper(nk)
	tingkat := parseTingkat(nk)

	var tahunID *uint
	if tahun := EnsureMasterTahun(tahunKode); tahun != nil {
		tahunID = &tahun.ID
	}

	var mk models.MasterKelas
	query := config.DB.Where("UPPER(TRIM(nama_kelas)) = ?", nk)
	if tahunID != nil {
		query = query.Where("tahun_ajaran_id = ?", *tahunID)
	} else {
		query = query.Where("tahun_ajaran_id IS NULL")
	}

	if err := query.First(&mk).Error; err == nil {
		return &mk
	}

	newKelas := models.MasterKelas{
		Tingkat:       tingkat,
		NamaKelas:     nk,
		TahunAjaranID: tahunID,
	}
	if err := config.DB.Create(&newKelas).Error; err != nil {
		log.Printf("[AUTO-SEED-KELAS-ERROR] gagal membuat kelas '%s': %v", nk, err)
		// Fallback query tanpa filter tahun jika terjadi benturan index
		if errFallback := config.DB.Where("UPPER(TRIM(nama_kelas)) = ?", nk).First(&mk).Error; errFallback == nil {
			return &mk
		}
		return nil
	}
	log.Printf("[AUTO-SEED-KELAS] Berhasil mendaftarkan kelas baru: %s (Tingkat: %d, ID: %d)", nk, tingkat, newKelas.ID)
	return &newKelas
}
