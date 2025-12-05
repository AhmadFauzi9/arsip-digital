// FILE: helper/scanOCR.go

package helper

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

func GetRootDir() string {
	exePath, err := os.Executable()
	if err != nil {
		return "."
	}
	return filepath.Dir(exePath)
}

func ScanOCR(filePath string) (models.OCRResult, error) {
	var result models.OCRResult

	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		return result, fmt.Errorf("file tidak ditemukan")
	}

	// Setup Path
	pythonPath := config.GetEnv("OCR_PYTHON_PATH", "python3")
	ocrScriptPath := config.GetEnv("OCR_SCRIPT_PATH", filepath.Join(GetRootDir(), "ocr_engine", "main_controller.py"))

	// Debug: Print path yang dipakai biar yakin
	log.Printf("🚀 [DEBUG] Menjalankan Script Python di: %s", ocrScriptPath)

	cmd := exec.Command(pythonPath, ocrScriptPath, filePath)

	// Buffer terpisah
	var outBuffer bytes.Buffer
	var errBuffer bytes.Buffer
	cmd.Stdout = &outBuffer
	cmd.Stderr = &errBuffer

	err := cmd.Run()

	rawOutput := outBuffer.String()
	stderrOutput := errBuffer.String()

	// [DEBUG] Tampilkan Log Python di Terminal Go
	if stderrOutput != "" {
		log.Printf("\n========== PYTHON DEBUG LOG ==========\n%s\n======================================", stderrOutput)
	}

	if err != nil {
		log.Printf("Python Error/Crash. Output: %s", rawOutput)
		return result, fmt.Errorf("gagal eksekusi OCR engine")
	}

	// Filter JSON Valid (Hapus sampah MuPDF di awal/akhir)
	idxStart := strings.Index(rawOutput, "{")
	idxEnd := strings.LastIndex(rawOutput, "}")

	if idxStart == -1 || idxEnd == -1 || idxStart > idxEnd {
		return result, fmt.Errorf("JSON tidak ditemukan di output Python")
	}

	// Ambil string JSON bersih
	jsonStr := rawOutput[idxStart : idxEnd+1]

	// [DEBUG PENTING] Lihat apa yang sebenarnya dikirim Python!
	log.Printf("📥 [GO RECEIVED JSON]: %s", jsonStr)

	// Parsing ke Struct
	err = json.Unmarshal([]byte(jsonStr), &result)
	if err != nil {
		log.Printf("❌ Gagal Unmarshal: %v", err)
		return result, fmt.Errorf("gagal parsing JSON")
	}

	// Helper Fallback (Jika struct Go anda belum terupdate di binary)
	// Kita bisa map manual jika unmarshal gagal mengisi field tertentu
	// tapi raw map hasil unmarshal ke interface{} menunjukkan ada data.

	return result, nil
}
