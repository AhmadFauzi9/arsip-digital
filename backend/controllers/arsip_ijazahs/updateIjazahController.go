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

// === Struct Input (Ditambahkan ConfirmFileOverwrite) ===
type EditIjazahInput struct {
	Nisn                 string `json:"nisn"`
	NamaSiswa            string `json:"nama_siswa"`
	TempatLahir          string `json:"tempat_lahir"`
	TanggalLahir         string `json:"tanggal_lahir"`
	Kelas                string `json:"kelas"`
	TahunLulus           string `json:"tahun_lulus"`
	Keterangan           string `json:"keterangan"`
	NoIjazah             string `json:"no_ijazah"`
	NoKeputusan          string `json:"no_keputusan"`
	ConfirmNisnChange    bool   `json:"confirm_nisn_change"`
	ConfirmFileOverwrite bool   `json:"confirm_file_overwrite"` // <-- FIELD BARU UNTUK KONFIRMASI OVERWRITE
	StorageType          string `json:"storage_type"`
}

// === Struct Response (Ditambahkan RequireFileConfirm) ===
type EditIjazahResponse struct {
	Message            string `json:"message"`
	RequireNisnConfirm bool   `json:"require_nisn_confirm,omitempty"`
	RequireFileConfirm bool   `json:"require_file_confirm,omitempty"` // <-- FIELD BARU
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

	// Parsing input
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
		input.ConfirmFileOverwrite = c.PostForm("confirm_file_overwrite") == "true" // Parsing Konfirmasi Overwrite
		input.StorageType = c.PostForm("storage_type")
	} else {
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data yang dikirim tidak valid", "details": err.Error()})
			return
		}
	}

	// === Variabel Utama ===
	newNisn := strings.TrimSpace(input.Nisn)
	nama := helper.SanitizeUTF8(strings.TrimSpace(input.NamaSiswa))
	tempat := helper.SanitizeUTF8(strings.TrimSpace(input.TempatLahir))
	tanggal := input.TanggalLahir
	kelas := helper.SanitizeUTF8(strings.TrimSpace(input.Kelas))
	tahun := helper.NormalizeTahunLulus(strings.TrimSpace(input.TahunLulus))
	keterangan := helper.NormalizeKeterangan(helper.SanitizeUTF8(input.Keterangan))
	noIjazah := helper.SanitizeUTF8(strings.TrimSpace(input.NoIjazah))
	noKeputusan := helper.SanitizeUTF8(strings.TrimSpace(input.NoKeputusan))

	rawUserID, exists := c.Get("user_id")
	var adminID uint = 0
	if exists {
		switch v := rawUserID.(type) {
		case float64:
			adminID = uint(v)
		case int:
			adminID = uint(v)
		case uint:
			adminID = v
		case string:
			if i, err := strconv.ParseUint(v, 10, 32); err == nil {
				adminID = uint(i)
			}
		}
	}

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

	// === Validasi Umum ===
	if newNisn == "" || len(newNisn) > 10 || !regexp.MustCompile(`^\d{10}$`).MatchString(newNisn) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "NISN harus 10 digit angka dan tidak boleh kosong"})
		return
	}
	if nama == "" || len(nama) > 50 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama siswa tidak valid"})
		return
	}

	parsedTanggal, err := helper.ParseTanggalLahir(tanggal)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal lahir tidak valid"})
		return
	}

	// === Cek Perubahan NISN & Konfirmasi ===
	nisnChanged := newNisn != existing.NISN
	if nisnChanged && !input.ConfirmNisnChange {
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

	// === [LOGIC BARU] Konfirmasi Overwrite File ===
	// Jika user upload file baru, dan sudah ada file lama, minta konfirmasi
	if fileHeader != nil && existing.DriveFileID != "" && !input.ConfirmFileOverwrite {
		c.JSON(http.StatusOK, EditIjazahResponse{
			Message:            "File ijazah sudah ada. Apakah Anda yakin ingin menimpa file lama dengan yang baru?",
			RequireFileConfirm: true, // Frontend akan menangkap ini dan menampilkan popup konfirmasi
		})
		return
	}

	updates := make(map[string]any)
	log := models.LogPerubahanIjazah{
		UpdatedBy: adminID,
	}

	// === Persiapan Metadata ===
	upperNama := strings.ToUpper(nama)
	upperKelas := strings.ToUpper(kelas)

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
	if parsedTanggal.Format("2006-01-02") != existing.TanggalLahir.Format("2006-01-02") {
		updates["tanggal_lahir"] = parsedTanggal
		log.TanggalSebelum = existing.TanggalLahir
		log.TanggalSesudah = parsedTanggal
	} else {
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
	capitalizedKeterangan := helper.CapitalizeWords(keterangan)
	if capitalizedKeterangan != existing.Keterangan {
		updates["keterangan"] = capitalizedKeterangan
		log.KeteranganSebelum = existing.Keterangan
		log.KeteranganSesudah = capitalizedKeterangan
	}

	// === LOGIC UPDATE NO IJAZAH (POINTER) ===
	var ptrNoIjazah *string
	// Ubah input string kosong/"-" menjadi nil pointer
	if noIjazah != "" && noIjazah != "-" {
		ptrNoIjazah = &noIjazah
	}

	// Bandingkan Pointer vs Pointer
	isNoIjazahChanged := false
	if existing.NoIjazah == nil {
		if ptrNoIjazah != nil {
			isNoIjazahChanged = true
		}
	} else {
		if ptrNoIjazah == nil {
			isNoIjazahChanged = true
		} else if *existing.NoIjazah != *ptrNoIjazah {
			isNoIjazahChanged = true
		}
	}

	if isNoIjazahChanged {
		updates["no_ijazah"] = ptrNoIjazah

		// Handle Log (Convert pointer to string agar bisa disimpan di DB Log)
		log.NoIjazahSebelum = getStringFromPtr(existing.NoIjazah)
		log.NoIjazahSesudah = getStringFromPtr(ptrNoIjazah)
	}

	if noKeputusan != existing.NoKeputusan {
		updates["no_keputusan"] = noKeputusan
		log.NoKeputusanSebelum = existing.NoKeputusan
		log.NoKeputusanSesudah = noKeputusan
	}

	isChanged := len(updates) > 0

	// Set nilai log 'sebelum' untuk field yg tidak berubah (agar log lengkap)
	if log.NamaSebelum == "" {
		log.NamaSebelum = existing.NamaSiswa
	}
	if log.NISNSebelum == "" {
		log.NISNSebelum = existing.NISN
	}
	// ... dst jika diperlukan ...

	// === Jika ada file baru (PROSES UPLOAD) ===
	if fileHeader != nil {
		if !strings.HasSuffix(strings.ToLower(fileHeader.Filename), ".pdf") {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Hanya file PDF yang diizinkan"})
			return
		}

		tmpDir := filepath.Join("uploads", "ijazah")
		_ = os.MkdirAll(tmpDir, 0755)
		safeBase := helper.SanitizeFileName(nama)
		newFilename := fmt.Sprintf("IJAZAH-%s-%s.pdf", safeBase, newNisn)
		localPath := filepath.Join(tmpDir, fmt.Sprintf("%d_%s", time.Now().UnixNano(), newFilename))
		if err := c.SaveUploadedFile(fileHeader, localPath); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file sementara"})
			return
		}
		defer os.Remove(localPath)

		if !helper.IsValidPDF(localPath) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File PDF tidak valid atau rusak"})
			return
		}

		// --- VALIDASI OCR ---
		ocrOutput, err := helper.ScanOCR(localPath)
		if err != nil {
			fmt.Printf("[WARNING] OCR Gagal: %v\n", err)
		} else {
			var ocrData map[string]string
			if jsonErr := json.Unmarshal([]byte(ocrOutput), &ocrData); jsonErr == nil {
				ocrNisn := strings.TrimSpace(ocrData["nisn"])
				ocrNoIjazah := strings.TrimSpace(ocrData["no_ijazah"])

				// 1. Cek NISN File vs Input
				if ocrNisn != "" && ocrNisn != newNisn {
					c.JSON(http.StatusConflict, EditIjazahResponse{
						Error:   fmt.Sprintf("NISN dari file ijazah (%s) tidak cocok dengan NISN data yang diedit (%s). File ini bukan milik %s.", ocrNisn, newNisn, existing.NamaSiswa),
						Message: "Validasi file gagal.",
					})
					return
				}

				// 2. Cek No Ijazah File vs Input
				// Cek hanya jika input ada isinya (jika user mengosongkan no ijazah, abaikan cek ini)
				if noIjazah != "" && noIjazah != "-" && ocrNoIjazah != "" && ocrNoIjazah != noIjazah {
					c.JSON(http.StatusConflict, EditIjazahResponse{
						Error:   fmt.Sprintf("❌ Nomor Ijazah dari file (%s) tidak cocok dengan Nomor Ijazah data yang diedit (%s).", ocrNoIjazah, noIjazah),
						Message: "Validasi file gagal.",
					})
					return
				}
			}
		}

		// Archive old file (Proses Overwrite yang aman)
		if existing.DriveFileID != "" {
			archiveName := fmt.Sprintf("%s+archive+%s.pdf",
				strings.TrimSuffix(existing.NamaFile, filepath.Ext(existing.NamaFile)),
				time.Now().Format("20060102-150405"))
			_ = helper.RenameFile(storageType, existing.DriveFileID, archiveName)
			if arsipFolder := config.GetEnv("FOLDER_ARSIP_ID", ""); arsipFolder != "" {
				_ = helper.MoveFile(storageType, existing.DriveFileID, arsipFolder)
			}
		}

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

		updates["nama_file"] = newFilename
		updates["link_drive"] = up.Link
		updates["drive_file_id"] = up.FileID
		updates["storage_type"] = storageType

		isChanged = true
	}

	if !isChanged {
		c.JSON(http.StatusOK, EditIjazahResponse{Message: "Tidak ada perubahan data"})
		return
	}

	// 1. Simpan Log
	_ = config.DB.Create(&log)

	// 2. Update DB
	if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data ijazah"})
		return
	}

	config.DB.Where("id = ?", id).First(&existing)

	c.JSON(http.StatusOK, EditIjazahResponse{
		Message:   "Data ijazah berhasil diperbarui",
		OldNisn:   existing.NISN,
		NewNisn:   existing.NISN,
		LinkDrive: existing.LinkDrive,
	})
}
