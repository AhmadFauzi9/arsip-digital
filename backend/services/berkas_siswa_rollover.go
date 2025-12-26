// FILE: backend/services/berkas_siswa_rollover.go
package services

import (
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"gorm.io/gorm"

	"arsip-digital/backend/models"
)

type ValidationError struct {
	Message           string   `json:"message"`
	IncompleteCount   int      `json:"incomplete_count"`
	IncompletePreview []string `json:"incomplete_preview"`
}

func (e *ValidationError) Error() string { return e.Message }

type ArchiveSummary struct {
	Archived int `json:"archived"`
	Deleted  int `json:"deleted"`
}

type PromoteSummary struct {
	Updated int `json:"updated"`
}

type RolloverSummary struct {
	FromTahunAjaran string         `json:"from_tahun_ajaran"`
	ToTahunAjaran   string         `json:"to_tahun_ajaran"`
	ArsipKelasAkhir ArchiveSummary `json:"arsip_kelas_akhir"`
	NaikKelas8      PromoteSummary `json:"naik_kelas_8"`
	NaikKelas7      PromoteSummary `json:"naik_kelas_7"`
}

func normalizeTahunAjaran(raw string) string {
	raw = strings.TrimSpace(raw)
	re := regexp.MustCompile(`\d{4}`)
	years := re.FindAllString(raw, -1)
	if len(years) >= 2 {
		return fmt.Sprintf("%s-%s", years[0], years[1])
	}
	return raw
}

func kelasPrefixes(tingkat string) []string {
	switch tingkat {
	case "kelas_7":
		return []string{"7", "VII"}
	case "kelas_8":
		return []string{"8", "VIII"}
	case "kelas_9":
		return []string{"9", "IX"}
	case "kelas_10":
		return []string{"10", "X"}
	case "kelas_11":
		return []string{"11", "XI"}
	case "kelas_12":
		return []string{"12", "XII"}
	default:
		return []string{}
	}
}

func isEmpty(s string) bool { return strings.TrimSpace(s) == "" }

func hasPrefixAny(kelas string, prefixes []string) bool {
	k := strings.TrimSpace(kelas)
	for _, p := range prefixes {
		if strings.HasPrefix(k, p) {
			return true
		}
	}
	return false
}

func nextKelasLabel(kelas, fromTingkat, toTingkat string) string {
	s := strings.TrimSpace(kelas)

	// Numeric case: "8A" / "8 A" / "08-A" (ambil prefix angka 1-2 digit)
	numRe := regexp.MustCompile(`^(\d{1,2})(\s*.*)$`)
	if m := numRe.FindStringSubmatch(s); len(m) == 3 {
		fromNum := strings.ReplaceAll(fromTingkat, "kelas_", "")
		toNum := strings.ReplaceAll(toTingkat, "kelas_", "")
		if m[1] == fromNum {
			return toNum + m[2]
		}
	}

	// Roman case: "VIII A"
	romanRe := regexp.MustCompile(`^(VII|VIII|IX|X|XI|XII)(\s*.*)$`)
	if m := romanRe.FindStringSubmatch(s); len(m) == 3 {
		romanMap := map[string]string{
			"VII":  "VIII",
			"VIII": "IX",
			"IX":   "X",
			"X":    "XI",
			"XI":   "XII",
		}
		if next, ok := romanMap[m[1]]; ok {
			return next + m[2]
		}
	}

	return kelas // fallback: biarkan apa adanya
}

