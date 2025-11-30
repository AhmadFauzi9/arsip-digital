// backend/controllers/arsip_skls/uploadSKLSatuanController.go
package arsip_skls

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func init() {
	if err := godotenv.Load(); err != nil {
		log.Println("WARNING: .env file not found in controllers package.")
	}
}

func UploadSKL(c *gin.Context) {
	now := time.Now()
	batchID := "skl_" + time.Now().Format("20060102150405")

	// 1. Ambil User ID
	var userID uint
	if id, exists := c.Get("user_id"); exists {
		if parsedID, ok := id.(uint); ok {
			userID = parsedID
		} else {
			helper.LogGagalUploadSKL(batchID, "(unknown)", "ID pengguna tidak valid", userID, now)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Kesalahan internal server: ID pengguna tidak valid."})
			return
		}
	} else {
		helper.LogGagalUploadSKL(batchID, "(unknown)", "ID pengguna tidak ditemukan di konteks", userID, now)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Autentikasi gagal."})
		return
	}

	// 2. Ambil Input Form (TANPA VALIDASI STRICT DI AWAL)
	namaForm := strings.TrimSpace(c.PostForm("nama"))
	nisnForm := strings.TrimSpace(c.PostForm("nisn"))
	tempatLahirForm := strings.TrimSpace(c.PostForm("tempat_lahir"))
	tanggalLahirStr := strings.TrimSpace(c.PostForm("tanggal_lahir"))
	kelasForm := strings.TrimSpace(c.PostForm("kelas"))
	tahunLulusForm := strings.TrimSpace(c.PostForm("tahun_lulus"))
	keterangan := helper.NormalizeKeterangan(c.PostForm("keterangan"))

	var tanggalLahirParsedForm time.Time
	if tanggalLahirStr != "" {
		t, err := helper.ParseTanggalLahir(tanggalLahirStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal lahir tidak valid. Gunakan dd/mm/yyyy"})
			return
		}
		tanggalLahirParsedForm = t
	}

	// 3. Validasi File Fisik
	fileHeader, err := c.FormFile("file_skl")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File SKL wajib diupload"})
		return
	}

	if !strings.HasSuffix(strings.ToLower(fileHeader.Filename), ".pdf") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File harus berformat PDF"})
		return
	}

	maxSizeMB, _ := strconv.Atoi(config.GetEnv("MAX_UPLOAD_SIZE_MB_FILE_SKL", "1"))
	if fileHeader.Size > int64(maxSizeMB)*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Ukuran file melebihi %dMB", maxSizeMB)})
		return
	}

	// Simpan File Sementara
	tempFilePath := filepath.Join(os.TempDir(), fileHeader.Filename)
	if err := c.SaveUploadedFile(fileHeader, tempFilePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file sementara"})
		return
	}
	defer os.Remove(tempFilePath) // Cleanup

	if !helper.IsValidPDF(tempFilePath) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File PDF tidak valid atau rusak"})
		return
	}

	// --- 4. PROSES OCR (SEBELUM VALIDASI DATA) ---
	ocrJSONString, err := helper.ScanOCR(tempFilePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses OCR: " + err.Error()})
		return
	}

	var ocrData map[string]string
	if err := json.Unmarshal([]byte(ocrJSONString), &ocrData); err != nil {
		log.Println("Error parsing OCR JSON:", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Format hasil OCR tidak valid"})
		return
	}

	// --- 5. Filter Jenis Dokumen (Anti-Ijazah) ---
	jenisDokumen := ocrData["jenis_dokumen"]
	if jenisDokumen == "IJAZAH" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "File terdeteksi sebagai IJAZAH. Silakan upload di menu Arsip Ijazah.",
		})
		return
	}

	// --- 6. PENGGABUNGAN DATA (MERGING) ---
	finalNama := namaForm
	finalNISN := nisnForm
	finalTempatLahir := tempatLahirForm
	finalTanggalLahir := tanggalLahirParsedForm
	finalKelas := kelasForm
	finalTahunLulus := tahunLulusForm

	// Nama
	if finalNama == "" || len(finalNama) < 3 {
		if val, ok := ocrData["nama"]; ok && val != "" {
			finalNama = val
		}
	}

	// NISN (Fallback ke OCR)
	if finalNISN == "" {
		if val, ok := ocrData["nisn"]; ok && val != "" {
			finalNISN = val
		}
	}
	// Fallback Extra (Raw Text Search via helper jika ada)
	if finalNISN == "" {
		extractedNISN := helper.ExtractNISNFromText(ocrJSONString)
		if extractedNISN != "" {
			finalNISN = extractedNISN
		}
	}

	// Tempat Lahir
	if finalTempatLahir == "" {
		if val, ok := ocrData["tempat_lahir"]; ok && val != "" {
			finalTempatLahir = val
		}
	}

	// Tanggal Lahir
	if finalTanggalLahir.IsZero() {
		if val, ok := ocrData["tanggal_lahir"]; ok && val != "" {
			parsedOCRDate, err := helper.ParseTanggalLahir(val)
			if err == nil {
				finalTanggalLahir = parsedOCRDate
			}
		}
	}

	// Kelas
	if finalKelas == "" {
		if val, ok := ocrData["kelas"]; ok && val != "" {
			finalKelas = val
		}
	}

	// Tahun Lulus
	masterTahunRegex := regexp.MustCompile(`^\d{4}-\d{4}$`)
	if finalTahunLulus == "" {
		if val, ok := ocrData["tahun_lulus"]; ok && val != "" {
			ocrTahunLulus := strings.ReplaceAll(val, "/", "-")
			if masterTahunRegex.MatchString(ocrTahunLulus) {
				// Cek selisih tahun (Opsional tapi bagus)
				var a, b int
				if n, err := fmt.Sscanf(ocrTahunLulus, "%4d-%4d", &a, &b); err == nil && n == 2 && b == a+1 {
					finalTahunLulus = ocrTahunLulus
				}
			}
		}
	}

	// --- 7. VALIDASI AKHIR (STRICT CHECK) ---

	// Validasi NISN
	if finalNISN == "" || !regexp.MustCompile(`^\d{10}$`).MatchString(finalNISN) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "NISN harus 10 digit (Wajib diisi atau pastikan OCR jelas)"})
		return
	}

	// Cek Duplikat NISN (Strict - Tidak ada Force Update)
	var existing models.SKL
	if config.DB.Where("nisn = ?", finalNISN).First(&existing).RowsAffected > 0 {
		helper.LogGagalUploadSKL(batchID, "(pre-check)", "NISN sudah ada", userID, now)
		c.JSON(http.StatusConflict, gin.H{
			"error": fmt.Sprintf("Data SKL dengan NISN %s sudah ada.", finalNISN),
		})
		return
	}

	// Validasi Nama
	if finalNama == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama wajib diisi (tidak terdeteksi OCR)"})
		return
	}

	// Validasi Tahun Lulus
	if !masterTahunRegex.MatchString(finalTahunLulus) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun lulus tidak valid (YYYY-YYYY)."})
		return
	}
	var y1, y2 int
	if n, err := fmt.Sscanf(finalTahunLulus, "%4d-%4d", &y1, &y2); err != nil || n != 2 || y2 != y1+1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tahun kedua harus +1 dari tahun pertama (Contoh: 2024-2025)"})
		return
	}

	// 8. Upload Cloud
	storageType := c.PostForm("storage_type")
	if storageType == "" {
		storageType = helper.GetCurrentStorageType()
	}
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	namaFile := fmt.Sprintf("SKL-%s-%s.pdf",
		strings.ReplaceAll(helper.SanitizeFileName(finalNama), " ", "_"),
		finalNISN)

	fileForDrive, err := os.Open(tempFilePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file untuk upload"})
		return
	}
	defer fileForDrive.Close()

	uploadResult, err := helper.UploadFile(strings.ToUpper(storageType), fileForDrive, namaFile, "")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal upload file: " + err.Error()})
		return
	}

	if keterangan == "" {
		keterangan = "-"
	}

	// 9. Simpan Database
	data := models.SKL{
		NamaSiswa:    helper.SanitizeUTF8(strings.ToUpper(finalNama)),
		NISN:         helper.SanitizeUTF8(finalNISN),
		TempatLahir:  helper.SanitizeUTF8(helper.CapitalizeWords(finalTempatLahir)),
		TanggalLahir: finalTanggalLahir,
		Kelas:        strings.ToUpper(helper.SanitizeUTF8(finalKelas)),
		TahunLulus:   helper.SanitizeUTF8(finalTahunLulus),
		Keterangan:   keterangan,
		NamaFile:     helper.SanitizeUTF8(namaFile),
		LinkDrive:    helper.SanitizeUTF8(uploadResult.Link),
		DriveFileID:  helper.SanitizeUTF8(uploadResult.FileID),
		StorageType:  strings.ToUpper(storageType),
		UploadedBy:   userID,
		CreatedAt:    time.Now(),
	}

	if err := config.DB.Create(&data).Error; err != nil {
		_ = helper.DeleteFile(strings.ToUpper(storageType), uploadResult.FileID)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ke database: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "SKL berhasil diunggah",
		"file_id": uploadResult.FileID,
		"status":  "created",
		"data":    data,
	})
}
