// helper/validationFile.go
package helper

import (
	"os"
)

// IsValidPDF benar-benar memeriksa isi file
func IsValidPDF(filePath string) bool {
	f, err := os.Open(filePath)
	if err != nil {
		return false
	}
	defer f.Close()

	buf := make([]byte, 4)
	_, err = f.Read(buf)
	if err != nil {
		return false
	}

	// PDF selalu diawali dengan "%PDF"
	return string(buf) == "%PDF"
}

// Cek apakah benar benar file zip
func IsValidZipFile(filePath string) bool {
	f, err := os.Open(filePath)
	if err != nil {
		return false
	}
	defer f.Close()

	header := make([]byte, 4)
	_, err = f.Read(header)
	if err != nil {
		return false
	}
	// ZIP biasanya diawali dengan 'PK\x03\x04'
	return header[0] == 'P' && header[1] == 'K'
}

// cek apakah benar benar file format excel
func IsValidExcelFile(filePath string) bool {
	f, err := os.Open(filePath)
	if err != nil {
		return false
	}
	defer f.Close()

	header := make([]byte, 4)
	_, err = f.Read(header)
	if err != nil {
		return false
	}
	// XLSX adalah ZIP (OpenXML), juga diawali PK
	return header[0] == 'P' && header[1] == 'K'
}