// ArsipkanKelasAkhir memindahkan data kelas akhir (mis. kelas_9 / kelas_12) dari table aktif
// ke table berkas_siswa_arsip.
//
// Hard-delete dari table aktif dilakukan supaya table aktif tetap ringan.
// Kalau ingin soft-delete, ganti Unscoped().Delete -> Delete.
func ArsipkanKelasAkhir(db *gorm.DB, tingkatAkhir, tahunAjaran string, actorID *uint) (*ArchiveSummary, error) {
	if tingkatAkhir == "" || tahunAjaran == "" {
		return nil, errors.New("tingkatAkhir dan tahunAjaran wajib diisi")
	}
	year := normalizeTahunAjaran(tahunAjaran)

	prefixes := kelasPrefixes(tingkatAkhir)
	if len(prefixes) == 0 {
		return nil, fmt.Errorf("tingkat tidak didukung: %s", tingkatAkhir)
	}

	var siswa []models.BerkasSiswa
	if err := db.Where("tahun_ajaran = ?", year).Find(&siswa).Error; err != nil {
		return nil, err
	}

	// Filter sesuai kelas akhir prefix
	var target []models.BerkasSiswa
	for _, it := range siswa {
		if hasPrefixAny(it.Kelas, prefixes) {
			target = append(target, it)
		}
	}

	// Validasi INDUK & NISN wajib lengkap sebelum masuk arsip
	var incompletePreview []string
	incompleteCount := 0
	for _, it := range target {
		if isEmpty(it.Induk) || isEmpty(it.NISN) {
			incompleteCount++
			if len(incompletePreview) < 5 {
				incompletePreview = append(incompletePreview, fmt.Sprintf("%s (%s)", it.NamaSiswa, it.Kelas))
			}
		}
	}
	if incompleteCount > 0 {
		return nil, &ValidationError{
			Message:           fmt.Sprintf("Masih ada %d siswa INDUK/NISN kosong. Lengkapi dulu sebelum arsip.", incompleteCount),
			IncompleteCount:   incompleteCount,
			IncompletePreview: incompletePreview,
		}
	}

	now := time.Now()
	summary := &ArchiveSummary{}

	err := db.Transaction(func(tx *gorm.DB) error {
		// 1) insert ke table arsip
		arsips := make([]models.BerkasSiswaArsip, 0, len(target))
		for _, it := range target {
			a := models.BerkasSiswaArsip{
				BerkasSiswa: it,
				OriginalID:  it.ID,
				ArchivedAt:  now,
				ArchivedBy:  actorID,
			}
			// pastikan id baru di table arsip
			a.ID = 0
			arsips = append(arsips, a)
		}

		if len(arsips) > 0 {
			if err := tx.CreateInBatches(&arsips, 200).Error; err != nil {
				return err
			}
			summary.Archived = len(arsips)
		}

		// 2) hard-delete dari table aktif
		if len(target) > 0 {
			ids := make([]uint, 0, len(target))
			for _, it := range target {
				ids = append(ids, it.ID)
			}
			res := tx.Unscoped().Where("id IN ?", ids).Delete(&models.BerkasSiswa{})
			if res.Error != nil {
				return res.Error
			}
			summary.Deleted = int(res.RowsAffected)
		}

		return nil
	})

	return summary, err
}

