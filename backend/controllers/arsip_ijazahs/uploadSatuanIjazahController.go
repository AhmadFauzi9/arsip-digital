package arsip_ijazahs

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
// Fitur ini dipertahankan untuk membersihkan tanggal yang mungkin typo dari Python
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
		// Replace whole word only agar aman
		re := regexp.MustCompile(`\b` + typo + `\b`)
		lower = re.ReplaceAllString(lower, fix)
	}

	// Normalisasi pemisah ke spasi untuk memudahkan split
	re := regexp.MustCompile(`[\s\-\.,]+`)
	normalizedStr := re.ReplaceAllString(lower, " ")

	parts := strings.Fields(normalizedStr)
	// Minimal harus ada tanggal, bulan, tahun (3 bagian)
	if len(parts) < 3 {
		return dateStr
	}

	// Mapping nama bulan ke angka
	monthMap := map[string]string{
		"januari": "01", "februari": "02", "maret": "03", "april": "04",
		"mei": "05", "juni": "06", "juli": "07", "agustus": "08",
		"september": "09", "oktober": "10", "november": "11", "desember": "12",
	}

	day := parts[0]
	monthStr := parts[1]
	year := parts[2]

	// Tambah 0 jika tanggal satuan (5 -> 05)
	if len(day) == 1 {
		day = "0" + day
	}

	if monthNum, ok := monthMap[monthStr]; ok {
		return fmt.Sprintf("%s/%s/%s", day, monthNum, year)
	}

	return dateStr
}

