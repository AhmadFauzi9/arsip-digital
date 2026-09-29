package arsip_skls

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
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

// convertBulanIndoFuzzy menangani typo OCR (Jull -> Juli, Agst -> Agustus)
func convertBulanIndoFuzzy(dateStr string) string {
	lower := strings.ToLower(dateStr)

	// Map typo umum hasil OCR
	replacements := map[string]string{
		"jull": "juli", "jul": "juli",
		"agst": "agustus", "agt": "agustus",
		"feb": "februari", "pebruari": "februari",
		"okt": "oktober",
		"nop": "november", "nopember": "november",
		"des": "desember",
		"jan": "januari",
		"mar": "maret",
		"jun": "juni",
		"sep": "september",
	}

	for typo, fix := range replacements {
		re := regexp.MustCompile(`\b` + typo + `\b`)
		lower = re.ReplaceAllString(lower, fix)
	}

	re := regexp.MustCompile(`[\s\-\.,]+`)
	normalizedStr := re.ReplaceAllString(lower, " ")

	parts := strings.Fields(normalizedStr)
	if len(parts) < 3 {
		return dateStr
	}

	monthMap := map[string]string{
		"januari": "01", "februari": "02", "maret": "03", "april": "04",
		"mei": "05", "juni": "06", "juli": "07", "agustus": "08",
		"september": "09", "oktober": "10", "november": "11", "desember": "12",
	}

	day := parts[0]
	monthStr := parts[1]
	year := parts[2]

	if len(day) == 1 {
		day = "0" + day
	}

	if monthNum, ok := monthMap[monthStr]; ok {
		return fmt.Sprintf("%s/%s/%s", day, monthNum, year)
	}

	return dateStr
}

