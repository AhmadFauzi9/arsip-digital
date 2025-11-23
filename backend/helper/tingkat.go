package helper

import (
	"strconv"
	"strings"
)

// ExtractTingkat mengekstrak nilai tingkat dari string kelas.
// Contoh:
// - "7-A" -> "7"
// - "VII A" -> "VII"
// - "XII MIPA 2" -> "XII"
// - "XI IPA 1" -> "XI"
func ExtractTingkat(kelas string) string {
	if kelas == "" {
		return ""
	}

	// Bersihkan string dan ambil bagian pertama sebelum spasi
	parts := strings.Fields(strings.TrimSpace(kelas))
	if len(parts) == 0 {
		return ""
	}

	firstPart := parts[0]

	// Jika bagian pertama adalah angka (contoh: "7-A"), ambil angkanya
	if num, err := strconv.Atoi(firstPart); err == nil {
		return strconv.Itoa(num)
	}

	// Jika bukan angka, anggap sebagai string (contoh: "VII", "XII")
	// dan kembalikan dalam format huruf besar
	return strings.ToUpper(firstPart)
}
