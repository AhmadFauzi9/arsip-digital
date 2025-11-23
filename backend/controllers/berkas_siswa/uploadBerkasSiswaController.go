// FILE: backend/controllers/berkas_siswa/uploadBerkasSiswaController.go
package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"context"
	"fmt"
	_ "image/jpeg" // Import untuk inisialisasi decoder JPEG
	_ "image/png"  // Import untuk inisialisasi decoder PNG
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"runtime/debug"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin" // Pustaka PDF baru
	"github.com/google/uuid"   // Import UUID
	"github.com/xuri/excelize/v2"
	"gorm.io/gorm"
)

// Digunakan untuk Upload Satuan
type UploadBerkasSiswaInput struct {
	Induk            string `form:"induk"`
	NISN             string `form:"nisn" binding:"required"`
	NamaSiswa        string `form:"nama_siswa" binding:"required"`
	Kelas            string `form:"kelas" binding:"required"`
	TahunAjaran      string `form:"tahun_ajaran" binding:"required"`
	BerkasIjazah     string `form:"berkas_ijazah"`
	BerkasKK         string `form:"berkas_kk"`
	Keterangan       string `form:"keterangan"`
	StorageType      string `form:"storage_type"`
	ConfirmOverwrite bool   `form:"confirm_overwrite"`
}

// Helper untuk memproses upload satu file (Diperbarui dengan Validasi Keamanan dan Konversi)
func processFileUpload(c *gin.Context, storageType string, nisn string, namaSiswa string, kelas string, tipeFile string, fileHeader *multipart.FileHeader, fullFolder string) (helper.UploadResult, error) {
	if fileHeader == nil {
		return helper.UploadResult{}, nil
	}

	originalFilename := fileHeader.Filename
	extension := strings.ToLower(filepath.Ext(originalFilename))

	// 🔒 KEAMANAN 1: Batasi Ukuran File (Ambil dari .env)
	maxSizeMB := config.GetEnv("MAX_UPLOAD_SIZE_MB_BERKAS_SISWA", "1") // Default 1MB jika tidak ada di .env
	maxSizeMBInt, err := strconv.Atoi(maxSizeMB)
	if err != nil {
		maxSizeMBInt = 1 // Default ke 1MB jika ada error
	}
	// PERBAIKAN 1: Konversi MaxFileSize ke int64 untuk mencocokkan tipe fileHeader.Size
	MaxFileSize := int64(maxSizeMBInt) << 20 // Konversi MB ke Bytes

	if fileHeader.Size > MaxFileSize {
		return helper.UploadResult{}, fmt.Errorf("ukuran file %s melebihi batas (Max %dMB)", originalFilename, maxSizeMBInt)
	}

	// 🔒 KEAMANAN 2: Validasi Tipe File
	var isImage bool
	var finalExtension string

	switch extension {
	case ".pdf":
		finalExtension = ".pdf"
	case ".jpg", ".jpeg", ".png": // Format gambar yang didukung
		isImage = true
		finalExtension = ".pdf" // Hasil konversi selalu PDF
	default:
		return helper.UploadResult{}, fmt.Errorf("tipe file %s tidak didukung. Hanya PDF, JPG, atau PNG yang diterima", extension)
	}

	// 🎯 Gunakan interface io.Reader saja.
	var fileToUpload io.Reader
	var tempFilePath string

	// 💡 KONVERSI OTOMATIS: Jika file adalah gambar, konversi ke PDF.
	if isImage {
		// Buka file header untuk mendapatkan io.Reader
		originalFile, err := fileHeader.Open()
		if err != nil {
			return helper.UploadResult{}, fmt.Errorf("gagal membuka file gambar asli: %w", err)
		}
		defer originalFile.Close()

		// PERBAIKAN 2: Gunakan = bukan := untuk variabel yang sudah dideklarasikan
		tempFilePath, err = helper.ConvertImageToPDF(originalFile, originalFilename)
		if err != nil {
			return helper.UploadResult{}, fmt.Errorf("gagal konversi gambar ke PDF: %w", err)
		}

		// Buka file PDF sementara (*os.File)
		fileOpened, err := os.Open(tempFilePath)
		if err != nil {
			return helper.UploadResult{}, fmt.Errorf("gagal membuka file PDF sementara: %w", err)
		}

		fileToUpload = fileOpened // *os.File memenuhi io.Reader

		// ✅ Tutup file PDF sementara yang kita buat
		defer fileOpened.Close()
		// 🌟 Penting: Hapus file PDF sementara setelah selesai diunggah
		defer os.Remove(tempFilePath)
	} else {
		// Jika PDF, buka file aslinya (multipart.File, yang memenuhi io.Reader)
		fileOpened, err := fileHeader.Open()
		if err != nil {
			return helper.UploadResult{}, fmt.Errorf("gagal membuka file %s: %w", tipeFile, err)
		}

		fileToUpload = fileOpened // multipart.File memenuhi io.Reader
		// 🛑 JANGAN TUTUP stream fileOpened (multipart.File) di sini, ini yang menyebabkan Error 500!
	}

	// 🚀 Lakukan Sanitasi dan Ubah Nama File
	namaSiswaSanitized := helper.SanitizeFileName(strings.ReplaceAll(namaSiswa, " ", "_"))
	kelasSanitized := helper.SanitizeFileName(strings.ReplaceAll(kelas, " ", "_"))

	// Format nama file baru: BERKAS_TIPEFILE_NAMASISWA_KELAS.pdf
	newFilename := fmt.Sprintf("BERKAS_%s_%s_%s%s", strings.ToUpper(tipeFile), namaSiswaSanitized, kelasSanitized, finalExtension)

	fileName := newFilename

	// Kirim file (Reader) yang sudah divalidasi/dikonversi
	uploadResult, err := helper.UploadFile(storageType, fileToUpload, fileName, fullFolder)
	if err != nil {
		return helper.UploadResult{}, fmt.Errorf("gagal mengunggah file %s: %w", tipeFile, err)
	}

	return uploadResult, nil
}