func UploadSKL(c *gin.Context) {
	startTotal := time.Now()
	batchID := "skl_" + time.Now().Format("20060102150405")

	/// 1. Ambil User ID
	var userID uint
	if id, exists := c.Get("user_id"); exists {
		if parsedID, ok := id.(uint); ok {
			userID = parsedID
		} else {
			// PERUBAHAN: Status GAGAL
			helper.LogUploadFileSKL(batchID, "(unknown)", "GAGAL", "ID pengguna tidak valid", userID, startTotal)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Kesalahan internal server: ID pengguna tidak valid."})
			return
		}
	} else {
		// PERUBAHAN: Status GAGAL
		helper.LogUploadFileSKL(batchID, "(unknown)", "GAGAL", "ID pengguna tidak ditemukan di konteks", userID, startTotal)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Autentikasi gagal."})
		return
	}

	// 2. Ambil Input Form (Raw)
	namaForm := strings.TrimSpace(c.PostForm("nama"))
	nisnForm := strings.TrimSpace(c.PostForm("nisn"))
	tempatLahirForm := strings.TrimSpace(c.PostForm("tempat_lahir"))
	kelasForm := strings.TrimSpace(c.PostForm("kelas"))
	tahunLulusForm := strings.TrimSpace(c.PostForm("tahun_lulus"))
	keteranganForm := helper.NormalizeKeterangan(c.PostForm("keterangan"))

	if keteranganForm == "" {
		keteranganForm = "-"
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

	tempFilePath := filepath.Join(os.TempDir(), fmt.Sprintf("upload_skl_%d_%s", time.Now().UnixNano(), fileHeader.Filename))
	if err := c.SaveUploadedFile(fileHeader, tempFilePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file sementara"})
		return
	}
	defer os.Remove(tempFilePath)

	if !helper.IsValidPDF(tempFilePath) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File PDF tidak valid atau rusak"})
		return
	}

	// --- 4. PROSES OCR ---
	log.Println("⏳ [DEBUG SKL] Memulai OCR Python Modular...")

	ocrResult, err := helper.ScanOCR(tempFilePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses OCR: " + err.Error()})
		return
	}

	log.Printf("🔍 [DEBUG SKL] NISN:'%s' Nama:'%s' Jenjang:'%s' Ket:'%s'",
		ocrResult.NISN, ocrResult.NamaSiswa, ocrResult.JenjangPendidikan, ocrResult.Keterangan)

	// 5. Validasi Jenis Dokumen
	if ocrResult.JenjangPendidikan == "IJAZAH" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "File terdeteksi sebagai IJAZAH. Silakan upload di menu Arsip Ijazah.",
		})
		return
	}

	// --- 6. PENGGABUNGAN DATA (PRIORITAS: OCR > FORM) ---
	// Logic ini meniru persis uploadSatuanIjazahController:
	// "Jika data OCR valid, gunakan itu (menimpa form). Jika tidak, pakai form."

	// NAMA
	finalNama := namaForm
	ocrNama := strings.ToUpper(strings.TrimSpace(ocrResult.NamaSiswa))
	// Blacklist protection agar kata "LULUS" tidak dianggap nama
	blacklistNama := []string{"LULUS", "SEKOLAH", "SKL", "SURAT", "KETERANGAN", "MADRASAH", "NEGERI"}
	isBlacklisted := false
	for _, b := range blacklistNama {
		if strings.Contains(ocrNama, b) {
			isBlacklisted = true
			break
		}
	}
	// [OCR Priority] Overwrite jika valid
	if !isBlacklisted && len(ocrNama) > 3 {
		finalNama = ocrResult.NamaSiswa
	}

	// NISN
	finalNISN := nisnForm
	regDigit := regexp.MustCompile(`[^0-9]`)
	ocrNISNClean := regDigit.ReplaceAllString(ocrResult.NISN, "")
	// [OCR Priority] Overwrite jika valid (>= 9 digit)
	if len(ocrNISNClean) >= 9 {
		finalNISN = ocrNISNClean
	}

	// TEMPAT LAHIR
	finalTempatLahir := tempatLahirForm
	// [OCR Priority] Overwrite jika ada isinya
	if ocrResult.TempatLahir != "" {
		finalTempatLahir = strings.TrimSpace(ocrResult.TempatLahir)
	}

	// TANGGAL LAHIR
	var finalTanggalLahir time.Time
	tglSource := c.PostForm("tanggal_lahir") // Default dari form
	// [OCR Priority] Jika OCR dapat tanggal, coba gunakan itu dulu
	if ocrResult.TanggalLahir != "" {
		tglSource = ocrResult.TanggalLahir
	}

	// Parsing (Mencoba parsing source yang dipilih)
	cleanDate := convertBulanIndoFuzzy(tglSource)
	parsedDate, errDate := helper.ParseTanggalLahir(cleanDate)

	if errDate == nil {
		finalTanggalLahir = parsedDate
	} else {
		// Fallback: Jika OCR gagal diparsing, coba balik lagi cek form user
		if formDate := c.PostForm("tanggal_lahir"); formDate != "" {
			if t, err := helper.ParseTanggalLahir(formDate); err == nil {
				finalTanggalLahir = t
			}
		}
	}

	// KELAS
	finalKelas := kelasForm
	// [OCR Priority] Overwrite jika OCR dapat kelas
	if ocrResult.Kelas != "" {
		finalKelas = ocrResult.Kelas
	}

	// TAHUN LULUS
	finalTahunLulus := tahunLulusForm
	masterTahunRegex := regexp.MustCompile(`^\d{4}-\d{4}$`)
	if ocrResult.TahunLulus != "" {
		ocrTahunLulus := strings.ReplaceAll(ocrResult.TahunLulus, "/", "-")
		// [OCR Priority] Overwrite jika format valid
		if masterTahunRegex.MatchString(ocrTahunLulus) {
			finalTahunLulus = ocrTahunLulus
		}
	}

	// KETERANGAN
	finalKeterangan := keteranganForm
	// [OCR Priority] Overwrite jika OCR ada isinya
	if ocrResult.Keterangan != "" {
		finalKeterangan = helper.NormalizeKeterangan(ocrResult.Keterangan)
	}

	// --- 7. VALIDASI AKHIR & PERSIAPAN ---

	// Fix umum: Hapus angka 1 di depan jika 11 digit (artefak barcode/garis tepi)
	if len(finalNISN) == 11 && strings.HasPrefix(finalNISN, "1") {
		finalNISN = finalNISN[1:]
	}

	finalNISN = strings.TrimSpace(finalNISN)
	if len(finalNISN) != 10 {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("NISN harus 10 digit. Terdeteksi: '%s'. Pastikan foto jelas.", finalNISN)})
		return
	}

	// Cek Duplikat
	var existing models.SKL
	if config.DB.Where("nisn = ?", finalNISN).First(&existing).RowsAffected > 0 {
		// PERUBAHAN DISINI: Menggunakan helper baru dengan status "GAGAL"
		helper.LogUploadFileSKL(batchID, fileHeader.Filename, "GAGAL", fmt.Sprintf("NISN %s sudah ada", finalNISN), userID, startTotal)

		c.JSON(http.StatusConflict, gin.H{
			"error": fmt.Sprintf("Data SKL dengan NISN %s sudah ada.", finalNISN),
		})
		return
	}

	if finalNama == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama siswa tidak terdeteksi. Silakan isi manual."})
		return
	}

	// Validasi Format Tahun Lulus
	if !masterTahunRegex.MatchString(finalTahunLulus) {
		// Jika format salah, berikan error (karena SKL wajib punya tahun ajar yang jelas)
		// Opsional: Bisa default ke tahun saat ini jika mau lebih longgar
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Format tahun lulus salah: '%s'. Gunakan YYYY-YYYY.", finalTahunLulus)})
		return
	}
	// Validasi Logika Tahun (Selisih 1 tahun)
	var y1, y2 int
	if n, err := fmt.Sscanf(finalTahunLulus, "%4d-%4d", &y1, &y2); err == nil && n == 2 {
		if y2 != y1+1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Tahun ajaran tidak valid (%s). Harus selisih 1 tahun.", finalTahunLulus)})
			return
		}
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
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file upload"})
		return
	}
	defer fileForDrive.Close()

	// 9. Siapkan Data Base
	data := models.SKL{
		NamaSiswa:    helper.SanitizeUTF8(strings.ToUpper(finalNama)),
		NISN:         helper.SanitizeUTF8(finalNISN),
		TempatLahir:  helper.SanitizeUTF8(helper.CapitalizeWords(finalTempatLahir)),
		TanggalLahir: finalTanggalLahir,
		Kelas:        helper.SanitizeUTF8(strings.ToUpper(finalKelas)),
		TahunLulus:   helper.SanitizeUTF8(finalTahunLulus),
		Keterangan:   helper.SanitizeUTF8(helper.NormalizeKeterangan(finalKeterangan)),
		NamaFile:     helper.SanitizeUTF8(namaFile),
		StorageType:  helper.SanitizeUTF8(storageType),
		UploadedBy:   userID,
		CreatedAt:    time.Now(),
	}

	targetFolder := config.GetEnv("DROPBOX_MAIN_FOLDER_SKL", "/Arsip SKL")

	uploadResult, err := helper.SafeUploadWithRollback(strings.ToUpper(storageType), fileForDrive, namaFile, targetFolder, func(uploadRes helper.UploadResult) error {
		data.LinkDrive = helper.SanitizeUTF8(uploadRes.Link)
		data.DriveFileID = helper.SanitizeUTF8(uploadRes.FileID)
		return config.DB.Create(&data).Error
	})

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal proses upload & simpan: " + err.Error()})
		return
	}


	// Tambahkan pencatatan log SUKSES
	helper.LogUploadFileSKL(batchID, fileHeader.Filename, "SUKSES", "SKL berhasil diupload dan disimpan", userID, startTotal)
	helper.LogAudit(c, "CREATE", "SKL", fmt.Sprintf("%d", data.ID), fmt.Sprintf("Upload SKL satuan: %s (NISN: %s)", data.NamaSiswa, data.NISN), data.NamaSiswa)

	c.JSON(http.StatusOK, gin.H{
		"message": "SKL berhasil diunggah",
		"file_id": uploadResult.FileID,
		"status":  "created",
		"data":    data,
	})
}
