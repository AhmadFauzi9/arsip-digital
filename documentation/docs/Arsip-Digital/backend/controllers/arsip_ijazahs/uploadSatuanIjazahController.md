---
sidebar_position: 13
title: "Controller Upload Ijazah Satuan"
sidebar_label: uploadSatuanIjazahController.go
slug: "Arsip-Digital/backend/controllers/arsip_ijazahs/uploadSatuanIjazahController
---

# 📤 Controller Upload Ijazah Satuan: Otomasi Digitalisasi Arsip

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/uploadSatuanIjazahController.go`</Highlight>

Jika `authRoutes.go` adalah satpam yang memeriksa izin masuk, maka `uploadSatuanIjazahController.go` adalah **penerima tamu dan tata usaha** yang bertanggung jawab penuh atas proses pendaftaran arsip ijazah baru. Controller ini adalah jantung dari proses upload, di mana data dari form pengguna dipadukan dengan hasil _scanning_ cerdas (OCR) untuk menghasilkan data ijazah yang terstruktur dan valid.

Secara konseptual, controller ini melakukan tiga tugas utama:

1.  **Menerima dan Memvalidasi Input:** Menerima file PDF dan data form dari pengguna.
2.  **Mengekstrak Data Otomatis (OCR):** Mengirim file ke mesin OCR untuk membaca dan mengekstrak informasi kunci seperti nama, NISN, dan tanggal lahir.
3.  **Menggabungkan, Memvalidasi, dan Menyimpan:** Menggabungkan hasil OCR dengan input manual, melakukan validasi akhir, dan menyimpannya ke database beserta mengunggah file ke cloud storage.

---

## Alur Besar Proses Upload

1.  Pengguna mengisi form upload ijazah di halaman **Frontend** dan menekan tombol "Upload".
2.  **Frontend** mengirim `POST` request ke endpoint `/api/ijazah/upload` beserta file PDF dan data form.
3.  **Router (`authRoutes.go`)** memastikan pengguna sudah login dan memiliki peran admin, lalu meneruskan request ke controller ini.
4.  **Controller (`uploadSatuanIjazahController.go`)** menjalankan logikanya:
    - **Validasi Awal:** Memastikan file diunggah, berformat PDF, dan ukurannya tidak melebihi batas.
    - **Proses OCR:** Mengirim file ke mesin OCR Python modular untuk diekstrak datanya.
    - **Validasi Jenis Dokumen:** Memastikan file yang diunggah benar-benar ijazah, bukan SKL.
    - **Penggabungan Data:** Menggabungkan data dari form pengguna dengan hasil OCR, dengan prioritas pada data yang lebih andal (hasil OCR untuk nama/NISN, form untuk keterangan).
    - **Validasi Akhir:** Memastikan NISN valid (10 digit) dan tidak duplikat.
    - **Upload ke Cloud:** Mengunggah file PDF ke penyimpanan eksternal (Dropbox/IDCloudHost).
    - **Simpan ke Database:** Menyimpan semua data yang telah divalidasi ke tabel `arsip_ijazahs`.
5.  Controller mengirimkan response **sukses** atau **error** beserta pesan yang jelas kepada **Frontend**.

---

## Diagram Alur (Sequence)

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant FE as Frontend (Next.js)
    participant R as Router (authRoutes.go)
    participant C as Controller (uploadSatuanIjazahController.go)
    participant OCR as OCR Engine (Python)
    participant DB as Database
    participant CS as Cloud Storage

    U->>FE: Submit Form Upload Ijazah
    FE->>R: POST /api/ijazah/upload (file + form data)
    R->>C: Panggil UploadSatuanIjazah
    C->>C: Validasi file (PDF, ukuran)
    C->>OCR: Kirim file untuk diproses OCR
    OCR-->>C: Kembalikan data hasil scan (struct OCRResult)
    C->>C: Validasi jenis dokumen (bukan SKL)
    C->>C: Gabung data form & hasil OCR
    C->>C: Validasi NISN (10 digit, unik)
    C->>CS: Upload file ke penyimpanan cloud
    CS-->>C: Kembalikan link & file ID
    C->>DB: Simpan data ijazah ke tabel arsip_ijazahs
    DB-->>C: Konfirmasi penyimpanan
    C-->>FE: Response JSON (sukses/error)
    FE-->>U: Tampilkan notifikasi ke user
```

---

## Bedah Kode & Analisis Fungsi

Mari kita bedah kode ini untuk memahami cara kerjanya secara mendalam.

### 1. Inisialisasi & Pengambilan Input

```go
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
    // ... dan seterusnya
}
```

**Logika:**

- **`startTotal` & `batchID`:** Mencatat waktu mulai dan membuat ID unik untuk setiap proses upload. Ini penting untuk logging dan debugging.
- **`userID`:** Mengambil ID pengguna dari _context_ yang telah disisipkan oleh `AuthMiddleware`. Ini memastikan kita tahu siapa yang mengunggah file.
- **`c.PostForm(...)`:** Mengambil data yang dikirim dari form di frontend. `strings.TrimSpace` digunakan untuk membersihkan input dari spasi yang tidak perlu.