// GetUploadStatus mengecek status proses upload konversi berdasarkan job_id
func GetUploadStatus(c *gin.Context) {
	jobID := c.Param("job_id")
	if jobID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "job_id diperlukan"})
		return
	}

	// Ambil semua data (status, error, pdf_url, dll) dari Redis Hash
	ctx := context.Background()
	statusData, err := config.RedisClient.HGetAll(ctx, "job:"+jobID).Result()

	if err != nil || len(statusData) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Job tidak ditemukan atau sudah kadaluarsa"})
		return
	}

	c.JSON(http.StatusOK, statusData)
}

// ========= Helper kecil =========
func ternaryStr(cond bool, a, b string) string {
	if cond {
		return a
	}
	return b
}

// PERBAIKAN: Pindahkan fungsi helper ke luar fungsi UploadBatchBerkasSiswa
// Helper function untuk mengecek prefix
func startsWithAnyPrefix(s string, prefixes []string) bool {
	for _, prefix := range prefixes {
		if strings.HasPrefix(s, prefix) {
			return true
		}
	}
	return false
}

// ✅ UploadBatchBerkasSiswaController (Diperbarui dengan validasi berdasarkan tingkat)
func UploadBatchBerkasSiswa(c *gin.Context) {
	fileHeader, err := c.FormFile("excel")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File Excel wajib diunggah."})
		return
	}

	if fileHeader == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File Excel tidak ditemukan."})
		return
	}

	// Validasi ekstensi
	ext := strings.ToLower(filepath.Ext(fileHeader.Filename))
	if ext != ".xlsx" && ext != ".xls" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format file tidak valid. Harus .xlsx atau .xls"})
		return
	}

	// Buka file
	file, err := fileHeader.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file Excel: " + err.Error()})
		return
	}
	defer file.Close()

	// Load Excel pakai excelize
	xl, err := excelize.OpenReader(file)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membaca isi file Excel: " + err.Error()})
		return
	}

	// Ambil semua sheet
	sheets := xl.GetSheetList()
	if len(sheets) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File Excel tidak memiliki sheet yang valid."})
		return
	}

	// Ambil sheet pertama yang valid
	sheetName := sheets[0]

	rows, err := xl.GetRows(sheetName)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membaca baris Excel: " + err.Error()})
		return
	}

	if len(rows) < 2 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File Excel kosong atau tidak memiliki data siswa."})
		return
	}

	userID, _ := c.Get("user_id")

	sukses := []string{}
	gagal := []string{}
	duplikasi := []string{}

	// Struktur untuk menyimpan detail kegagalan
	type DetailGagal struct {
		Baris  int
		Induk  string
		NISN   string
		Nama   string
		Alasan string
	}

	detailGagal := []DetailGagal{}

	// --- AMBIL DAN VALIDASI TINGKAT DARI FRONTEND ---
	tingkat := c.PostForm("tingkat")
	if tingkat == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Parameter 'tingkat' wajib dikirim dari frontend."})
		return
	}

	// Gunakan slice untuk menampung semua prefix yang valid
	var expectedPrefixes []string
	switch tingkat {
	case "kelas_7":
		expectedPrefixes = []string{"VII", "7"}
	case "kelas_8":
		expectedPrefixes = []string{"VIII", "8"}
	case "kelas_9":
		expectedPrefixes = []string{"IX", "9"}
	case "kelas_10":
		expectedPrefixes = []string{"X", "10"}
	case "kelas_11":
		expectedPrefixes = []string{"XI", "11"}
	case "kelas_12":
		expectedPrefixes = []string{"XII", "12"}
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Parameter 'tingkat' tidak valid."})
		return
	}

	// --- PERUBAHAN BESAR: OPTIMALISASI DATABASE ---
	// 1. Ambil SEMUA induk dan nisn yang sudah ada SEKALI sebelum loop dimulai
	fmt.Println("Memulai proses upload batch: Mengambil data duplikat dari database...")
	var existingRecords []models.BerkasSiswa
	// Hanya ambil kolom yang diperlukan untuk menghemat memori dan bandwidth
	if err := config.DB.Select("induk", "nisn").Find(&existingRecords).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data duplikat dari database: " + err.Error()})
		return
	}
	fmt.Printf("Selesai mengambil %d data duplikat dari database.\n", len(existingRecords))

	// 2. Buat map untuk pencarian yang sangat cepat (O(1)) di memori
	existingInduks := make(map[string]bool)
	existingNisns := make(map[string]bool)
	for _, record := range existingRecords {
		if record.Induk != "" {
			existingInduks[record.Induk] = true
		}
		if record.NISN != "" {
			existingNisns[record.NISN] = true
		}
	}
	// --- SELESAI PERUBAHAN BESAR ---

	for i, row := range rows[1:] { // Lewati header (baris 0)
		barisActive := i + 2 // Baris aktual di Excel (dimulai dari 2 karena header di baris 1)

		if len(row) < 5 {
			alasan := "kolom tidak lengkap"
			gagal = append(gagal, fmt.Sprintf("Baris %d: %s", barisActive, alasan))
			detailGagal = append(detailGagal, DetailGagal{Baris: barisActive, Alasan: alasan})
			continue
		}

		induk := helper.SanitizeUTF8(strings.TrimSpace(row[0]))
		nisn := helper.SanitizeUTF8(strings.TrimSpace(row[1]))
		nama := helper.SanitizeUTF8(strings.ToUpper(strings.TrimSpace(row[2])))
		kelas := helper.SanitizeUTF8(strings.ToUpper(strings.TrimSpace(row[3])))
		tahun := helper.SanitizeUTF8(strings.TrimSpace(row[4]))

		// Cek field wajib
		var alasanGagal string
		if nisn == "" {
			alasanGagal = "NISN kosong"
		} else if nama == "" {
			alasanGagal = "Nama kosong"
		} else if kelas == "" {
			alasanGagal = "Kelas kosong"
		} else if tahun == "" {
			alasanGagal = "Tahun ajaran kosong"
		}

		if alasanGagal != "" {
			gagal = append(gagal, fmt.Sprintf("Baris %d: %s", barisActive, alasanGagal))
			detailGagal = append(detailGagal, DetailGagal{Baris: barisActive, Induk: induk, NISN: nisn, Nama: nama, Alasan: alasanGagal})
			continue
		}

		// VALIDASI KELAS SESUAI TINGKAT
		if !startsWithAnyPrefix(kelas, expectedPrefixes) {
			alasan := fmt.Sprintf("Kelas '%s' tidak sesuai. Untuk upload %s, kelas harus dimulai dengan salah satu dari: '%s'.", kelas, tingkat, strings.Join(expectedPrefixes, "', '"))
			gagal = append(gagal, fmt.Sprintf("Baris %d: %s", barisActive, alasan))
			detailGagal = append(detailGagal, DetailGagal{Baris: barisActive, Induk: induk, NISN: nisn, Nama: nama, Alasan: alasan})
			continue
		}

		// --- PERUBAHAN: VALIDASI DUPLIKASI MENGGUNAKAN MAP (jauh lebih efisien) ---
		if existingInduks[induk] {
			duplikasi = append(duplikasi, fmt.Sprintf("Baris %d: Data dengan nomor induk '%s' sudah ada di database", barisActive, induk))
			continue
		}

		if existingNisns[nisn] {
			duplikasi = append(duplikasi, fmt.Sprintf("Baris %d: Data dengan NISN '%s' sudah ada di database", barisActive, nisn))
			continue
		}
		// --- SELESAI PERUBAHAN ---

		// Default value
		storageType := config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")

		data := models.BerkasSiswa{
			Induk:       induk,
			NISN:        nisn,
			NamaSiswa:   nama,
			Kelas:       kelas,
			TahunAjaran: tahun,
			Keterangan:  "Kurang Ijazah & KK",
			StorageType: storageType,
			UploadedBy:  userID.(uint),
		}

		// Kapitalisasi Keterangan
		data.Keterangan = helper.CapitalizeWords(data.Keterangan)

		// Insert baru
		err = config.DB.Create(&data).Error

		if err != nil {
			alasan := fmt.Sprintf("gagal simpan ke DB (%v)", err)
			gagal = append(gagal, fmt.Sprintf("Baris %d: %s", barisActive, alasan))
			detailGagal = append(detailGagal, DetailGagal{Baris: barisActive, Induk: induk, NISN: nisn, Nama: nama, Alasan: alasan})
		} else {
			sukses = append(sukses, fmt.Sprintf("%s - %s", nisn, nama))
		}
	}

	// Buat ringkasan detail kegagalan
	var detailGagalStr string
	if len(detailGagal) > 0 {
		detailGagalStr = "\n\nDetail Kegagalan:\n"
		for _, dg := range detailGagal {
			detailGagalStr += fmt.Sprintf("• Baris %d: %s", dg.Baris, dg.Alasan)
			if dg.Induk != "" {
				detailGagalStr += fmt.Sprintf(" (Induk: %s", dg.Induk)
				if dg.NISN != "" {
					detailGagalStr += fmt.Sprintf(", NISN: %s", dg.NISN)
				}
				if dg.Nama != "" {
					detailGagalStr += fmt.Sprintf(", Nama: %s", dg.Nama)
				}
				detailGagalStr += ")"
			}
			detailGagalStr += "\n"
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message":     fmt.Sprintf("Proses upload selesai.\n➜ Sukses: %d,\n➜ Gagal: %d,\n➜ Duplikasi: %d%s", len(sukses), len(gagal), len(duplikasi), detailGagalStr),
		"sukses":      sukses,
		"gagal":       gagal,
		"duplikasi":   duplikasi,
		"detailGagal": detailGagal,
	})
}

