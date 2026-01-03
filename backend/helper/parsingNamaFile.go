// FILE: backend/helper/parsingNamaFile.go
package helper

import (
	"fmt"
	"regexp"
	"strings"
)

// SanitizeFileName mengubah nama siswa menjadi nama file yang aman untuk disimpan
// SanitizeFileNameLegacy: default lama (lowercase) agar kompatibel
func SanitizeFileName(nama string) string {
	return sanitizeFileNameWithCase(nama, "lower")
}

// SanitizeFileNameLower: paksa lowercase
func SanitizeFileNameLower(nama string) string {
	return sanitizeFileNameWithCase(nama, "lower")
}

// SanitizeFileNameUpper: paksa uppercase (berguna untuk penamaan folder "Kelas 9A")
func SanitizeFileNameUpper(nama string) string {
	return sanitizeFileNameWithCase(nama, "upper")
}

// SanitizeFileNamePreserve: pertahankan kapitalisasi asli (hanya bersihkan karakter berbahaya)
func SanitizeFileNamePreserve(nama string) string {
	return sanitizeFileNameWithCase(nama, "preserve")
}

func sanitizeFileNameWithCase(nama string, mode string) string {
	safe := strings.TrimSpace(nama)

	switch mode {
	case "lower":
		safe = strings.ToLower(safe)
	case "upper":
		safe = strings.ToUpper(safe)
	case "preserve":
		// do nothing
	default:
		safe = strings.ToLower(safe)
	}

	replacer := strings.NewReplacer(
		" ", "_",
		"/", "_",
		"\\", "_",
		":", "_",
		"*", "_",
		"?", "_",
		"\"", "_",
		"<", "_",
		">", "_",
		"|", "_",
	)
	safe = replacer.Replace(safe)

	// rapikan underscore beruntun
	for strings.Contains(safe, "__") {
		safe = strings.ReplaceAll(safe, "__", "_")
	}
	safe = strings.Trim(safe, "_")

	return safe
}

// Kompatibilitas untuk kode yang memanggil nama lama:
func SanitizeNamaFolder(nama string) string {
	// folder biasanya lebih enak readable -> preserve
	return SanitizeFileNamePreserve(nama)
}

func SanitizeNamaFile(nama string) string {
	// file biasanya aman kalau preserve juga, tapi kamu bisa ganti ke Lower kalau mau konsisten
	return SanitizeFileNamePreserve(nama)
}

// NormalizeNama memformat string nama agar mudah dicocokkan.
// Misalnya, menghapus spasi ganda, mengonversi ke huruf kecil, dll.
func NormalizeNama(str string) string { // Ubah menjadi huruf kapital untuk diekspor
	s := strings.ToLower(str)
	s = strings.ReplaceAll(s, ".pdf", "") // Umumnya nama file, tapi bisa juga ada di OCR
	s = strings.ReplaceAll(s, "_", " ")
	s = strings.ReplaceAll(s, "-", " ")
	s = strings.Join(strings.Fields(s), " ") // Menghapus spasi ganda
	return s
}

func IsValidNama(nama string) bool {
	re := regexp.MustCompile(`^[a-zA-Z\s.'-]+$`)
	return re.MatchString(nama)
}

func CleanNamaFileUntukMatch(raw string) string {
	replacements := []string{
		"SKL_", "", "SKL ", "",
		"IJAZAH_", "", "IJAZAH ", "",
		"_", " ",
	}
	for ch := 'A'; ch <= 'Z'; ch++ {
		replacements = append(replacements, fmt.Sprintf("_9%c", ch), "")
	}
	for kelas := 10; kelas <= 12; kelas++ {
		for ch := 'A'; ch <= 'Z'; ch++ {
			replacements = append(replacements, fmt.Sprintf("_%d%c", kelas, ch), "")
		}
	}
	return strings.NewReplacer(replacements...).Replace(raw)
}