---

### 2. Validasi File Upload

```go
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
```

**Logika:**

- **`c.FormFile("file_ijazah")`:** Mengambil file dari request dengan nama field `file_ijazah`.
- **Validasi Ekstensi:** Memastikan file yang diunggah memiliki ekstensi `.pdf`.
- **Validasi Ukuran:** Membaca batas ukuran maksimal dari variabel lingkungan (`.env`) dan membandingkannya dengan ukuran file yang diunggah. Ini membuat batas ukuran dapat dikonfigurasi tanpa mengubah kode.

---

### 3. Proses OCR dengan Engine Python Modular

```go
// --- 4. PROSES OCR (MODULAR PYTHON ENGINE) ---
log.Println("⏳ [DEBUG] Memulai OCR Python Modular...")

// PERUBAHAN: ScanOCR kini mengembalikan Struct models.OCRResult, bukan string JSON
ocrResult, err := helper.ScanOCR(tempFilePath)
if err != nil {
    c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses OCR: " + err.Error()})
    return
}

log.Printf("🔍 [DEBUG OCR] NISN:'%s' Nama:'%s' Jenjang:'%s'",
    ocrResult.NISN, ocrResult.NamaSiswa, ocrResult.JenjangPendidikan)
```

**Logika:**

- **`helper.ScanOCR(tempFilePath)`:** Ini adalah panggilan krusial. Controller memanggil fungsi `ScanOCR` dari package `helper` yang berfungsi sebagai jembatan ke mesin OCR Python.
- **`models.OCRResult`:** Hasil dari OCR bukan lagi string JSON mentah, melainkan sebuah _struct_ Go yang terdefinisi dengan jelas (`models.OCRResult`). Ini membuat kode lebih aman (_type-safe_) dan mudah dibaca, karena kita bisa mengakses properti seperti `ocrResult.NISN` langsung tanpa harus parsing JSON manual.
- **Logging:** Mencatat hasil dari OCR untuk tujuan debugging.

---

### 4. Penggabungan Data (Logic Fix)

Ini adalah bagian paling cerdas dari controller ini, di mana keputusan dibuat untuk menentukan data mana yang akan digunakan.

```go
// --- 6. PENGGABUNGAN DATA (LOGIC FIX) ---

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
    finalNama = ocrResult.NamaSiswa // Gunakan data dari Struct
}

// NISN
finalNISN := nisnForm
regDigit := regexp.MustCompile(`[^0-9]`)
ocrNISNClean := regDigit.ReplaceAllString(ocrResult.NISN, "")
if len(ocrNISNClean) >= 9 {
    finalNISN = ocrNISNClean
}
// ... dan seterusnya untuk tempat lahir, tanggal lahir, dll.
```

**Logika:**

- **Nama:** Prioritaskan hasil OCR, kecuali jika nama tersebut mengandung kata-kata dari _blacklist_ (seperti "LULUS", "SEKOLAH") yang menandakan hasil OCR tidak akurat. Jika OCR diragukan, gunakan input manual dari form.
- **NISN:** Prioritaskan hasil OCR. Gunakan _regular expression_ untuk membersihkan NISN dari karakter non-angka. Jika hasil OCR memiliki panjang minimal 9 digit, dianggap valid dan akan digunakan.
- **Tanggal Lahir:** Gunakan fungsi `convertBulanIndoFuzzy` untuk memperbaiki typo umum dari OCR (misal: "Jull" -> "Juli", "Agst" -> "Agustus") sebelum mem-parse-nya menjadi tanggal.

---

### 5. Validasi Akhir & Penyimpanan

```go
// Cek Duplikat NISN
var existingIjazah models.ArsipIjazah
if config.DB.Where("nisn = ?", finalNISN).First(&existingIjazah).RowsAffected > 0 {
    helper.LogGagalUpload(batchID, fileHeader.Filename, fmt.Sprintf("NISN %s sudah ada", finalNISN), userID, startTotal)
    c.JSON(http.StatusConflict, gin.H{"error": fmt.Sprintf("Data Ijazah dengan NISN %s sudah ada.", finalNISN)})
    return
}

// ... validasi nama tidak kosong, dll.

// 9. Simpan Database
data := models.ArsipIjazah{
    NamaSiswa:    helper.SanitizeUTF8(strings.ToUpper(finalNama)),
    NISN:         helper.SanitizeUTF8(finalNISN),
    // ... field lainnya
    UploadedBy:   userID,
}

if err := config.DB.Create(&data).Error; err != nil {
    _ = helper.DeleteFile(storageType, uploadResult.FileID) // Rollback
    c.JSON(http.StatusInternalServerError, gin.H{"error": "DB Error: " + err.Error()})
    return
}
```

**Logika:**

