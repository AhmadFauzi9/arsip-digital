// backend/helper/exel.go
package helper

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"arsip-digital/backend/common"

	"github.com/agnivade/levenshtein"
	"github.com/xuri/excelize/v2"
)

// ParseExcelSiswa membaca data siswa dari Excel tanpa bergantung pada urutan kolom,
// melainkan berdasarkan nama header (baris pertama). Aman untuk variasi nama header.
func ParseExcelSiswa(filePath string) ([]common.DataSiswaExel, error) {
	f, err := excelize.OpenFile(filePath)
	if err != nil {
		return nil, fmt.Errorf("gagal membuka Excel: %v", err)
	}

	sheets := f.GetSheetList()
	if len(sheets) == 0 {
		return nil, fmt.Errorf("file Excel tidak memiliki sheet")
	}
	sheetName := sheets[0]

	rows, err := f.GetRows(sheetName)
	if err != nil {
		return nil, fmt.Errorf("gagal membaca sheet: %v", err)
	}
	if len(rows) == 0 {
		return nil, fmt.Errorf("sheet kosong")
	}

	// 🔎 Ambil header kolom (baris pertama)
	header := rows[0]
	colIndex := map[string]int{}

	for i, h := range header {
		key := strings.ToLower(strings.TrimSpace(h))
		switch key {
		case "nama_siswa", "nama", "nama siswa":
			colIndex["nama"] = i
		case "nisn":
			colIndex["nisn"] = i
		case "tempat_lahir", "tempat lahir", "tmp_lahir":
			colIndex["tempat"] = i
		case "tanggal_lahir", "tgl_lahir", "tanggal lahir", "tgl":
			colIndex["tgl"] = i
		case "bulan_lahir", "bln_lahir", "bulan lahir", "bulan":
			colIndex["bulan"] = i
		case "tahun_lahir", "thn_lahir", "tahun lahir":
			colIndex["tahun_lahir"] = i
		case "kelas":
			colIndex["kelas"] = i
		case "tahun_lulus", "tahun lulus":
			colIndex["tahun"] = i
		case "keterangan":
			colIndex["ket"] = i
		}
	}

	// Pastikan kolom wajib minimal ada
	required := []string{"nama", "nisn", "tempat", "tgl", "kelas", "tahun"}
	for _, r := range required {
		if _, ok := colIndex[r]; !ok {
			return nil, fmt.Errorf("kolom '%s' tidak ditemukan di header Excel", r)
		}
	}

	var data []common.DataSiswaExel

	for i, row := range rows {
		if i == 0 {
			continue // skip header
		}
		if len(row) == 0 {
			continue // skip baris kosong
		}

		nama := strings.TrimSpace(getCell(row, colIndex["nama"]))
		nisn := NormalizeNISN(getCell(row, colIndex["nisn"]))
		tempat := strings.TrimSpace(getCell(row, colIndex["tempat"]))
		kelas := strings.TrimSpace(getCell(row, colIndex["kelas"]))
		tahun := strings.TrimSpace(getCell(row, colIndex["tahun"]))

		// Kolom "keterangan" opsional, fallback ke "-"
		keterangan := "-"
		if idx, ok := colIndex["ket"]; ok {
			keterangan = strings.TrimSpace(getCell(row, idx))
			if keterangan == "" {
				keterangan = "-"
			}
		}

		rawTanggal := strings.TrimSpace(getCell(row, colIndex["tgl"]))
		if idxBln, okBln := colIndex["bulan"]; okBln {
			if idxThn, okThn := colIndex["tahun_lahir"]; okThn {
				rawBln := strings.TrimSpace(getCell(row, idxBln))
				rawThn := strings.TrimSpace(getCell(row, idxThn))
				if rawTanggal != "" && rawBln != "" && rawThn != "" {
					// Hilangkan spasi atau tanda petik jika terbaca sebagai string
					tglClean := strings.Trim(rawTanggal, "'\" ")
					blnClean := strings.Trim(rawBln, "'\" ")
					thnClean := strings.Trim(rawThn, "'\" ")

					tglInt, errT := strconv.Atoi(tglClean)
					blnInt, errB := strconv.Atoi(blnClean)
					thnInt, errY := strconv.Atoi(thnClean)

					if errT == nil && errB == nil && errY == nil {
						// Bentuk string tanggal standar dengan padding nol di depan
						rawTanggal = fmt.Sprintf("%04d-%02d-%02d", thnInt, blnInt, tglInt)
					} else {
						// Fallback jika format teks lain
						rawTanggal = fmt.Sprintf("%s-%s-%s", tglClean, blnClean, thnClean)
					}
				}
			}
		}
		if rawTanggal == "" {
			logMsg := fmt.Sprintf("baris %d: kolom tanggal_lahir kosong, default ke NULL", i+1)
			fmt.Println("[WARN]", logMsg)
			data = append(data, common.DataSiswaExel{
				Nama:         nama,
				NISN:         nisn,
				TempatLahir:  tempat,
				TanggalLahir: time.Time{}, // biar null di DB
				Kelas:        kelas,
				Tahun:        tahun,
				Keterangan:   keterangan,
			})
			continue
		}

		// coba parse: apakah angka Excel serial?
		var parsedTanggal time.Time
		if val, err := strconv.ParseFloat(rawTanggal, 64); err == nil {
			parsedTanggal, _ = ParseTanggalLahir(val)
		} else {
			parsedTanggal, err = ParseTanggalLahir(rawTanggal)
			if err != nil {
				return nil, fmt.Errorf("baris %d: tanggal lahir tidak valid (%s)", i+1, rawTanggal)
			}
		}

		// jika nol, jadikan null
		if parsedTanggal.IsZero() {
			parsedTanggal = time.Time{}
		}

		data = append(data, common.DataSiswaExel{
			Nama:         nama,
			NISN:         nisn,
			TempatLahir:  tempat,
			TanggalLahir: parsedTanggal,
			Kelas:        kelas,
			Tahun:        tahun,
			Keterangan:   keterangan,
		})
	}

	return data, nil
}

