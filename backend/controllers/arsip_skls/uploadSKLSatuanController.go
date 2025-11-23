// Controller/uploadSKLSatuanController.go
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

// UploadSKL (satuan) - memastikan folder SKL ada di storage yg dipilih lalu upload & pindah
func UploadSKL(c *gin.Context) {
	now := time.Now()
	batchID := "skl_" + time.Now().Format("20060102150405")

	var userID uint
	if id, exists := c.Get("user_id"); exists {
		if parsedID, ok := id.(uint); ok {
			userID = parsedID
		} else {
			helper.LogGagalUploadSKL(batchID, "(unknown)", "ID pengguna tidak valid", userID, now)
			log.Printf("WARNING: Tipe user_id di konteks tidak uint: %T, nilai: %v", id, id)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Kesalahan internal server: ID pengguna tidak valid."})
			return
		}
	} else {
		helper.LogGagalUploadSKL(batchID, "(unknown)", "ID pengguna tidak ditemukan di konteks", userID, now)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "ID pengguna tidak ditemukan di konteks. Autentikasi gagal."})
		return
	}

	// Ambil input form
	namaForm := strings.TrimSpace(c.PostForm("nama"))
	nisnForm := strings.TrimSpace(c.PostForm("nisn"))
	tempatLahirForm := strings.TrimSpace(c.PostForm("tempat_lahir"))
	tanggalLahir := strings.TrimSpace(c.PostForm("tanggal_lahir"))
	kelasForm := strings.TrimSpace(c.PostForm("kelas"))
	tahunLulusForm := strings.TrimSpace(c.PostForm("tahun_lulus"))
	keterangan := helper.NormalizeKeterangan(c.PostForm("keterangan"))

	if namaForm == "" || len(namaForm) > 50 || !regexp.MustCompile(`^[a-zA-Z0-9\s.,'\-]*$`).MatchString(namaForm) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama tidak valid"})
		return
	}

	if nisnForm == "" || !regexp.MustCompile(`^\d{10}$`).MatchString(nisnForm) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "NISN harus 10 digit"})
		return
	}

	if tempatLahirForm == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tempat lahir harus diisi"})
		return
	}

	if tanggalLahir == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tanggal lahir harus diisi"})
		return
	}
	tanggalLahirParsedForm, err := helper.ParseTanggalLahir(tanggalLahir)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal lahir tidak valid. Gunakan dd/mm/yyyy"})
		return
	}

	if kelasForm == "" || len(kelasForm) > 50 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kelas tidak boleh kosong dan maksimal 50 karakter"})
		return
	}

	masterTahunRegex := regexp.MustCompile(`^\d{4}-\d{4}$`)
	if !masterTahunRegex.MatchString(tahunLulusForm) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun lulus harus YYYY-YYYY"})
		return
	}
	var y1, y2 int
	if n, err := fmt.Sscanf(tahunLulusForm, "%4d-%4d", &y1, &y2); err != nil || n != 2 || y2 != y1+1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tahun kedua harus +1 dari tahun pertama"})
		return
	}

	// file
	fileHeader, err := c.FormFile("file_skl")
	if err != nil {
		helper.LogGagalUploadSKL(batchID, "(no file)", "File SKL wajib diupload", userID, now)
		c.JSON(http.StatusBadRequest, gin.H{"error": "File SKL wajib diupload"})
		return
	}

	if !strings.HasSuffix(strings.ToLower(fileHeader.Filename), ".pdf") {
		helper.LogGagalUploadSKL(batchID, fileHeader.Filename, "File bukan PDF", userID, now)
		c.JSON(http.StatusBadRequest, gin.H{"error": "File harus berformat PDF"})
		return
	}

	maxSizeMB, _ := strconv.Atoi(config.GetEnv("MAX_UPLOAD_SIZE_MB_FILE_SKL", "1"))
	if fileHeader.Size > int64(maxSizeMB)*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Ukuran file melebihi %dMB", maxSizeMB)})
		return
	}

	// Cek existing
	var existing models.SKL
	tx := config.DB.Where("nisn = ?", nisnForm).First(&existing)
	forceUpdate, _ := strconv.ParseBool(c.Query("force_update"))
	if tx.RowsAffected > 0 && !forceUpdate {
		c.JSON(http.StatusConflict, gin.H{
			"error":           "Data dengan NISN ini sudah ada. Gunakan 'force_update=true' untuk menimpa data lama.",
			"nisn_exist":      true,
			"nisn":            nisnForm,
			"is_force_update": false,
		})
		return
	}

	// simpan sementara
	tempFilePath := filepath.Join(os.TempDir(), fileHeader.Filename)
	if err := c.SaveUploadedFile(fileHeader, tempFilePath); err != nil {
		helper.LogGagalUploadSKL(batchID, fileHeader.Filename, "Gagal menyimpan file sementara", userID, now)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file sementara di server"})
		return
	}
	defer os.Remove(tempFilePath)

	if !helper.IsValidPDF(tempFilePath) {
		helper.LogGagalUploadSKL(batchID, fileHeader.Filename, "File PDF tidak valid atau rusak", userID, now)
		c.JSON(http.StatusBadRequest, gin.H{"error": "File PDF tidak valid atau rusak"})
		return
	}

	// --- OCR ---
	outputOCR, err := helper.ScanOCR(tempFilePath)
	log.Println("DEBUG OCR RAW:", outputOCR)

	var ocrData map[string]string
	if err != nil {
		log.Printf("WARNING: OCR gagal untuk upload satuan: %v. Menggunakan data dari form.", err)
		ocrData = make(map[string]string)
	} else {
		if err := json.Unmarshal([]byte(outputOCR), &ocrData); err != nil {
			helper.LogGagalUploadSKL(batchID, fileHeader.Filename, "Gagal menjalankan OCR: "+err.Error(), userID, now)
			log.Printf("WARNING: Gagal parsing JSON hasil OCR untuk upload satuan: %v. Menggunakan data dari form.", err)
			ocrData = make(map[string]string)
		}
	}

	// --- Prioritas OCR > form ---
	finalNama := namaForm
	finalNISN := nisnForm
	finalTempatLahir := tempatLahirForm
	finalTanggalLahir := tanggalLahirParsedForm
	finalKelas := kelasForm
	finalTahunLulus := tahunLulusForm

	if finalNama == "" || finalNama == "Â" || len([]rune(finalNama)) < 3 {
		log.Println("WARNING: Nama dari OCR tidak valid, fallback ke nama dari form")
		finalNama = namaForm
	}

	if ocrData["nisn"] != "" {
		finalNISN = ocrData["nisn"]
	}

	if ocrData["nisn"] == "" {
		extractedNISN := helper.ExtractNISNFromText(outputOCR)
		if extractedNISN != "" {
			finalNISN = extractedNISN
			log.Println("INFO: NISN diekstrak dari teks OCR:", finalNISN)
		}
	}

	if len(finalNISN) != 10 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "NISN harus 10 digit."})
		return
	}

	if ocrData["tempat_lahir"] != "" {
		finalTempatLahir = ocrData["tempat_lahir"]
	}

	if ocrData["tanggal_lahir"] != "" {
		parsedOCRDate, err := helper.ParseTanggalLahir(ocrData["tanggal_lahir"])
		if err == nil {
			finalTanggalLahir = parsedOCRDate
		} else {
			log.Printf("WARNING: Format tanggal lahir dari OCR tidak valid: %v. Menggunakan tanggal dari form.", err)
		}
	}

	if ocrData["kelas"] != "" {
		finalKelas = ocrData["kelas"]
	}

	// tahun_lulus (OCR fallback)
	if ocrData["tahun_lulus"] != "" {
		ocrTahunLulus := strings.ReplaceAll(ocrData["tahun_lulus"], "/", "-")
		log.Println("INFO: Mencoba menggunakan tahun lulus dari hasil OCR:", ocrTahunLulus)
		matchOCR := masterTahunRegex.MatchString(ocrTahunLulus)
		if matchOCR {
			var ocrTahunAwal, ocrTahunAkhir int
			ocrItemsRead, ocrScanErr := fmt.Sscanf(ocrTahunLulus, "%4d-%4d", &ocrTahunAwal, &ocrTahunAkhir)
			if ocrScanErr == nil && ocrItemsRead == 2 && ocrTahunAkhir == ocrTahunAwal+1 {
				finalTahunLulus = ocrTahunLulus
				log.Println("INFO: Tahun lulus berhasil divalidasi dari OCR.")
			} else {
				log.Printf("WARNING: Tahun lulus OCR tidak valid, fallback.")
			}
		}
	}

	// Validasi final tahun lulus
	finalMatch := masterTahunRegex.MatchString(finalTahunLulus)
	if !finalMatch {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun lulus tidak valid. Harap gunakan format YYYY-YYYY (misalnya, 2024-2025)."})
		return
	}
	var finalTahunAwal, finalTahunAkhir int
	finalItemsRead, finalScanErr := fmt.Sscanf(finalTahunLulus, "%4d-%4d", &finalTahunAwal, &finalTahunAkhir)
	if finalScanErr != nil || finalItemsRead != 2 || finalTahunAkhir != finalTahunAwal+1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tahun kedua pada tahun lulus harus merupakan tahun pertama + 1 (misalnya, 2024-2025)."})
		return
	}

	// pilih storage
	storageType := c.PostForm("storage_type")
	if storageType == "" {
		storageType = helper.GetCurrentStorageType()
	}
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}
	storageType = strings.ToUpper(storageType)

	// jika update & ada file lama, hapus dulu
	if forceUpdate && existing.DriveFileID != "" {
		_ = helper.DeleteFile(strings.ToUpper(existing.StorageType), existing.DriveFileID)
	}

	// upload
	namaFile := fmt.Sprintf("SKL-%s-%s.pdf",
		strings.ReplaceAll(helper.SanitizeFileName(namaForm), " ", "_"),
		nisnForm)

	fileForDrive, err := os.Open(tempFilePath)
	if err != nil {
		helper.LogGagalUploadSKL(batchID, fileHeader.Filename, "Gagal membuka file untuk upload", userID, now)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file untuk upload"})
		return
	}
	defer fileForDrive.Close()

	// Upload file ke storage
	uploadResult, err := helper.UploadFile(storageType, fileForDrive, namaFile, "")
	if err != nil {
		helper.LogGagalUploadSKL(batchID, fileHeader.Filename, "Gagal upload ke storage: "+err.Error(), userID, now)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal upload file: " + err.Error()})
		return
	}

	// === Pastikan folder SKL ada & pindahkan file (pakai helper terpusat) ===
	// Tidak perlu pindahkan file di Dropbox, helper.UploadFile sudah upload langsung ke folder SKL

	if keterangan == "" {
		keterangan = "-"
	}

	// Simpan ke DB (upsert)
	data := models.SKL{
		NamaSiswa:    helper.SanitizeUTF8(strings.ToUpper(finalNama)),
		NISN:         helper.SanitizeUTF8(finalNISN),
		TempatLahir:  helper.SanitizeUTF8(helper.CapitalizeWords(finalTempatLahir)),
		TanggalLahir: finalTanggalLahir,
		Kelas:        strings.ToUpper(helper.SanitizeUTF8(finalKelas)),
		TahunLulus:   helper.SanitizeUTF8(finalTahunLulus),
		Keterangan:   helper.CapitalizeWords(keterangan),
		NamaFile:     helper.SanitizeUTF8(namaFile),
		LinkDrive:    helper.SanitizeUTF8(uploadResult.Link),
		DriveFileID:  helper.SanitizeUTF8(uploadResult.FileID),
		StorageType:  storageType,
		UploadedBy:   userID,
		CreatedAt:    time.Now(),
	}

	var dbErr error
	if tx.RowsAffected > 0 {
		dbErr = config.DB.Model(&existing).Updates(data).Error
	} else {
		dbErr = config.DB.Create(&data).Error
	}
	if dbErr != nil {
		_ = helper.DeleteFile(storageType, uploadResult.FileID)
		helper.LogGagalUploadSKL(batchID, fileHeader.Filename, "Gagal menyimpan ke database: "+dbErr.Error(), userID, now)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ke database"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":     "SKL berhasil diunggah dan dipindahkan ke folder SKL",
		"file_id":     uploadResult.FileID,
		"file_link":   uploadResult.Link,
		"status":      "created_or_updated",
		"storageType": storageType,
		"data":        data,
	})
}