- **Cek Duplikat:** Sebelum menyimpan, lakukan query ke database untuk memastikan NISN belum terdaftar. Ini mencegah data ganda.
- **Logging Gagal:** Jika terjadi kegagalan (misal NISN duplikat), panggil `helper.LogGagalUpload` untuk mencatat insiden tersebut ke tabel log.
- **`helper.SanitizeUTF8`:** Membersihkan semua input sebelum disimpan ke database untuk mencegah karakter aneh atau potensi serangan _injection_.
- **Transaksi & Rollback:** Jika penyimpanan ke database gagal, controller akan mencoba menghapus file yang telah diunggah ke cloud storage (`helper.DeleteFile`). Ini adalah praktik yang baik untuk menjaga kebersihan data dan mencegah _file orphan_.

---

## 📝 Referensi Kode Lengkap

```go title="backend/controllers/arsip_ijazahs/uploadSatuanIjazahController.go"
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

	// PERUBAHAN: ScanOCR kini mengembalikan Struct models.OCRResult, bukan string JSON
	ocrResult, err := helper.ScanOCR(tempFilePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses OCR: " + err.Error()})
		return
	}

	log.Printf("🔍 [DEBUG OCR] NISN:'%s' Nama:'%s' Jenjang:'%s'",
		ocrResult.NISN, ocrResult.NamaSiswa, ocrResult.JenjangPendidikan)

	// 5. Validasi Jenis Dokumen
	// Cek field JenjangPendidikan dari hasil OCR Python
	if ocrResult.JenjangPendidikan == "SKL" || ocrResult.JenjangPendidikan == "SKL_MTS" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File terdeteksi sebagai SKL (Surat Keterangan Lulus). Silakan upload di menu SKL."})
		return
	}

	// --- 6. PENGGABUNGAN DATA (LOGIC FIX) ---

	// NAMA
	finalNama := namaForm
	// Fix Safety: Cek Blacklist agar kata "LULUS" tidak masuk jadi nama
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
		finalNama = ocrResult.NamaSiswa // Gunakan data dari Struct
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

	// Parsing fuzzy logic (memperbaiki typo bulan OCR)
	cleanDate := convertBulanIndoFuzzy(tglSource)
	parsedDate, errDate := helper.ParseTanggalLahir(cleanDate)

	if errDate == nil {
		finalTanggalLahir = parsedDate
	} else {
		// Fallback ke input form user
		if formDate := c.PostForm("tanggal_lahir"); formDate != "" {
			if t, err := helper.ParseTanggalLahir(formDate); err == nil {
				finalTanggalLahir = t
			}
		}
	}

	// KELAS
	finalKelas := kelasForm
	// Jika nanti Python Engine support deteksi kelas di Ijazah, mapping disini:
	// if ocrResult.Kelas != "" { finalKelas = ocrResult.Kelas }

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

	// Cek Duplikat NISN
	var existingIjazah models.ArsipIjazah
	if config.DB.Where("nisn = ?", finalNISN).First(&existingIjazah).RowsAffected > 0 {
		helper.LogGagalUpload(batchID, fileHeader.Filename, fmt.Sprintf("NISN %s sudah ada", finalNISN), userID, startTotal)
		c.JSON(http.StatusConflict, gin.H{"error": fmt.Sprintf("Data Ijazah dengan NISN %s sudah ada.", finalNISN)})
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

		// Cek Unik HANYA jika No Ijazah valid (bukan null)
		var existingNo models.ArsipIjazah
		if config.DB.Where("no_ijazah = ?", sanitized).First(&existingNo).RowsAffected > 0 {
			helper.LogGagalUpload(batchID, fileHeader.Filename, fmt.Sprintf("No Ijazah %s duplikat", sanitized), userID, startTotal)
			c.JSON(http.StatusConflict, gin.H{"error": fmt.Sprintf("Nomor ijazah %s sudah digunakan.", sanitized)})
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

	uploadResult, err := helper.UploadFile(storageType, fileForDrive, namaFile, "")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal upload file: " + err.Error()})
		return
	}

	// 9. Simpan Database
	data := models.ArsipIjazah{
		NamaSiswa:    helper.SanitizeUTF8(strings.ToUpper(finalNama)),
		NISN:         helper.SanitizeUTF8(finalNISN),
		TempatLahir:  helper.SanitizeUTF8(helper.CapitalizeWords(finalTempatLahir)),
		TanggalLahir: finalTanggalLahir,
		Kelas:        helper.SanitizeUTF8(strings.ToUpper(finalKelas)),
		TahunLulus:   helper.SanitizeUTF8(finalTahunLulus),
		NoIjazah:     finalNoIjazah, // Pointer (*string)
		NoKeputusan:  noKeputusan,
		Keterangan:   helper.SanitizeUTF8(helper.CapitalizeWords(keteranganForm)),
		NamaFile:     helper.SanitizeUTF8(namaFile),
		LinkDrive:    helper.SanitizeUTF8(uploadResult.Link),
		DriveFileID:  helper.SanitizeUTF8(uploadResult.FileID),
		StorageType:  helper.SanitizeUTF8(storageType),
		UploadedBy:   userID,
	}

	if err := config.DB.Create(&data).Error; err != nil {
		_ = helper.DeleteFile(storageType, uploadResult.FileID)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "DB Error: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Berhasil mengunggah dan menyimpan ijazah",
		"data":    data,
	})
}
```

---
