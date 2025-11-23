// FILE: helper/scanOCR.go
package helper

import (
	"arsip-digital/backend/config"
	"bytes" // Import bytes untuk menangani output dari command
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/exec" // Import exec untuk menjalankan perintah sistem
	"path/filepath"
	"regexp"
	"strings" // Import strings untuk memanipulasi string hasil OCR
)

func GetRootDir() string {
	exePath, err := os.Executable()
	if err != nil {
		return "."
	}
	return filepath.Dir(exePath)
}

// ScanOCR melakukan OCR pada file PDF menggunakan skrip Python eksternal
func ScanOCR(filePath string) (string, error) {
	// Pastikan file ada
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		return "", fmt.Errorf("file tidak ditemukan: %s", filePath)
	}

	// Ambil path Python dan skrip OCR dari variabel lingkungan
	pythonPath := config.GetEnv("OCR_PYTHON_PATH", "python") // Default ke 'python'
	ocrScriptPath := config.GetEnv("OCR_SCRIPT_PATH", filepath.Join(GetRootDir(), "ocrScan.py"))

	log.Println("OCR Script Path:", ocrScriptPath)
	log.Println("OCR Python Path:", pythonPath)

	// Pastikan skrip OCR ada
	if _, err := os.Stat(ocrScriptPath); os.IsNotExist(err) {
		return "", fmt.Errorf("skrip OCR tidak ditemukan: %s", ocrScriptPath)
	}

	// Eksekusi skrip Python
	cmd := exec.Command(pythonPath, ocrScriptPath, filePath)
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	log.Println("Menjalankan perintah:", cmd.String())

	err := cmd.Run()
	if err != nil {
		log.Printf("Error executing OCR script: %v\nStderr: %s\n", err, stderr.String())
		return "", fmt.Errorf("gagal menjalankan skrip OCR: %w, stderr: %s", err, stderr.String())
	}

	result := strings.TrimSpace(stdout.String())
	return result, nil
}

// ParseOCRData mengubah hasil OCR string JSON menjadi map[string]string.
func ParseOCRData(ocrJSON string) map[string]string {
	var data map[string]string

	err := json.Unmarshal([]byte(ocrJSON), &data)
	if err != nil {
		log.Printf("[WARNING] Gagal parse JSON hasil OCR: %v", err)
		return map[string]string{} // Kembalikan map kosong jika gagal
	}

	return data
}

// Ekstrak NISN manual dari teks OCR jika field "nisn" kosong
func ExtractNISNFromText(text string) string {
	re := regexp.MustCompile(`\b\d{10}\b`)
	matches := re.FindAllString(text, -1)
	if len(matches) > 0 {
		nisn := matches[0]
		return NormalizeNISN(nisn)
	}
	return ""
}
