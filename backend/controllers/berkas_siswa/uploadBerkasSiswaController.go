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
			Keterangan:  "Belum Lengkap",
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

// 🚀 UploadSatuanBerkasSiswa: Fix Pre-Delete Logic (Shared File Protection)
func UploadSatuanBerkasSiswa(c *gin.Context) {
	// 1. GLOBAL PANIC RECOVER
	defer func() {
		if r := recover(); r != nil {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error (panic)", "details": fmt.Sprintf("%v", r)})
		}
	}()

	// 2. BIND INPUT
	var input UploadBerkasSiswaInput
	if err := c.ShouldBind(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Input data tidak valid: " + err.Error()})
		return
	}

	fileIjazahDepan, _ := c.FormFile("file_ijazah_depan")
	fileIjazahBelakang, _ := c.FormFile("file_ijazah_belakang")
	fileKK, _ := c.FormFile("file_kk")

	// 3. USER ID
	userRaw, ok := c.Get("user_id")
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User tidak ditemukan."})
		return
	}
	var uploader uint
	switch v := userRaw.(type) {
	case uint:
		uploader = v
	case int:
		uploader = uint(v)
	case float64:
		uploader = uint(v)
	default:
		uploader = 0
	}

	// 4. CONFIG & FETCH
	storageType := strings.ToUpper(strings.TrimSpace(input.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	id := c.Param("id")
	var existing models.BerkasSiswa
	var isUpdate bool

	tx := config.DB.Unscoped().Where("id = ?", id).First(&existing)
	if tx.Error == nil {
		isUpdate = true
	} else if tx.Error == gorm.ErrRecordNotFound {
		tx2 := config.DB.Unscoped().Where("nisn = ?", helper.SanitizeUTF8(input.NISN)).First(&existing)
		if tx2.Error == nil {
			isUpdate = true
		}
	}

	// 5. VALIDASI OVERWRITE
	conflictMessages := []string{}
	needsConfirm := false

	if fileIjazahDepan != nil && existing.DriveFileIDIjazahDepan != "" {
		conflictMessages = append(conflictMessages, "Ijazah (Depan)")
		needsConfirm = true
	}
	if fileIjazahBelakang != nil && existing.DriveFileIDIjazahBelakang != "" {
		conflictMessages = append(conflictMessages, "Ijazah (Belakang)")
		needsConfirm = true
	}
	if fileKK != nil && existing.DriveFileIDKK != "" {
		conflictMessages = append(conflictMessages, "Kartu Keluarga")
		needsConfirm = true
	}

	if needsConfirm && !input.ConfirmOverwrite {
		c.JSON(http.StatusConflict, gin.H{"message": fmt.Sprintf("File sudah ada: %s. Timpa?", strings.Join(conflictMessages, ", ")), "confirm_overwrite": true})
		return
	}

	// =================================================================
	// 6. PRE-DELETE FILES (DENGAN PROTEKSI FILE GABUNGAN/SHARED)
	// =================================================================
	if input.ConfirmOverwrite {
		// Cek apakah file depan & belakang menggunakan ID yang sama (Shared File)
		isSharedFile := existing.DriveFileIDIjazahDepan != "" &&
			(existing.DriveFileIDIjazahDepan == existing.DriveFileIDIjazahBelakang)

		// --- Hapus Depan ---
		if fileIjazahDepan != nil && existing.DriveFileIDIjazahDepan != "" {
			// HANYA HAPUS JIKA:
			// 1. Bukan shared file (file terpisah)
			// 2. ATAU Shared file TAPI kita juga mengupload file belakang (jadi file lama benar-benar tidak terpakai lagi)
			shouldDelete := !isSharedFile || (isSharedFile && fileIjazahBelakang != nil)

			if shouldDelete {
				_ = helper.DeleteFile(storageType, existing.DriveFileIDIjazahDepan)
			} else {
				fmt.Println("[INFO] Skip delete Ijazah Depan lama karena file tersebut masih dipakai oleh Ijazah Belakang (Shared).")
			}

			// Reset metadata depan di memory (agar nanti diupdate)
			existing.DriveFileIDIjazahDepan = ""
			existing.HasIjazahDepan = false
		}

		// --- Hapus Belakang ---
		if fileIjazahBelakang != nil && existing.DriveFileIDIjazahBelakang != "" {
			// Logika sama: Hanya hapus jika bukan shared, atau shared tapi depan juga diganti
			shouldDelete := !isSharedFile || (isSharedFile && fileIjazahDepan != nil)

			// Tambahan: Jangan hapus jika ID-nya sama dengan Depan dan Depan barusan sudah menghapusnya (Double Delete prevention)
			// Tapi karena 'helper.DeleteFile' biasanya idempotent (aman dipanggil 2x), logic di atas sudah cukup.

			if shouldDelete {
				// Cek lagi apakah file ini sudah dihapus saat proses 'Hapus Depan' di atas?
				// Jika isSharedFile && fileIjazahDepan != nil, maka di blok atas sudah dihapus.
				// Jadi kita hanya perlu hapus jika (Not Shared) ATAU (Shared tapi Depan TIDAK diganti - kasus jarang tapi mungkin)

				// Sederhananya: Jika shared, file hanya boleh dihapus SEKALI.
				// Jika blok atas sudah eksekusi delete (karena fileIjazahDepan != nil), maka disini skip.

				alreadyDeletedAbove := isSharedFile && fileIjazahDepan != nil
				if !alreadyDeletedAbove {
					_ = helper.DeleteFile(storageType, existing.DriveFileIDIjazahBelakang)
				}
			} else {
				fmt.Println("[INFO] Skip delete Ijazah Belakang lama karena file tersebut masih dipakai oleh Ijazah Depan (Shared).")
			}

			existing.DriveFileIDIjazahBelakang = ""
			existing.HasIjazahBelakang = false
		}

		// --- Hapus KK ---
		if fileKK != nil && existing.DriveFileIDKK != "" {
			_ = helper.DeleteFile(storageType, existing.DriveFileIDKK)
			existing.DriveFileIDKK = ""
			existing.HasKK = false
		}
	}

	// 7. SETUP FOLDER
	mainFolder := config.GetEnv("DROPBOX_MAIN_FOLDER_BERKAS", "/Arsip Berkas Siswa")
	kelasFolder := fmt.Sprintf("Berkas Siswa %s %s", strings.ToUpper(input.Kelas), input.TahunAjaran)
	fullFolder := filepath.Join(mainFolder, kelasFolder)
	if storageType == "DROPBOX" {
		_ = helper.PastikanFolderDropbox(fullFolder)
	}

	// 8. ASYNC PROCESS
	jobID := uuid.New().String()
	ctx := context.Background()
	config.RedisClient.HSet(ctx, "job:"+jobID, "status", "processing")
	config.RedisClient.Expire(ctx, "job:"+jobID, 10*time.Minute)

	go func() {
		data := existing
		data.Induk = helper.SanitizeUTF8(input.Induk)
		data.NISN = helper.SanitizeUTF8(input.NISN)
		data.NamaSiswa = helper.SanitizeUTF8(strings.ToUpper(input.NamaSiswa))
		data.Kelas = helper.SanitizeUTF8(strings.ToUpper(input.Kelas))
		data.TahunAjaran = helper.SanitizeUTF8(input.TahunAjaran)
		data.StorageType = storageType
		data.UploadedBy = uploader
		if existing.DeletedAt.Valid {
			data.DeletedAt = gorm.DeletedAt{}
		}

		var resDepan, resBelakang, resKK helper.UploadResult
		var err error
		warningMsg := ""

		// --- DETEKSI STATUS GABUNGAN LAMA (Untuk Logic Reset Data) ---
		wasCombined := existing.DriveFileIDIjazahDepan != "" &&
			(existing.DriveFileIDIjazahDepan == existing.DriveFileIDIjazahBelakang)

		resetDepan := false
		resetBelakang := false

		// Logic Reset:
		// Jika wasCombined == true (File lama adalah gabungan).
		// Kita upload Depan Saja (fileIjazahDepan != nil, fileIjazahBelakang == nil).
		// MAKA: File lama (gabungan) masih ada di storage (karena diproteksi logic no. 6 tadi).
		// Data Belakang masih menunjuk ke file lama tersebut.
		// JADI: Kita TIDAK PERLU resetBelakang = true. Biarkan Belakang pakai file lama.

		// KOREKSI LOGIC DARI SEBELUMNYA:
		// Dulu kita reset karena asumsinya file lama terhapus. Sekarang file lama aman.
		// Jadi resetBelakang hanya perlu jika kita MEMANG INGIN menghapusnya (User request hapus),
		// tapi di endpoint upload ini tidak ada fitur hapus eksplisit selain overwrite.

		// NAMUN: Jika validasi file gabungan BARU gagal (cuma 1 halaman), kita tetap perlu resetBelakang.

		if wasCombined {
			// Jika dulu gabungan, dan sekarang upload parsial,
			// Kita biarkan sisi yang tidak diupload tetap mengarah ke file lama.
			// File lama berisi 2 halaman (Depan+Belakang).
			// Jadi kalau user cuma update Depan, maka:
			// - Depan: File Baru
			// - Belakang: File Lama (Gabungan) -> Tetap valid secara konten.
		}

		// --- DETEKSI FILE GABUNGAN BARU ---
		isCombinedFile := false
		if fileIjazahDepan != nil && fileIjazahBelakang != nil {
			if fileIjazahDepan.Filename == fileIjazahBelakang.Filename && fileIjazahDepan.Size == fileIjazahBelakang.Size {
				isCombinedFile = true
			}
		}

		// --- VALIDASI HALAMAN PDF ---
		if isCombinedFile {
			ext := strings.ToLower(filepath.Ext(fileIjazahDepan.Filename))
			if ext == ".pdf" {
				pageCount, errPage := helper.GetPDFPageCount(fileIjazahDepan)

				if errPage == nil {
					if pageCount == 1 {
						warningMsg = " (Peringatan: File PDF hanya 1 halaman. Disimpan sebagai 'Hanya Depan')."
						fileIjazahBelakang = nil
						isCombinedFile = false
						resetBelakang = true // Ini tetap perlu untuk kasus klaim gabungan palsu
					}
				} else {
					fmt.Printf("[WARNING] Gagal hitung halaman PDF: %v.\n", errPage)
				}
			}
		}

		// --- A. UPLOAD IJAZAH DEPAN ---
		if fileIjazahDepan != nil {
			tipeFile := "IJAZAH_DEPAN"
			if isCombinedFile {
				tipeFile = "IJAZAH_LENGKAP"
			}

			resDepan, err = processFileUpload(nil, storageType, input.NISN, input.NamaSiswa, input.Kelas, tipeFile, fileIjazahDepan, fullFolder)
			if err != nil {
				config.RedisClient.HSet(ctx, "job:"+jobID, "status", "failed", "error", "Gagal Upload Depan: "+err.Error())
				return
			}
			data.NamaFileIjazahDepan = helper.SanitizeUTF8(resDepan.FileName)
			data.LinkDriveIjazahDepan = helper.SanitizeUTF8(resDepan.Link)
			data.DriveFileIDIjazahDepan = helper.SanitizeUTF8(resDepan.FileID)
			data.HasIjazahDepan = true
		} else if resetDepan {
			data.NamaFileIjazahDepan = ""
			data.LinkDriveIjazahDepan = ""
			data.DriveFileIDIjazahDepan = ""
			data.HasIjazahDepan = false
		}

		// --- B. UPLOAD IJAZAH BELAKANG ---
		if fileIjazahBelakang != nil {
			if isCombinedFile {
				resBelakang = resDepan
			} else {
				resBelakang, err = processFileUpload(nil, storageType, input.NISN, input.NamaSiswa, input.Kelas, "IJAZAH_BELAKANG", fileIjazahBelakang, fullFolder)
				if err != nil {
					if resDepan.FileID != "" && !isCombinedFile {
						_ = helper.DeleteFile(storageType, resDepan.FileID)
					}
					config.RedisClient.HSet(ctx, "job:"+jobID, "status", "failed", "error", "Gagal Upload Belakang: "+err.Error())
					return
				}
			}
			data.NamaFileIjazahBelakang = helper.SanitizeUTF8(resBelakang.FileName)
			data.LinkDriveIjazahBelakang = helper.SanitizeUTF8(resBelakang.Link)
			data.DriveFileIDIjazahBelakang = helper.SanitizeUTF8(resBelakang.FileID)
			data.HasIjazahBelakang = true
		} else if resetBelakang {
			data.NamaFileIjazahBelakang = ""
			data.LinkDriveIjazahBelakang = ""
			data.DriveFileIDIjazahBelakang = ""
			data.HasIjazahBelakang = false
		}

		// --- C. UPLOAD KK ---
		if fileKK != nil {
			resKK, err = processFileUpload(nil, storageType, input.NISN, input.NamaSiswa, input.Kelas, "KK", fileKK, fullFolder)
			if err != nil {
				if resDepan.FileID != "" {
					_ = helper.DeleteFile(storageType, resDepan.FileID)
				}
				if resBelakang.FileID != "" && resBelakang.FileID != resDepan.FileID {
					_ = helper.DeleteFile(storageType, resBelakang.FileID)
				}
				config.RedisClient.HSet(ctx, "job:"+jobID, "status", "failed", "error", "Gagal Upload KK: "+err.Error())
				return
			}
			data.NamaFileKK = helper.SanitizeUTF8(resKK.FileName)
			data.LinkDriveKK = helper.SanitizeUTF8(resKK.Link)
			data.DriveFileIDKK = helper.SanitizeUTF8(resKK.FileID)
			data.HasKK = true
		}

		// --- D. LOGIKA KETERANGAN ---
		lengkapIjazah := data.HasIjazahDepan && data.HasIjazahBelakang
		manualKet := strings.ToUpper(input.Keterangan)

		if strings.Contains(manualKet, "BLUR") {
			data.Keterangan = helper.CapitalizeWords(input.Keterangan)
		} else if strings.Contains(manualKet, "IJAZAH BLUR") {
			data.Keterangan = helper.CapitalizeWords(input.Keterangan)
		} else if strings.Contains(manualKet, "IJAZAH DEPAN BLUR") {
			data.Keterangan = helper.CapitalizeWords(input.Keterangan)
		} else if strings.Contains(manualKet, "IJAZAH BELAKANG BLUR") {
			data.Keterangan = helper.CapitalizeWords(input.Keterangan)
		} else if strings.Contains(manualKet, "KK BLUR") {
			data.Keterangan = helper.CapitalizeWords(input.Keterangan)
		} else {
			if lengkapIjazah && data.HasKK {
				data.Keterangan = "Lengkap"
			} else if lengkapIjazah {
				data.Keterangan = "Kurang KK"
			} else if data.HasKK {
				if !data.HasIjazahDepan && !data.HasIjazahBelakang {
					data.Keterangan = "Kurang Ijazah"
				} else if !data.HasIjazahDepan {
					data.Keterangan = "Kurang Ijazah (Depan)"
				} else {
					data.Keterangan = "Kurang Ijazah (Belakang)"
				}
			} else {
				parts := []string{}
				if !data.HasIjazahDepan {
					parts = append(parts, "Depan")
				}
				if !data.HasIjazahBelakang {
					parts = append(parts, "Belakang")
				}
				if !data.HasKK {
					parts = append(parts, "KK")
				}
				if len(parts) == 3 {
					data.Keterangan = "Belum Lengkap"
				} else {
					data.Keterangan = "Kurang " + strings.Join(parts, " & ")
				}
			}
		}

		// --- E. SIMPAN DB ---
		var dbErr error
		if isUpdate {
			data.ID = existing.ID
			dbErr = config.DB.Save(&data).Error
		} else {
			dbErr = config.DB.Create(&data).Error
		}

		if dbErr != nil {
			if resDepan.FileID != "" {
				_ = helper.DeleteFile(storageType, resDepan.FileID)
			}
			if resBelakang.FileID != "" && resBelakang.FileID != resDepan.FileID {
				_ = helper.DeleteFile(storageType, resBelakang.FileID)
			}
			if resKK.FileID != "" {
				_ = helper.DeleteFile(storageType, resKK.FileID)
			}
			config.RedisClient.HSet(ctx, "job:"+jobID, "status", "failed", "error", "DB Error: "+dbErr.Error())
			return
		}

		baseMsg := ternaryStr(isUpdate, "Data berhasil diperbarui.", "Data berhasil disimpan.")
		finalMsg := baseMsg + warningMsg
		config.RedisClient.HSet(ctx, "job:"+jobID, "status", "completed", "message", finalMsg, "data_id", fmt.Sprintf("%d", data.ID))
	}()

	c.JSON(http.StatusOK, gin.H{"message": "Upload sedang diproses.", "job_id": jobID})
}
