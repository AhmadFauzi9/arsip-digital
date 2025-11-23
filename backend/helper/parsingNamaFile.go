// FILE: backend/helper/parsingNamaFile.go
package helper

import (
	"fmt"
	"regexp"
	"strings"
)

// SanitizeFileName mengubah nama siswa menjadi nama file yang aman untuk disimpan
func SanitizeFileName(nama string) string {
	safe := strings.ToLower(nama)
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
	return replacer.Replace(safe)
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