// helper ambil cell aman, biar tidak out of range
func getCell(row []string, idx int) string {
	if idx < len(row) {
		return row[idx]
	}
	return ""
}

// Fungsi pencocokan nama berdasarkan kata yang sama (partial match)
func IsPartialMatchFromStudentToFile(studentWords []string, fileWords []string) bool {
	matchCount := 0
	for _, sw := range studentWords {
		for _, fw := range fileWords {
			if sw == fw {
				matchCount++
				break
			}
		}
	}
	return matchCount >= 2
}

// Mencari nama siswa terdekat berdasarkan Levenshtein distance
func MatchNamaWithExcel(nama string, siswaList []common.DataSiswaExel) *common.DataSiswaExel {
	normalizedNama := NormalizeNama(nama)
	studentWords := Tokenize(normalizedNama)
	var best *common.DataSiswaExel
	minScore := 999

	for _, s := range siswaList {
		excelNama := NormalizeNama(s.Nama)
		excelWords := Tokenize(excelNama)
		if IsPartialMatchFromStudentToFile(studentWords, excelWords) {
			score := levenshtein.ComputeDistance(normalizedNama, excelNama)
			if score < minScore {
				minScore = score
				best = &s
			}
		}
	}
	return best
}

// SanitizeUTF8 membersihkan string agar valid UTF-8
func SanitizeUTF8(input string) string {
	if utf8.ValidString(input) {
		return input
	}
	valid := make([]rune, 0, len(input))
	for _, r := range input {
		if r == utf8.RuneError {
			continue
		}
		valid = append(valid, r)
	}
	return string(valid)
}

// NormalizeNISN menghapus karakter non-digit dan memastikan panjang 10 digit
func NormalizeNISN(nisn string) string {
	nisn = strings.TrimSpace(nisn)
	re := regexp.MustCompile(`\D`)
	nisn = re.ReplaceAllString(nisn, "")
	if len(nisn) > 0 && len(nisn) < 10 {
		nisn = fmt.Sprintf("%010s", nisn)
	}
	return nisn
}