// NaikkanKelas memindahkan kelas (tingkat) dan tahun ajaran pada data aktif.
// Contoh: kelas_8 2024-2025 -> kelas_9 2025-2026
func NaikkanKelas(db *gorm.DB, fromTingkat, toTingkat, fromTahunAjaran, toTahunAjaran string) (*PromoteSummary, error) {
	if fromTingkat == "" || toTingkat == "" || fromTahunAjaran == "" || toTahunAjaran == "" {
		return nil, errors.New("from/to tingkat & tahun ajaran wajib diisi")
	}

	fromYear := normalizeTahunAjaran(fromTahunAjaran)
	toYear := normalizeTahunAjaran(toTahunAjaran)

	fromPrefixes := kelasPrefixes(fromTingkat)
	toPrefixes := kelasPrefixes(toTingkat)
	if len(fromPrefixes) == 0 || len(toPrefixes) == 0 {
		return nil, fmt.Errorf("tingkat tidak didukung: %s -> %s", fromTingkat, toTingkat)
	}

	// Proteksi duplikasi: toTingkat di toYear harus masih kosong
	{
		var check []models.BerkasSiswa
		if err := db.Where("tahun_ajaran = ?", toYear).Find(&check).Error; err != nil {
			return nil, err
		}
		for _, it := range check {
			if hasPrefixAny(it.Kelas, toPrefixes) {
				return nil, fmt.Errorf("data %s tahun ajaran %s sudah ada. Batalkan untuk menghindari duplikasi", toTingkat, toYear)
			}
		}
	}

	// Proteksi urutan agar data tidak acak:
	// - kelas_8 -> kelas_9: kelas_9 tahun fromYear harus sudah kosong (sudah diarsip)
	if fromTingkat == "kelas_8" && toTingkat == "kelas_9" {
		var check []models.BerkasSiswa
		if err := db.Where("tahun_ajaran = ?", fromYear).Find(&check).Error; err != nil {
			return nil, err
		}
		for _, it := range check {
			if hasPrefixAny(it.Kelas, toPrefixes) {
				return nil, fmt.Errorf("kelas_9 tahun ajaran %s masih ada, arsipkan dulu sebelum naikkan kelas_8", fromYear)
			}
		}
	}
	// - kelas_7 -> kelas_8: kelas_8 tahun fromYear harus sudah kosong (sudah dinaikkan)
	if fromTingkat == "kelas_7" && toTingkat == "kelas_8" {
		var check []models.BerkasSiswa
		if err := db.Where("tahun_ajaran = ?", fromYear).Find(&check).Error; err != nil {
			return nil, err
		}
		for _, it := range check {
			if hasPrefixAny(it.Kelas, toPrefixes) { // toPrefixes = kelas_8 prefixes
				return nil, fmt.Errorf("kelas_8 tahun ajaran %s masih ada, naikkan kelas_8 → kelas_9 dulu sebelum naikkan kelas_7", fromYear)
			}
		}
	}

	summary := &PromoteSummary{}

	err := db.Transaction(func(tx *gorm.DB) error {
		var siswa []models.BerkasSiswa
		if err := tx.Where("tahun_ajaran = ?", fromYear).Find(&siswa).Error; err != nil {
			return err
		}

		for _, it := range siswa {
			if !hasPrefixAny(it.Kelas, fromPrefixes) {
				continue
			}
			newKelas := nextKelasLabel(it.Kelas, fromTingkat, toTingkat)
			res := tx.Model(&models.BerkasSiswa{}).Where("id = ?", it.ID).Updates(map[string]any{
				"kelas":        newKelas,
				"tahun_ajaran": toYear,
			})
			if res.Error != nil {
				return res.Error
			}
			summary.Updated += int(res.RowsAffected)
		}
		return nil
	})

	return summary, err
}

// RolloverTahunAjaran menutup tahun ajaran:
// 1) Arsipkan kelas akhir (kelas_9) tahun fromYear
// 2) Naikkan kelas_8 -> kelas_9 untuk toYear
// 3) Naikkan kelas_7 -> kelas_8 untuk toYear
func RolloverTahunAjaran(db *gorm.DB, fromYear, toYear string, actorID *uint) (*RolloverSummary, error) {
	fromYear = normalizeTahunAjaran(fromYear)
	toYear = normalizeTahunAjaran(toYear)

	out := &RolloverSummary{
		FromTahunAjaran: fromYear,
		ToTahunAjaran:   toYear,
	}

	err := db.Transaction(func(tx *gorm.DB) error {
		arsip, err := ArsipkanKelasAkhir(tx, "kelas_9", fromYear, actorID)
		if err != nil {
			return err
		}
		out.ArsipKelasAkhir = *arsip

		naik8, err := NaikkanKelas(tx, "kelas_8", "kelas_9", fromYear, toYear)
		if err != nil {
			return err
		}
		out.NaikKelas8 = *naik8

		naik7, err := NaikkanKelas(tx, "kelas_7", "kelas_8", fromYear, toYear)
		if err != nil {
			return err
		}
		out.NaikKelas7 = *naik7

		return nil
	})

	return out, err
}
