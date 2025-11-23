// backend/controllers/uploadSatuanIjazahController.go
package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	Controllers "arsip-digital/backend/controllers"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"encoding/json"
	"fmt"
	"log"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

// Inisialisasi variabel lingkungan di awal package ini juga sebagai praktik yang baik
func init() {
	if err := godotenv.Load(); err != nil {
		log.Println("WARNING: .env file not found in controllers package. Assuming environment variables are set externally.")
	}
}

func UploadSatuanIjazah(c *gin.Context) {
	now := time.Now()
	batchID := "ijazah_" + time.Now().Format("20060102150405")

	var fileHeader *multipart.FileHeader
	var fileNameSafe string = "(belum terdeteksi)"

	fh, err := c.FormFile("file_ijazah")
	if err == nil && fh != nil {
		fileHeader = fh
		fileNameSafe = fh.Filename
	}

	var userID uint
	if id, exists := c.Get("user_id"); exists {
		if parsedID, ok := id.(uint); ok {
			userID = parsedID
		} else {
			// Ini seharusnya tidak terjadi jika middleware sudah benar
			log.Printf("WARNING: Tipe user_id di konteks tidak uint: %T, nilai: %v", id, id)
			helper.LogGagalUpload(batchID, fileNameSafe, "ID pengguna tidak valid", userID, now)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Kesalahan internal server: ID pengguna tidak valid."})
			c.Abort()
			return
		}
	} else {
		helper.LogGagalUpload(batchID, fileNameSafe, "ID pengguna tidak ditemukan di konteks", userID, now)
		// Ini juga seharusnya tidak terjadi jika middleware sudah berhasil
		c.JSON(http.StatusUnauthorized, gin.H{"error": "ID pengguna tidak ditemukan di konteks. Autentikasi gagal."})
		c.Abort()
		return
	}

	// Ambil input form
	namaForm := c.PostForm("nama")
	nisnForm := c.PostForm("nisn")
	tempatLahirForm := c.PostForm("tempat_lahir")
	tanggalLahirStrForm := c.PostForm("tanggal_lahir")
	kelasForm := c.PostForm("kelas")
	tahunLulusForm := c.PostForm("tahun_lulus")
	keteranganForm := helper.NormalizeKeterangan(c.PostForm("keterangan"))

	// Default keterangan → "-"
	if keteranganForm == "" {
		keteranganForm = "-"
	}

	// Validasi tanggal lahir dari form (tetap penting sebagai fallback)
	tanggalLahirParsedForm, err := helper.ParseTanggalLahir(tanggalLahirStrForm)
	if err != nil {
		helper.LogGagalUpload(batchID, fileNameSafe, "Format tanggal lahir tidak valid", userID, now)
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal lahir tidak valid. Gunakan dd/mm/yyyy"})
		return
	}

	// --- 1. Periksa apakah NISN sudah ada di database SEBELUM memproses file ---
	var existingIjazah models.ArsipIjazah
	tx := config.DB.Where("nisn = ?", nisnForm).First(&existingIjazah)

	// Cek apakah ada flag force_update dari request (misal dari frontend setelah konfirmasi)
	forceUpdateStr := c.Query("force_update")
	forceUpdate, _ := strconv.ParseBool(forceUpdateStr)

	if tx.RowsAffected > 0 {
		if !forceUpdate {
			helper.LogGagalUpload(batchID, fileHeader.Filename, fmt.Sprintf("NISN %s sudah ada di database", nisnForm), userID, now)
			// Jika NISN sudah ada dan tidak ada flag force_update, minta konfirmasi
			c.JSON(http.StatusConflict, gin.H{
				"error":           "NISN sudah ada. Apakah Anda ingin menghapus file dan memperbarui data?",
				"nisn_exist":      true,
				"nisn":            nisnForm,
				"is_force_update": forceUpdate,
			})
			return // Hentikan proses di sini, tunggu konfirmasi dari frontend
		}
		// Jika forceUpdate true, lanjutkan untuk memperbarui (hapus file lama, upload baru)
		log.Printf("INFO: NISN %s sudah ada, melanjutkan dengan force_update.", nisnForm)
	}

	// Ambil file PDF ijazah
	fileHeader, err = c.FormFile("file_ijazah")
	if err != nil {
		helper.LogGagalUpload(batchID, fileNameSafe, "File ijazah tidak ditemukan", userID, now)
		c.JSON(http.StatusBadRequest, gin.H{"error": "File ijazah tidak ditemukan"})
		return
	}

	// Validasi ekstensi PDF
	if !strings.HasSuffix(strings.ToLower(fileHeader.Filename), ".pdf") {
		helper.LogGagalUpload(batchID, fileNameSafe, "File bukan PDF", userID, now)
		c.JSON(http.StatusBadRequest, gin.H{"error": "File harus berformat PDF"})
		return
	}

	// --- Validasi ukuran file berdasarkan .env ---
	maxSizeMBStr := config.GetEnv("MAX_UPLOAD_SIZE_MB_FILE_IJAZAH", "2")
	maxSizeMB, err := strconv.Atoi(maxSizeMBStr)
	if err != nil {
		reason := fmt.Sprintf("Ukuran file melebihi batas %dMB", maxSizeMB)
		helper.LogGagalUpload(batchID, fileNameSafe, reason, userID, now)
		c.JSON(http.StatusInternalServerError, gin.H{"error": reason})
		return
	}
	if fileHeader.Size > int64(maxSizeMB)*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": fmt.Sprintf("Ukuran file melebihi batas %dMB", maxSizeMB),
		})
		return
	}

	// --- Simpan file yang diunggah ke lokasi sementara untuk di-OCR ---
	tempFilePath := filepath.Join(os.TempDir(), fileHeader.Filename)
	if err := c.SaveUploadedFile(fileHeader, tempFilePath); err != nil {
		helper.LogGagalUpload(batchID, fileNameSafe, "Gagal menyimpan file sementara", userID, now)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file sementara untuk OCR"})
		log.Printf("[ERROR] Gagal menyimpan file sementara untuk OCR: %v\n", err)
		return
	}
	defer os.Remove(tempFilePath) // Pastikan file sementara dihapus setelah fungsi selesai

	// Validasi isi file benar-benar PDF
	if !helper.IsValidPDF(tempFilePath) {
		helper.LogGagalUpload(batchID, fileNameSafe, "Isi file bukan PDF valid", userID, now)
		c.JSON(http.StatusBadRequest, gin.H{"error": "Isi file bukan PDF yang valid"})
		return
	}

	// --- OCR ---
	outputOCR, err := helper.ScanOCR(tempFilePath)
	log.Println("DEBUG OCR RAW:", outputOCR) // ✅ Tambahkan log OCR RAW

	var ocrData map[string]string
	if err != nil {
		helper.LogGagalUpload(batchID, fileNameSafe, "Gagal menjalankan OCR: "+err.Error(), userID, now)
		log.Printf("WARNING: OCR gagal untuk upload satuan: %v. Menggunakan data dari form.", err)
		ocrData = make(map[string]string)
	} else {
		if err := json.Unmarshal([]byte(outputOCR), &ocrData); err != nil {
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
	finalKeterangan := keteranganForm

	if finalNama == "" || finalNama == "Â" && len([]rune(finalNama)) <= 3 {
		log.Println("WARNING: Nama dari OCR tidak valid, fallback ke nama dari form")
		finalNama = namaForm
	}

	// ✅ Fallback NISN manual
	nisnOCR := strings.TrimSpace(ocrData["nisn"])
	if nisnOCR == "" {
		nisnOCR = helper.ExtractNISNFromText(outputOCR)
	}
	if nisnOCR != "" {
		finalNISN = nisnOCR
	}
	log.Println("INFO: NISN dari hasil OCR (final):", finalNISN)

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
		matchOCR := Controllers.MasterTahunRegex.MatchString(ocrTahunLulus)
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
	finalMatch := Controllers.MasterTahunRegex.MatchString(finalTahunLulus)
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

	noKeputusan := ocrData["no_keputusan"]
	if noKeputusan == "" {
		log.Println("WARNING: Nomor keputusan tidak ditemukan dalam hasil OCR.")
	}

	namaFile := fmt.Sprintf("IJAZAH-%s-%s.pdf",
		strings.ReplaceAll(helper.SanitizeFileName(finalNama), " ", "_"),
		finalNISN)

	noIjazah := ocrData["no_ijazah"]
	if noIjazah == "" {
		noIjazah = "-"
		log.Println("INFO: Nomor ijazah kosong, diset default '-'.")
	} else {
		noIjazah = helper.SanitizeUTF8(noIjazah)
	}

	if noIjazah != "-" {
		var existing models.ArsipIjazah
		txNoIjazah := config.DB.Where("no_ijazah = ?", noIjazah).First(&existing)
		if txNoIjazah.RowsAffected > 0 && !forceUpdate {
			log.Printf("WARNING: Nomor ijazah %s sudah ada di database.", noIjazah)
			helper.LogGagalUpload(batchID, fileHeader.Filename, "Nomor ijazah sudah digunakan", userID, now)
			c.JSON(http.StatusConflict, gin.H{
				"error":     "Nomor ijazah sudah digunakan.",
				"no_ijazah": noIjazah,
				"exists":    true,
			})
			return
		}
	}

	// --- Buka ulang file sementara untuk upload ---
	fileForDrive, err := os.Open(tempFilePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka ulang file untuk upload"})
		log.Printf("[ERROR] Gagal membuka ulang file sementara untuk upload: %v\n", err)
		return
	}
	defer fileForDrive.Close()

	// Jika update (force), hapus file lama terlebih dulu (panggil helper generik)
	if tx.RowsAffected > 0 && existingIjazah.DriveFileID != "" {
		log.Printf("INFO: Menghapus file lama (%s) dari penyimpanan: %s", existingIjazah.DriveFileID, existingIjazah.StorageType)
		_ = helper.DeleteFile(existingIjazah.StorageType, existingIjazah.DriveFileID)
	}

	// Prioritas storage type:
	// 1. Ambil dari frontend (c.PostForm("storage_type"))
	// 2. Kalau kosong, ambil dari setting backend via helper.GetCurrentStorageType()
	// 3. Kalau masih kosong, pakai .env (DEFAULT_STORAGE_TYPE)
	storageType := c.PostForm("storage_type")
	if storageType == "" {
		storageType = helper.GetCurrentStorageType()
	}
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// Upload file ke storage yang dipilih
	uploadResult, err := helper.UploadFile(storageType, fileForDrive, namaFile, "")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal upload file: " + err.Error()})
		return
	}

	// Bangun data model yang akan disimpan
	data := models.ArsipIjazah{
		NamaSiswa:    helper.SanitizeUTF8(strings.ToUpper(finalNama)),
		NISN:         helper.SanitizeUTF8(finalNISN),
		TempatLahir:  helper.SanitizeUTF8(helper.CapitalizeWords(finalTempatLahir)),
		TanggalLahir: finalTanggalLahir,
		Kelas:        helper.SanitizeUTF8(strings.ToUpper(finalKelas)),
		TahunLulus:   helper.SanitizeUTF8(finalTahunLulus),
		NoIjazah:     helper.SanitizeUTF8(noIjazah),
		NoKeputusan:  helper.SanitizeUTF8(noKeputusan),
		Keterangan:   helper.SanitizeUTF8(helper.CapitalizeWords(finalKeterangan)),
		NamaFile:     helper.SanitizeUTF8(namaFile),
		LinkDrive:    helper.SanitizeUTF8(uploadResult.Link),
		DriveFileID:  helper.SanitizeUTF8(uploadResult.FileID),
		StorageType:  helper.SanitizeUTF8(storageType),
		UploadedBy:   userID,
	}

	var dbErr error
	if tx.RowsAffected > 0 {
		dbErr = config.DB.Model(&existingIjazah).Updates(data).Error
	} else {
		dbErr = config.DB.Create(&data).Error
	}

	if dbErr != nil {
		helper.LogGagalUpload(batchID, fileNameSafe, "DB Error: "+dbErr.Error(), userID, now)
		// Jika gagal menyimpan ke database, lakukan cleanup: hapus file dari storage
		_ = helper.DeleteFile(storageType, uploadResult.FileID)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data ke database: " + dbErr.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":    "Berhasil mengunggah dan menyimpan ijazah",
		"link_drive": uploadResult.Link,
		"file_id":    uploadResult.FileID,
		"status":     "updated_or_created",
		"data":       data,
	})
}