func UploadSatuanIjazah(c *gin.Context) {
	// Inisialisasi variabel untuk logging durasi dan ID batch
	startTotal := time.Now()
	batchID := "ijazah_" + time.Now().Format("20060102150405")

	// 1. Ambil User ID
	var userID uint
	if id, exists := c.Get("user_id"); exists {
		if parsedID, ok := id.(uint); ok {
			userID = parsedID
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Kesalahan internal server."})
			return
		}
	} else {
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

	// 3. Handling File Upload
	fileHeader, err := c.FormFile("file_ijazah")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File ijazah wajib diupload"})
		return
	}

	if !strings.HasSuffix(strings.ToLower(fileHeader.Filename), ".pdf") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File harus berformat PDF"})
		return
	}

	maxSizeMBStr := config.GetEnv("MAX_UPLOAD_SIZE_MB_FILE_IJAZAH", "2")
	maxSizeMB, _ := strconv.Atoi(maxSizeMBStr)
	if maxSizeMB == 0 {
		maxSizeMB = 2
	}

	if fileHeader.Size > int64(maxSizeMB)*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Ukuran file melebihi batas %dMB", maxSizeMB)})
		return
	}

	tempFilePath := filepath.Join(os.TempDir(), fmt.Sprintf("upload_%d_%s", time.Now().UnixNano(), fileHeader.Filename))
	if err := c.SaveUploadedFile(fileHeader, tempFilePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file sementara"})
		return
	}
	defer os.Remove(tempFilePath)

	if !helper.IsValidPDF(tempFilePath) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Isi file bukan PDF yang valid"})
		return
	}

	// --- 4. PROSES OCR (MODULAR PYTHON ENGINE) ---
	log.Println("⏳ [DEBUG] Memulai OCR Python Modular...")

	// ScanOCR mengembalikan Struct models.OCRResult
	ocrResult, err := helper.ScanOCR(tempFilePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses OCR: " + err.Error()})
		return
	}

	log.Printf("🔍 [DEBUG OCR] NISN:'%s' Nama:'%s' Jenjang:'%s'",
		ocrResult.NISN, ocrResult.NamaSiswa, ocrResult.JenjangPendidikan)

	// 5. Validasi Jenis Dokumen
	if ocrResult.JenjangPendidikan == "SKL" || ocrResult.JenjangPendidikan == "SKL_MTS" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File terdeteksi sebagai SKL (Surat Keterangan Lulus). Silakan upload di menu SKL."})
		return
	}

	// --- 6. PENGGABUNGAN DATA ---

	// NAMA
	finalNama := namaForm
	ocrNama := strings.ToUpper(strings.TrimSpace(ocrResult.NamaSiswa))
	blacklistNama := []string{"LULUS", "SEKOLAH", "IJAZAH", "AGAMA", "NEGERI", "MADRASAH"}
	isBlacklisted := false
	for _, b := range blacklistNama {
		if strings.Contains(ocrNama, b) {
			isBlacklisted = true
			break
		}
	}
	if !isBlacklisted && len(ocrNama) > 3 {
		finalNama = ocrResult.NamaSiswa
	}

	// NISN
	finalNISN := nisnForm
	regDigit := regexp.MustCompile(`[^0-9]`)
	ocrNISNClean := regDigit.ReplaceAllString(ocrResult.NISN, "")
	if len(ocrNISNClean) >= 9 {
		finalNISN = ocrNISNClean
	}

	// TEMPAT LAHIR
	finalTempatLahir := tempatLahirForm
	if ocrResult.TempatLahir != "" {
		finalTempatLahir = strings.TrimSpace(ocrResult.TempatLahir)
	}

	// TANGGAL LAHIR
	var finalTanggalLahir time.Time
	tglSource := c.PostForm("tanggal_lahir")
	if ocrResult.TanggalLahir != "" {
		tglSource = ocrResult.TanggalLahir
	}

	cleanDate := convertBulanIndoFuzzy(tglSource)
	parsedDate, errDate := helper.ParseTanggalLahir(cleanDate)

	if errDate == nil {
		finalTanggalLahir = parsedDate
	} else {
		if formDate := c.PostForm("tanggal_lahir"); formDate != "" {
			if t, err := helper.ParseTanggalLahir(formDate); err == nil {
				finalTanggalLahir = t
			}
		}
	}

	// KELAS
	finalKelas := kelasForm

	// TAHUN LULUS
	finalTahunLulus := tahunLulusForm
	if ocrResult.TahunLulus != "" {
		ocrTahunLulus := strings.ReplaceAll(ocrResult.TahunLulus, "/", "-")
		if regexp.MustCompile(`^\d{4}-\d{4}$`).MatchString(ocrTahunLulus) {
			finalTahunLulus = ocrTahunLulus
		}
	}

	// --- 7. VALIDASI AKHIR & PERSIAPAN DATA ---

	// Fix: Hapus angka 1 di depan jika terdeteksi 11 digit (artefak barcode umum)
	if len(finalNISN) == 11 && strings.HasPrefix(finalNISN, "1") {
		finalNISN = finalNISN[1:]
	}

	finalNISN = strings.TrimSpace(finalNISN)
	if len(finalNISN) != 10 {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("NISN wajib 10 digit. Terdeteksi: '%s'. Pastikan foto jelas.", finalNISN)})
		return
	}

	// Cek Duplikat NISN (termasuk data yang sudah masuk Trash / soft delete)
	if msg, found, err := CheckDuplicateNISNMessage(finalNISN, finalNama); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memeriksa duplikat NISN: " + err.Error()})
		return
	} else if found {
		helper.LogUploadFileIjazah(batchID, fileHeader.Filename, "GAGAL", msg, userID, startTotal)
		c.JSON(http.StatusConflict, gin.H{"error": msg})
		return
	}

	if finalNama == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama siswa tidak terdeteksi. Silakan isi manual."})
		return
	}

	// --- LOGIKA NO IJAZAH (NULLABLE) ---
	var finalNoIjazah *string                               // Default nil
	rawNoIjazah := strings.TrimSpace(ocrResult.NomorIjazah) // Ambil dari struct

	// Hanya proses jika ada isinya dan bukan strip
	if rawNoIjazah != "" && rawNoIjazah != "-" {
		sanitized := helper.SanitizeUTF8(rawNoIjazah)
		finalNoIjazah = &sanitized

		// Cek unik No Ijazah (termasuk data yang sudah masuk Trash / soft delete)
		if msg, found, err := CheckDuplicateNoIjazahMessage(sanitized, finalNama); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memeriksa duplikat Nomor Ijazah: " + err.Error()})
			return
		} else if found {
			helper.LogUploadFileIjazah(batchID, fileHeader.Filename, "GAGAL", msg, userID, startTotal)
			c.JSON(http.StatusConflict, gin.H{"error": msg})
			return
		}
	}

	// Nomor Keputusan (Fitur Baru)
	noKeputusan := helper.SanitizeUTF8(ocrResult.NomorKeputusan)

	namaFile := fmt.Sprintf("IJAZAH-%s-%s.pdf",
		strings.ReplaceAll(helper.SanitizeFileName(finalNama), " ", "_"),
		finalNISN)

	// 8. Upload Cloud
	fileForDrive, err := os.Open(tempFilePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file upload"})
		return
	}
	defer fileForDrive.Close()

	storageType := c.PostForm("storage_type")
	if storageType == "" {
		storageType = helper.GetCurrentStorageType()
	}
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// 9. Simpan Database
	cleanKelas := helper.SanitizeUTF8(strings.ToUpper(finalKelas))
	cleanTahunLulus := helper.SanitizeUTF8(finalTahunLulus)
	var kelasID *uint
	if mk := helper.EnsureMasterKelas(cleanKelas, cleanTahunLulus); mk != nil {
		kelasID = &mk.ID
	}

	data := models.ArsipIjazah{
		NamaSiswa:    helper.SanitizeUTF8(strings.ToUpper(finalNama)),
		NISN:         helper.SanitizeUTF8(finalNISN),
		TempatLahir:  helper.SanitizeUTF8(helper.CapitalizeWords(finalTempatLahir)),
		TanggalLahir: finalTanggalLahir,
		Kelas:        cleanKelas,
		KelasID:      kelasID,
		TahunLulus:   cleanTahunLulus,
		NoIjazah:     finalNoIjazah, // Pointer (*string)
		NoKeputusan:  noKeputusan,
		Keterangan:   helper.SanitizeUTF8(helper.CapitalizeWords(keteranganForm)),
		NamaFile:     helper.SanitizeUTF8(namaFile),
		StorageType:  helper.SanitizeUTF8(storageType),
		UploadedBy:   userID,
	}

	targetFolder := config.GetEnv("DROPBOX_MAIN_FOLDER", "/Arsip Ijazah")

	_, err = helper.SafeUploadWithRollback(storageType, fileForDrive, namaFile, targetFolder, func(uploadRes helper.UploadResult) error {
		data.LinkDrive = helper.SanitizeUTF8(uploadRes.Link)
		data.DriveFileID = helper.SanitizeUTF8(uploadRes.FileID)
		return config.DB.Create(&data).Error
	})

	if err != nil {
		// Tangani pesan error duplikat atau DB error
		dbErrText := err.Error()
		if friendly, ok := TryBuildFriendlyDuplicateMessageFromDBErr(err, finalNama); ok {
			helper.LogUploadFileIjazah(batchID, fileHeader.Filename, "GAGAL", friendly, userID, startTotal)
			c.JSON(http.StatusConflict, gin.H{"error": friendly})
			return
		}
		helper.LogUploadFileIjazah(batchID, fileHeader.Filename, "GAGAL", dbErrText, userID, startTotal)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal proses upload & simpan: " + dbErrText})
		return
	}

	// Option A: Single upload dicatat ke LogUploadFileIjazah
	helper.LogUploadFileIjazah(batchID, fileHeader.Filename, "SUKSES", "Berhasil diupload dan disimpan", userID, startTotal)
	helper.LogAudit(c, "CREATE", "IJAZAH", fmt.Sprintf("%d", data.ID), fmt.Sprintf("Upload Ijazah satuan: %s (NISN: %s)", data.NamaSiswa, data.NISN), data.NamaSiswa)
	if uid, exists := c.Get("user_id"); exists {
		helper.LogRiwayatUpload(data, helper.ToUint(uid))
	} else {
		helper.LogRiwayatUpload(data, userID)
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Berhasil mengunggah dan menyimpan ijazah",
		"data":    data,
	})
}
