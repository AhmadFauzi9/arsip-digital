// backend/controllers/updateIjazahController.go
package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// === Struct Input (Tetap Sama) ===
type EditIjazahInput struct {
	Nisn              string `json:"nisn"`
	NamaSiswa         string `json:"nama_siswa"`
	TempatLahir       string `json:"tempat_lahir"`
	TanggalLahir      string `json:"tanggal_lahir"` // DD-MM-YYYY
	Kelas             string `json:"kelas"`
	TahunLulus        string `json:"tahun_lulus"`
	Keterangan        string `json:"keterangan"`
	NoIjazah          string `json:"no_ijazah"`
	NoKeputusan       string `json:"no_keputusan"`
	ConfirmNisnChange bool   `json:"confirm_nisn_change"`
	StorageType       string `json:"storage_type"`
}

// === Struct Response (Tetap Sama) ===
type EditIjazahResponse struct {
	Message            string `json:"message"`
	RequireNisnConfirm bool   `json:"require_nisn_confirm,omitempty"`
	Error              string `json:"error,omitempty"`
	OldNisn            string `json:"old_nisn,omitempty"`
	NewNisn            string `json:"new_nisn,omitempty"`
	LinkDrive          string `json:"link_drive,omitempty"`
}

// === Controller Utama ===
func EditIjazahByAdmin(c *gin.Context) {
	role := c.GetString("role")
	if role != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Hanya admin yang dapat mengedit data ijazah"})
		return
	}

	id := c.Param("id")
	var existing models.ArsipIjazah
	if err := config.DB.Where("id = ?", id).First(&existing).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data ijazah tidak ditemukan"})
		return
	}

	var input EditIjazahInput
	fileHeader, fileErr := c.FormFile("file")
	if fileErr != nil {
		if fh2, err2 := c.FormFile("file_ijazah"); err2 == nil {
			fileHeader = fh2
			fileErr = nil
		}
	}

	// ✅ Dukung multipart & JSON (disamakan dengan SKL)
	if fileHeader != nil || strings.Contains(c.Request.Header.Get("Content-Type"), "multipart/form-data") {
		input.Nisn = c.PostForm("nisn")
		input.NamaSiswa = c.PostForm("nama_siswa")
		input.TempatLahir = c.PostForm("tempat_lahir")
		input.TanggalLahir = c.PostForm("tanggal_lahir")
		input.Kelas = c.PostForm("kelas")
		input.TahunLulus = c.PostForm("tahun_lulus")
		input.Keterangan = c.PostForm("keterangan")
		input.NoIjazah = c.PostForm("no_ijazah")
		input.NoKeputusan = c.PostForm("no_keputusan")
		input.ConfirmNisnChange = c.PostForm("confirm_nisn_change") == "true"
		input.StorageType = c.PostForm("storage_type")
	} else {
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data yang dikirim tidak valid", "details": err.Error()})
			return
		}
	}

	// === Variabel utama ===
	newNisn := strings.TrimSpace(input.Nisn)
	nama := helper.SanitizeUTF8(strings.TrimSpace(input.NamaSiswa))
	tempat := helper.SanitizeUTF8(strings.TrimSpace(input.TempatLahir))
	tanggal := input.TanggalLahir
	kelas := helper.SanitizeUTF8(strings.TrimSpace(input.Kelas))
	tahun := helper.NormalizeTahunLulus(strings.TrimSpace(input.TahunLulus))
	keterangan := helper.NormalizeKeterangan(helper.SanitizeUTF8(input.Keterangan))
	noIjazah := helper.SanitizeUTF8(strings.TrimSpace(input.NoIjazah))
	noKeputusan := helper.SanitizeUTF8(strings.TrimSpace(input.NoKeputusan))
	confirmNisnChange := input.ConfirmNisnChange
	rawUserID, exists := c.Get("user_id")
	var adminID uint = 0 // Inisialisasi default ke 0

	if exists {
		// Coba untuk mengkonversi nilai ke tipe numerik yang benar
		switch v := rawUserID.(type) {
		case float64:
			// Jika middleware menyimpannya sebagai float64 (umum untuk Gin Context)
			adminID = uint(v)
		case int:
			// Jika middleware menyimpannya sebagai int
			adminID = uint(v)
		case uint:
			// Jika middleware menyimpannya sebagai uint (paling ideal)
			adminID = v
		case string:
			// Jika secara tak terduga disimpan sebagai string, coba parsing
			if i, err := strconv.ParseUint(v, 10, 32); err == nil {
				adminID = uint(i)
			}
		}
	}

	// === Tentukan Storage Type ===
	storageType := strings.ToUpper(strings.TrimSpace(input.StorageType))
	if storageType == "" {
		storageType = strings.ToUpper(strings.TrimSpace(existing.StorageType))
	}
	if storageType == "" {
		storageType = strings.ToUpper(strings.TrimSpace(helper.GetCurrentStorageType()))
	}
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// === Validasi umum (tidak berubah) ===
	if newNisn == "" || len(newNisn) > 10 || !regexp.MustCompile(`^\d{10}$`).MatchString(newNisn) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "NISN harus 10 digit angka dan tidak boleh kosong"})
		return
	}
	if nama == "" || len(nama) > 50 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama siswa tidak valid"})
		return
	}
	if tempat == "" || len(tempat) > 50 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tempat lahir tidak valid"})
		return
	}
	if kelas == "" || len(kelas) > 20 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kelas tidak boleh kosong"})
		return
	}
	if keterangan != "" && len(keterangan) > 255 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Keterangan terlalu panjang"})
		return
	}

	parsedTanggal, err := helper.ParseTanggalLahir(tanggal)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal lahir tidak valid"})
		return
	}

	// Validasi tahun angkatan
	tahunParts := strings.Split(tahun, "-")
	if len(tahunParts) != 2 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun lulus tidak valid (harus YYYY-YYYY)"})
		return
	}
	tMulai, e1 := strconv.Atoi(tahunParts[0])
	tSelesai, e2 := strconv.Atoi(tahunParts[1])
	if e1 != nil || e2 != nil || tMulai < 1900 || tSelesai > time.Now().Year()+5 || tMulai >= tSelesai {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Rentang tahun tidak valid"})
		return
	}

	// === Cek perubahan NISN & Konfirmasi (Tidak Berubah) ===
	nisnChanged := newNisn != existing.NISN
	if nisnChanged && !confirmNisnChange {
		c.JSON(http.StatusOK, EditIjazahResponse{
			Message:            fmt.Sprintf("NISN akan diubah dari %s menjadi %s. Lanjutkan?", existing.NISN, newNisn),
			RequireNisnConfirm: true,
			OldNisn:            existing.NISN,
			NewNisn:            newNisn,
		})
		return
	}
	if nisnChanged {
		var temp models.ArsipIjazah
		if config.DB.Where("nisn = ? AND id != ?", newNisn, existing.ID).First(&temp).Error == nil {
			c.JSON(http.StatusConflict, gin.H{"error": "NISN baru sudah digunakan oleh ijazah lain"})
			return
		}
	}

	// Siapkan map untuk update dan struct log
	updates := make(map[string]any)
	log := models.LogPerubahanIjazah{
		UpdatedBy: adminID,
	}

	// === Deteksi dan Siapkan Perubahan Metadata ===
	upperNama := strings.ToUpper(nama)
	upperKelas := strings.ToUpper(kelas)

	// *Penting*: Existing NamaSiswa sudah dalam UPPERCASE, jadi bandingkan dengan input yang sudah di-UPPERCASE
	if upperNama != existing.NamaSiswa {
		updates["nama_siswa"] = upperNama
		log.NamaSebelum = existing.NamaSiswa
		log.NamaSesudah = upperNama
	}

	if newNisn != existing.NISN {
		updates["nisn"] = newNisn
		log.NISNSebelum = existing.NISN
		log.NISNSesudah = newNisn
	}

	if tempat != existing.TempatLahir {
		updates["tempat_lahir"] = helper.CapitalizeWords(tempat)
		log.TempatSebelum = existing.TempatLahir
		log.TempatSesudah = helper.CapitalizeWords(tempat)
	}

	// Bandingkan tanggal (hanya bagian tanggal, bukan waktu)
	if parsedTanggal.Format("2006-01-02") != existing.TanggalLahir.Format("2006-01-02") {
		updates["tanggal_lahir"] = parsedTanggal
		log.TanggalSebelum = existing.TanggalLahir
		log.TanggalSesudah = parsedTanggal
	} else {
		// Jika tidak berubah, inisialisasi log Sesudah dengan nilai existing agar lengkap
		log.TanggalSesudah = existing.TanggalLahir
	}

	if upperKelas != existing.Kelas {
		updates["kelas"] = upperKelas
		log.KelasSebelum = existing.Kelas
		log.KelasSesudah = upperKelas
	}

	if tahun != existing.TahunLulus {
		updates["tahun_lulus"] = tahun
		log.TahunSebelum = existing.TahunLulus
		log.TahunSesudah = tahun
	}

	// *Penting*: Existing Keterangan sudah di-CapitalizeWords
	capitalizedKeterangan := helper.CapitalizeWords(keterangan)
	if capitalizedKeterangan != existing.Keterangan {
		updates["keterangan"] = capitalizedKeterangan
		log.KeteranganSebelum = existing.Keterangan
		log.KeteranganSesudah = capitalizedKeterangan
	}

	if noIjazah != existing.NoIjazah {
		updates["no_ijazah"] = noIjazah
		log.NoIjazahSebelum = existing.NoIjazah
		log.NoIjazahSesudah = noIjazah
	}

	if noKeputusan != existing.NoKeputusan {
		updates["no_keputusan"] = noKeputusan
		log.NoKeputusanSebelum = existing.NoKeputusan
		log.NoKeputusanSesudah = noKeputusan
	}

	// Set log 'Sebelum' untuk field yang tidak berubah
	if updates["nama_siswa"] == nil {
		log.NamaSesudah = existing.NamaSiswa
	}
	if updates["nisn"] == nil {
		log.NISNSesudah = existing.NISN
	}
	if updates["tempat_lahir"] == nil {
		log.TempatSesudah = existing.TempatLahir
	}
	if updates["kelas"] == nil {
		log.KelasSesudah = existing.Kelas
	}
	if updates["tahun_lulus"] == nil {
		log.TahunSesudah = existing.TahunLulus
	}
	if updates["keterangan"] == nil {
		log.KeteranganSesudah = existing.Keterangan
	}
	if updates["no_ijazah"] == nil {
		log.NoIjazahSesudah = existing.NoIjazah
	}
	if updates["no_keputusan"] == nil {
		log.NoKeputusanSesudah = existing.NoKeputusan
	}

	// Flag untuk menentukan apakah ada perubahan data
	isChanged := len(updates) > 0

	// Simpan nilai existing untuk log "Sebelum"
	log.NamaSebelum = existing.NamaSiswa
	log.NISNSebelum = existing.NISN
	log.TempatSebelum = existing.TempatLahir
	log.TanggalSebelum = existing.TanggalLahir
	log.KelasSebelum = existing.Kelas
	log.TahunSebelum = existing.TahunLulus
	log.KeteranganSebelum = existing.Keterangan
	log.NoIjazahSebelum = existing.NoIjazah
	log.NoKeputusanSebelum = existing.NoKeputusan

	// === Jika ada file baru (KODE KRITIS YANG DIUBAH) ===
	if fileHeader != nil {
		// ... (Logika Validasi PDF, Simpan File Sementara, Validasi OCR, dan Arsip File Lama sama) ...
		if !strings.HasSuffix(strings.ToLower(fileHeader.Filename), ".pdf") {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Hanya file PDF yang diizinkan"})
			return
		}

		// Simpan file sementara
		tmpDir := filepath.Join("uploads", "ijazah")
		_ = os.MkdirAll(tmpDir, 0755)
		safeBase := helper.SanitizeFileName(nama)
		newFilename := fmt.Sprintf("IJAZAH-%s-%s.pdf", safeBase, newNisn)
		localPath := filepath.Join(tmpDir, fmt.Sprintf("%d_%s", time.Now().UnixNano(), newFilename))
		if err := c.SaveUploadedFile(fileHeader, localPath); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file sementara"})
			return
		}
		defer os.Remove(localPath) // Pastikan file sementara dihapus

		if !helper.IsValidPDF(localPath) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File PDF tidak valid atau rusak"})
			return
		}

		// --- VALIDASI DENGAN OCR ---
		ocrOutput, err := helper.ScanOCR(localPath)
		if err != nil {
			fmt.Printf("[WARNING] OCR Gagal: %v\n", err)
		} else {
			var ocrData map[string]string
			if jsonErr := json.Unmarshal([]byte(ocrOutput), &ocrData); jsonErr == nil {
				ocrNisn := strings.TrimSpace(ocrData["nisn"])
				ocrNoIjazah := strings.TrimSpace(ocrData["no_ijazah"])

				// ❌ Pengecekan Kritis 1: NISN File vs NISN Input
				if ocrNisn != "" && ocrNisn != newNisn {
					c.JSON(http.StatusConflict, EditIjazahResponse{
						Error:   fmt.Sprintf("NISN dari file ijazah (%s) tidak cocok dengan NISN data yang diedit (%s). File ini bukan milik %s.", ocrNisn, newNisn, existing.NamaSiswa),
						Message: "Validasi file gagal.",
					})
					return
				}

				// ❌ Pengecekan Kritis 2: No. Ijazah File vs No. Ijazah Input
				if ocrNoIjazah != "" && ocrNoIjazah != noIjazah {
					c.JSON(http.StatusConflict, EditIjazahResponse{
						Error:   fmt.Sprintf("❌ Nomor Ijazah dari file (%s) tidak cocok dengan Nomor Ijazah data yang diedit (%s). File tidak konsisten.", ocrNoIjazah, noIjazah),
						Message: "Validasi file gagal.",
					})
					return
				}
			}
		}
		// --- AKHIR VALIDASI DENGAN OCR ---

		// Arsipkan file lama
		if existing.DriveFileID != "" {
			archiveName := fmt.Sprintf("%s+archive+%s.pdf",
				strings.TrimSuffix(existing.NamaFile, filepath.Ext(existing.NamaFile)),
				time.Now().Format("20060102-150405"))
			_ = helper.RenameFile(storageType, existing.DriveFileID, archiveName)
			if arsipFolder := config.GetEnv("FOLDER_ARSIP_ID", ""); arsipFolder != "" {
				_ = helper.MoveFile(storageType, existing.DriveFileID, arsipFolder)
			}
		}

		// Upload ke storage modular
		f, err := os.Open(localPath)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file PDF"})
			return
		}
		defer f.Close()

		up, err := helper.UploadFile(storageType, f, newFilename, "")
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": fmt.Sprintf("Gagal upload ke %s", storageType)})
			return
		}

		// Tambahkan field file ke map updates
		updates["nama_file"] = newFilename
		updates["link_drive"] = up.Link
		updates["drive_file_id"] = up.FileID
		updates["storage_type"] = storageType

		isChanged = true // File diupdate, jadi dianggap berubah
	}

	// === Cek Akhir dan Simpan Perubahan ke DB ===
	if !isChanged {
		c.JSON(http.StatusOK, EditIjazahResponse{Message: "Tidak ada perubahan data"})
		return
	}

	// 1. Simpan Log Perubahan (karena isChanged adalah true)
	// Log ini dibuat terlepas dari keberhasilan update metadata/file, asalkan ada perubahan
	_ = config.DB.Create(&log)

	// 2. Update hanya field yang ada di map 'updates'
	if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data ijazah"})
		return
	}

	// Update nilai existing untuk response (karena kita hanya menggunakan Updates())
	// Ambil data terbaru setelah Updates()
	config.DB.Where("id = ?", id).First(&existing)

	c.JSON(http.StatusOK, EditIjazahResponse{
		Message:   "Data ijazah berhasil diperbarui",
		OldNisn:   existing.NISN,
		NewNisn:   existing.NISN,
		LinkDrive: existing.LinkDrive,
	})
}

// tambahkan konfirmasi overwrite pada perubahan file ijazah
