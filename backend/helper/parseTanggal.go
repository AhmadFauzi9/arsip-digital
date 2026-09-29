package helper

import (
	"fmt"
	"strings"
	"time"
)

// Fungsi untuk mem-parsing tanggal lahir dari berbagai format
func ParseTanggalLahir(s interface{}) (time.Time, error) {
	var t time.Time
	var err error

	// Tambahan di atas fungsi ParseTanggalLahir
	var bulanIndonesia = map[string]string{
		"Januari":   "January",
		"Februari":  "February",
		"Maret":     "March",
		"April":     "April",
		"Mei":       "May",
		"Juni":      "June",
		"Juli":      "July",
		"Agustus":   "August",
		"September": "September",
		"Oktober":   "October",
		"November":  "November",
		"NOPEMBER":  "November",
		"Nopember":  "November",
		"Desember":  "December",
	}

	switch v := s.(type) {
	case float64:
		excelEpoch := time.Date(1899, time.December, 30, 0, 0, 0, 0, time.UTC)
		t = excelEpoch.Add(time.Duration(v*24) * time.Hour)
		return t, nil

	case string:
		// Hilangkan spasi ekstra
		v = strings.TrimSpace(v)
		v = strings.ReplaceAll(v, "–", "-") // en dash
		v = strings.ReplaceAll(v, "—", "-") // em dash

		// Normalize bulan Indonesia ke Inggris agar bisa diparse
		for indo, eng := range bulanIndonesia {
			if strings.Contains(strings.ToLower(v), strings.ToLower(indo)) {
				v = strings.ReplaceAll(v, indo, eng)
				v = strings.ReplaceAll(v, strings.ToLower(indo), eng)
				break
			}
		}

		formats := []string{
			"02-01-2006",       // DD-MM-YYYY
			"2-1-2006",         // D-M-YYYY
			"02-1-2006",        // DD-M-YYYY
			"2-01-2006",        // D-MM-YYYY
			"02/01/2006",       // DD/MM/YYYY
			"2/1/2006",         // D/M/YYYY
			"02/1/2006",        // DD/M/YYYY
			"2/01/2006",        // D/MM/YYYY
			"2006-01-02",       // YYYY-MM-DD
			"2006-1-2",         // YYYY-M-D
			"2006-01-2",        // YYYY-MM-D
			"2006-1-02",        // YYYY-M-DD
			"2006/01/02",       // YYYY/MM/DD
			"2006/1/2",         // YYYY/M/D
			"02 January 2006",  // Format dengan bulan teks (hasil OCR)
			"2 January 2006",   // tanpa leading zero
			"Jan 02, 2006",     // Jan 02, 2006
			"January 02, 2006", // January 02, 2006
			"01-02-2006",       // MM-DD-YYYY
			"01/02/2006",       // MM/DD/YYYY
			"01-02-06",         // MM-DD-YY
			"01/02/06",         // MM/DD/YY
			"02-01-06",         // DD-MM-YY
			"02/01/06",         // DD/MM/YY
		}

		for _, format := range formats {
			t, err = time.Parse(format, v)
			if err == nil {
				return t, nil
			}
		}

		return time.Time{}, fmt.Errorf("format tidak dikenali: %v", v)

	default:
		return time.Time{}, fmt.Errorf("tipe data tidak dikenali: %T", v)
	}
}

// Fungsi untuk mengkonversi time.Time ke string format "DD/MM/YYYY"
func FormatTanggal(t time.Time) string {
	if t.IsZero() {
		return ""
	}
	// 02: day of month (padded with zero)
	// 01: month of year (padded with zero)
	// 2006: year (four digits)
	return t.Format("02/01/2006") // <--- PERUBAHAN DI SINI
}

func NormalizeTahunLulus(raw string) string {
	// Hapus spasi, ubah separator jadi "-"
	raw = strings.TrimSpace(raw)
	raw = strings.ReplaceAll(raw, " ", "")
	raw = strings.ReplaceAll(raw, "/", "-")
	raw = strings.ReplaceAll(raw, "–", "-") // en dash
	raw = strings.ReplaceAll(raw, "—", "-") // em dash
	return raw
}