// 🚀 UploadSatuanBerkasSiswa: Versi Asinkron dengan Status Polling
func UploadSatuanBerkasSiswa(c *gin.Context) {
	// =======================
	// 1. GLOBAL PANIC RECOVER
	// =======================
	defer func() {
		if r := recover(); r != nil {
			fmt.Printf("[PANIC] UploadSatuanBerkasSiswa recovered: %v\n%s\n", r, string(debug.Stack()))
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
				"error":   "Internal server error (panic)",
				"details": fmt.Sprintf("%v", r),
			})
		}
	}()

	// ===============================================================================
	// 2. BIND FORM DATA
	// ===============================================================================
	var input UploadBerkasSiswaInput
	if err := c.ShouldBind(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input data tidak valid: " + err.Error()})
		return
	}

	fileIjazah, _ := c.FormFile("file_ijazah")
	fileKK, _ := c.FormFile("file_kk")

	if fileIjazah == nil && fileKK == nil {
		id := c.Param("id")
		var check models.BerkasSiswa
		tx := config.DB.Unscoped().Where("id = ?", id).First(&check)
		if tx.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Minimal unggah satu file (Ijazah/KK)"})
			return
		} else if tx.Error != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": tx.Error.Error()})
			return
		}
	}

	// ===============================================================================
	// 3. SAFE USER ID
	// ===============================================================================
	userRaw, ok := c.Get("user_id")
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User tidak ditemukan (belum login)."})
		return
	}

	var uploader uint
	switch v := userRaw.(type) {
	case uint:
		uploader = v
	case int:
		uploader = uint(v)
	case int64:
		uploader = uint(v)
	case float64:
		uploader = uint(v)
	case string:
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Format user_id tidak valid."})
		return
	default:
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Format user_id tidak valid."})
		return
	}

	// ===============================================================================
	// 4. STORAGE TYPE
	// ===============================================================================
	storageType := strings.ToUpper(strings.TrimSpace(input.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// ===============================================================================
	// 5. FETCH EXISTING RECORD (BY ID or NISN)
	// ===============================================================================
	id := c.Param("id")
	var existing models.BerkasSiswa

	tx := config.DB.Unscoped().Where("id = ?", id).First(&existing)
	if tx.Error != nil {
		if tx.Error == gorm.ErrRecordNotFound {
			tx2 := config.DB.Unscoped().Where("nisn = ?", helper.SanitizeUTF8(input.NISN)).First(&existing)
			if tx2.Error != nil && tx2.Error != gorm.ErrRecordNotFound {
				c.JSON(http.StatusInternalServerError, gin.H{"error": tx2.Error.Error()})
				return
			}
		} else {
			c.JSON(http.StatusInternalServerError, gin.H{"error": tx.Error.Error()})
			return
		}
	}

	// ===============================================================================
	// 6. VALIDASI DUPLIKASI BERDASARKAN INDUK (UNTUK CREATE DAN UPDATE)
	// ===============================================================================
	indukSanitized := helper.SanitizeUTF8(input.Induk)

	// Cek apakah data dengan nomor induk yang sama sudah ada
	var duplicateInduk models.BerkasSiswa
	query := config.DB.Unscoped().Where("induk = ?", indukSanitized)

	// Jika ini adalah operasi update (ada id), kita perlu mengecualikan record ini dari pengecekan
	if id != "" {
		query = query.Where("id != ?", id)
	}

	if err := query.First(&duplicateInduk).Error; err == nil {
		// Data dengan nomor induk yang sama sudah ada di record lain
		c.JSON(http.StatusConflict, gin.H{
			"error": fmt.Sprintf("Konflik: Nomor induk '%s' sudah digunakan oleh siswa '%s'.", indukSanitized, duplicateInduk.NamaSiswa),
		})
		return
	} else if err != gorm.ErrRecordNotFound {
		// Terjadi error lain saat query
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memeriksa duplikasi nomor induk: " + err.Error()})
		return
	}

	// ===============================================================================
	// 7. KONFIRMASI OVERWRITE
	// ===============================================================================
	needsIjazahConfirm := fileIjazah != nil && existing.DriveFileIDIjazah != ""
	needsKKConfirm := fileKK != nil && existing.DriveFileIDKK != ""

	if (needsIjazahConfirm || needsKKConfirm) && !input.ConfirmOverwrite {
		msg := "File sudah ada."
		if needsIjazahConfirm && needsKKConfirm {
			msg = "File Ijazah dan KK sudah ada. Apakah anda ingin menimpa? Berkas tidak dapat dipulihkan"
		} else if needsIjazahConfirm {
			msg = "File Ijazah sudah ada. Apakah anda ingin menimpa? Berkas tidak dapat dipulihkan"
		} else if needsKKConfirm {
			msg = "File KK sudah ada. Apakah anda ingin menimpa? Berkas tidak dapat dipulihkan"
		}

		c.JSON(http.StatusConflict, gin.H{
			"message":           msg,
			"confirm_overwrite": true,
		})
		return
	}

	// ===============================================================================
	// 8. DELETE FILE LAMA JIKA CONFIRMED
	// ===============================================================================
	if input.ConfirmOverwrite {
		if needsIjazahConfirm {
			_ = helper.DeleteFile(storageType, existing.DriveFileIDIjazah)
			existing.DriveFileIDIjazah = ""
		}
		if needsKKConfirm {
			_ = helper.DeleteFile(storageType, existing.DriveFileIDKK)
			existing.DriveFileIDKK = ""
		}
	}

	// ===============================================================================
	// 9. PASTIKAN FOLDER DROPBOX
	// ===============================================================================
	mainFolder := config.GetEnv("DROPBOX_MAIN_FOLDER_BERKAS", "/Arsip Berkas Siswa")
	kelasFolder := fmt.Sprintf("Berkas Siswa %s %s", strings.ToUpper(input.Kelas), input.TahunAjaran)
	fullFolder := filepath.Join(mainFolder, kelasFolder)

	if storageType == "DROPBOX" {
		if err := helper.PastikanFolderDropbox(fullFolder); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
	}

	// ===============================================================================
	// 10. LOGIKA ASINKRON
	// ===============================================================================

	// 1. Buat Job ID unik
	jobID := uuid.New().String()

	// 2. Simpan status awal ke Redis
	ctx := context.Background()
	config.RedisClient.HSet(ctx, "job:"+jobID, "status", "processing")
	config.RedisClient.Expire(ctx, "job:"+jobID, 10*time.Minute) // TTL 10 menit

	// 3. Jalankan proses upload di goroutine terpisah
	go func() {
		// --- SELURUH LOGIKA PEMROSESAN YANG LAMA DIMASUKKAN KE SINI ---
		var resIjazah helper.UploadResult
		var resKK helper.UploadResult
		var errIjazah error
		var errKK error

		if fileIjazah != nil {
			resIjazah, errIjazah = processFileUpload(c, storageType, input.NISN, input.NamaSiswa, input.Kelas, "IJAZAH", fileIjazah, fullFolder)
			if errIjazah != nil {
				config.RedisClient.HSet(ctx, "job:"+jobID, "status", "failed", "error", "Gagal memproses Ijazah: "+errIjazah.Error())
				return
			}
		}

		if fileKK != nil {
			resKK, errKK = processFileUpload(c, storageType, input.NISN, input.NamaSiswa, input.Kelas, "KK", fileKK, fullFolder)
			if errKK != nil {
				if resIjazah.FileID != "" {
					_ = helper.DeleteFile(storageType, resIjazah.FileID)
				}
				config.RedisClient.HSet(ctx, "job:"+jobID, "status", "failed", "error", "Gagal memproses KK: "+errKK.Error())
				return
			}
		}

		// --- BUILD DATA DB ---
		data := models.BerkasSiswa{
			Induk:       indukSanitized,
			NISN:        helper.SanitizeUTF8(input.NISN),
			NamaSiswa:   helper.SanitizeUTF8(strings.ToUpper(input.NamaSiswa)),
			Kelas:       helper.SanitizeUTF8(strings.ToUpper(input.Kelas)),
			TahunAjaran: helper.SanitizeUTF8(input.TahunAjaran),
			StorageType: helper.SanitizeUTF8(storageType),
			UploadedBy:  uploader,
		}

		if fileIjazah != nil {
			data.NamaFileIjazah = helper.SanitizeUTF8(resIjazah.FileName)
			data.LinkDriveIjazah = helper.SanitizeUTF8(resIjazah.Link)
			data.DriveFileIDIjazah = helper.SanitizeUTF8(resIjazah.FileID)
		} else {
			data.NamaFileIjazah = existing.NamaFileIjazah
			data.LinkDriveIjazah = existing.LinkDriveIjazah
			data.DriveFileIDIjazah = existing.DriveFileIDIjazah
		}

		if fileKK != nil {
			data.NamaFileKK = helper.SanitizeUTF8(resKK.FileName)
			data.LinkDriveKK = helper.SanitizeUTF8(resKK.Link)
			data.DriveFileIDKK = helper.SanitizeUTF8(resKK.FileID)
		} else {
			data.NamaFileKK = existing.NamaFileKK
			data.LinkDriveKK = existing.LinkDriveKK
			data.DriveFileIDKK = existing.DriveFileIDKK
		}

		hasIjazah := data.DriveFileIDIjazah != ""
		hasKK := data.DriveFileIDKK != ""

		data.BerkasIjazah = ternaryStr(hasIjazah, "ada", "")
		data.BerkasKK = ternaryStr(hasKK, "ada", "")

		ket := strings.ToUpper(input.Keterangan)
		if hasIjazah && strings.Contains(ket, "IJAZAH BLUR") {
			data.BerkasIjazah = "blur"
		}
		if hasKK && strings.Contains(ket, "KK BLUR") {
			data.BerkasKK = "blur"
		}

		if hasIjazah && hasKK {
			data.Keterangan = "Lengkap"
		} else if hasIjazah && !hasKK {
			data.Keterangan = "Kurang KK"
		} else if !hasIjazah && hasKK {
			data.Keterangan = "Kurang Ijazah"
		} else {
			data.Keterangan = "Belum Lengkap"
		}

		// --- SIMPAN DB ---
		var dbErr error
		var isUpdate bool

		if tx.RowsAffected > 0 {
			if existing.DeletedAt.Valid {
				data.DeletedAt = gorm.DeletedAt{}
			}
			isUpdate = true
			data.ID = existing.ID // Penting: pastikan ID tidak berubah saat update
			dbErr = config.DB.Model(&existing).Updates(data).Error
		} else {
			dbErr = config.DB.Create(&data).Error
		}

		if dbErr != nil {
			if resIjazah.FileID != "" {
				_ = helper.DeleteFile(storageType, resIjazah.FileID)
			}
			if resKK.FileID != "" {
				_ = helper.DeleteFile(storageType, resKK.FileID)
			}
			config.RedisClient.HSet(ctx, "job:"+jobID, "status", "failed", "error", "Gagal menyimpan ke database: "+dbErr.Error())
			return
		}

		// --- JIKA BERHASIL, UPDATE STATUS DI REDIS ---
		msg := "Data berkas siswa berhasil disimpan."
		if isUpdate {
			msg = "Data berkas siswa berhasil diperbarui."
		}
		config.RedisClient.HSet(ctx, "job:"+jobID, "status", "completed", "message", msg, "data_id", fmt.Sprintf("%d", data.ID))
	}()

	// 4. Langsung berikan response ke frontend dengan job_id
	c.JSON(http.StatusOK, gin.H{
		"message": "Upload sedang diproses. Mohon tunggu.",
		"job_id":  jobID,
	})
}
