package arsip_skls

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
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

type UpdateSKLRequest struct {
	NamaSiswa            string `json:"nama_siswa"`
	NISN                 string `json:"nisn"`
	TempatLahir          string `json:"tempat_lahir"`
	TanggalLahir         string `json:"tanggal_lahir"`
	Kelas                string `json:"kelas"`
	TahunLulus           string `json:"tahun_lulus"`
	Keterangan           string `json:"keterangan"`
	ConfirmNisnChange    bool   `json:"confirm_nisn_change"`
	ConfirmFileOverwrite bool   `json:"confirm_file_overwrite"` // Added: Fitur Ijazah
	StorageType          string `json:"storage_type"`
}

type UpdateSKLResponse struct {
	Message            string `json:"message"`
	RequireNisnConfirm bool   `json:"require_nisn_confirm,omitempty"`
	RequireFileConfirm bool   `json:"require_file_confirm,omitempty"` // Added: Fitur Ijazah
	Error              string `json:"error,omitempty"`
	OldNisn            string `json:"old_nisn,omitempty"`
	NewNisn            string `json:"new_nisn,omitempty"`
	StorageType        string `json:"storage_type,omitempty"`
	LinkDrive          string `json:"link_drive,omitempty"`
}

func UpdateSKL(c *gin.Context) {
	// 1. Validasi Role
	role := c.GetString("role")
	if role != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Hanya admin yang dapat mengedit data SKL"})
		return
	}

	id := c.Param("id")
	var existing models.SKL
	if err := config.DB.Where("id = ?", id).First(&existing).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data SKL tidak ditemukan"})
		return
	}

	userID := c.GetFloat64("user_id")

	// 2. Binding Input
	var input UpdateSKLRequest
	fileHeader, fileErr := c.FormFile("file")
	if fileErr != nil {
		if fh2, err2 := c.FormFile("file_skl"); err2 == nil {
			fileHeader = fh2
			fileErr = nil
		}
	}

	// Support Multipart Form & JSON
	isMultipart := fileHeader != nil || strings.Contains(c.Request.Header.Get("Content-Type"), "multipart/form-data")

	if isMultipart {
		input.NISN = c.PostForm("nisn")
		input.NamaSiswa = c.PostForm("nama_siswa")
		input.TempatLahir = c.PostForm("tempat_lahir")
		input.TanggalLahir = c.PostForm("tanggal_lahir")
		input.Kelas = c.PostForm("kelas")
		input.TahunLulus = c.PostForm("tahun_lulus")
		input.Keterangan = c.PostForm("keterangan")
		input.ConfirmNisnChange = c.PostForm("confirm_nisn_change") == "true" || c.PostForm("ConfirmNisnChange") == "true"
		input.ConfirmFileOverwrite = c.PostForm("confirm_file_overwrite") == "true" || c.PostForm("ConfirmFileOverwrite") == "true"
		input.StorageType = c.PostForm("storage_type")
	} else {
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Payload tidak valid", "details": err.Error()})
			return
		}
	}

	// === VALIDASI UKURAN FILE (Dipindah ke awal agar efisien seperti Ijazah) ===
	if fileHeader != nil {
		maxSizeMBStr := config.GetEnv("MAX_UPLOAD_SIZE_MB_FILE_SKL", "2")
		maxSizeMB, _ := strconv.Atoi(maxSizeMBStr)
		if maxSizeMB == 0 {
			maxSizeMB = 2
		}

		if fileHeader.Size > int64(maxSizeMB)*1024*1024 {
			c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Ukuran file melebihi batas %dMB", maxSizeMB)})
			return
		}
	}

	// 3. Sanitasi
	newNisn := strings.TrimSpace(input.NISN)
	nama := helper.SanitizeUTF8(strings.TrimSpace(input.NamaSiswa))
	tempat := helper.SanitizeUTF8(strings.TrimSpace(input.TempatLahir))
	tanggal := input.TanggalLahir
	kelas := helper.SanitizeUTF8(strings.TrimSpace(input.Kelas))
	tahun := helper.NormalizeTahunLulus(strings.TrimSpace(input.TahunLulus))
	keterangan := helper.NormalizeKeterangan(helper.SanitizeUTF8(input.Keterangan))

	storageType := strings.ToUpper(strings.TrimSpace(input.StorageType))
	if storageType == "" {
		storageType = strings.ToUpper(strings.TrimSpace(existing.StorageType))
	}
	if storageType == "" {
		storageType = strings.ToUpper(strings.TrimSpace(helper.GetCurrentStorageType()))
	}
	if storageType == "" {
		storageType = strings.ToUpper(config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX"))
	}

	// 4. Validasi Dasar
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
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Format tanggal lahir tidak valid: %v", err)})
		return
	}

	// Validasi tahun
	tahunParts := strings.Split(tahun, "-")
	if len(tahunParts) != 2 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun angkatan tidak valid (harus YYYY-YYYY)"})
		return
	}

	// 5. Cek Perubahan NISN
	nisnChanged := newNisn != existing.NISN
	if nisnChanged {
		var temp models.SKL
		if err := config.DB.Where("nisn = ? AND id != ?", newNisn, existing.ID).First(&temp).Error; err == nil {
			c.JSON(http.StatusConflict, gin.H{"error": fmt.Sprintf("NISN %s sudah digunakan oleh SKL lain", newNisn)})
			return
		}

		if !input.ConfirmNisnChange {
			c.JSON(http.StatusOK, UpdateSKLResponse{
				Message:            fmt.Sprintf("NISN akan diubah dari %s menjadi %s. Lanjutkan?", existing.NISN, newNisn),
				RequireNisnConfirm: true,
				OldNisn:            existing.NISN,
				NewNisn:            newNisn,
				StorageType:        storageType,
			})
			return
		}
	}

	// 6. Cek Konfirmasi Overwrite File (Flow Ijazah)
	if fileHeader != nil && existing.DriveFileID != "" && !input.ConfirmFileOverwrite {
		c.JSON(http.StatusOK, UpdateSKLResponse{
			Message:            "File SKL sudah ada. Timpa dengan yang baru?",
			RequireFileConfirm: true,
			OldNisn:            existing.NISN,
			NewNisn:            newNisn,
		})
		return
	}

	// 7. Siapkan Updates Map
	updates := make(map[string]any)
	upperNama := strings.ToUpper(nama)
	upperKelas := strings.ToUpper(kelas)
	capitalizedTempat := helper.CapitalizeWords(tempat)
	capitalizedKeterangan := helper.CapitalizeWords(keterangan)

	if upperNama != existing.NamaSiswa {
		updates["nama_siswa"] = upperNama
	}
	if newNisn != existing.NISN {
		updates["nisn"] = newNisn
	}
	if capitalizedTempat != existing.TempatLahir {
		updates["tempat_lahir"] = capitalizedTempat
	}
	// Bandingkan tanggal
	tanggalLahirExistingFormat := existing.TanggalLahir.Format("2006-01-02")
	parsedTanggalFormat := parsedTanggal.Format("2006-01-02")
	if parsedTanggalFormat != tanggalLahirExistingFormat {
		updates["tanggal_lahir"] = parsedTanggal
	}

	if upperKelas != existing.Kelas {
		updates["kelas"] = upperKelas
	}
	if tahun != existing.TahunLulus {
		updates["tahun_lulus"] = tahun
	}
	if capitalizedKeterangan != existing.Keterangan {
		updates["keterangan"] = capitalizedKeterangan
	}

	if len(updates) > 0 {
		updates["uploaded_by"] = uint(userID)
	}

	isChanged := len(updates) > 0

	// 8. Upload File Baru
	if fileHeader != nil {
		if !strings.HasSuffix(strings.ToLower(fileHeader.Filename), ".pdf") {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Hanya file PDF yang diizinkan"})
			return
		}

		// (Validasi ukuran sudah dilakukan di step 2)

		tmpDir := filepath.Join("uploads", "skl")
		_ = os.MkdirAll(tmpDir, 0755)
		safeBase := helper.SanitizeFileName(nama)
		newFilename := fmt.Sprintf("SKL-%s-%s.pdf", safeBase, newNisn)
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

		// --- VALIDASI OCR (Improved - Ijazah Style) ---
		ocrResult, err := helper.ScanOCR(localPath)
		if err != nil {
			fmt.Printf("[WARNING] OCR Gagal: %v\n", err)
		} else {
			ocrNisn := strings.TrimSpace(ocrResult.NISN)

			// ❌ Cek NISN (Pesan error disamakan dengan Ijazah)
			if ocrNisn != "" && ocrNisn != newNisn {
				c.JSON(http.StatusConflict, UpdateSKLResponse{
					Error:   fmt.Sprintf("NISN dari file SKL (%s) tidak cocok dengan input (%s). File ini bukan milik %s.", ocrNisn, newNisn, upperNama),
					Message: "Validasi file gagal.",
				})
				return
			}

			// ❌ Cek Jenis Dokumen
			if ocrResult.JenjangPendidikan == "IJAZAH" {
				c.JSON(http.StatusBadRequest, gin.H{"error": "File yang diupload terdeteksi sebagai IJAZAH. Harap upload di menu Ijazah."})
				return
			}

			// --- Auto-fill Metadata (Fitur SKL dipertahankan) ---
			// Tempat Lahir
			if ocrResult.TempatLahir != "" {
				ocrTempat := helper.CapitalizeWords(ocrResult.TempatLahir)
				if (tempat == "" || capitalizedTempat == existing.TempatLahir) && ocrTempat != existing.TempatLahir {
					updates["tempat_lahir"] = ocrTempat
				}
			}

			// Tanggal Lahir
			if ocrResult.TanggalLahir != "" {
				if parsedOCR, perr := helper.ParseTanggalLahir(ocrResult.TanggalLahir); perr == nil {
					ocrFormat := parsedOCR.Format("2006-01-02")
					if tanggal == "" && ocrFormat != tanggalLahirExistingFormat {
						updates["tanggal_lahir"] = parsedOCR
					}
				}
			}

			// Tahun Lulus
			if ocrResult.TahunLulus != "" && (tahun == "" || tahun == existing.TahunLulus) {
				ocrTahun := helper.NormalizeTahunLulus(ocrResult.TahunLulus)
				if ocrTahun != "" && ocrTahun != existing.TahunLulus {
					updates["tahun_lulus"] = ocrTahun
				}
			}
		}
		// --- AKHIR VALIDASI OCR ---

		// Arsipkan file lama
		if existing.DriveFileID != "" {
			archiveName := fmt.Sprintf("%s+archive+%s.pdf",
				strings.TrimSuffix(existing.NamaFile, filepath.Ext(existing.NamaFile)),
				time.Now().Format("20060102-150405"))
			_ = helper.RenameFile(storageType, existing.DriveFileID, archiveName)

			// REQUEST: Tetap gunakan DeleteFile sesuai instruksi
			if arsipFolder := config.GetEnv("FOLDER_ARSIP_ID", ""); arsipFolder != "" {
				_ = helper.DeleteFile(existing.StorageType, existing.DriveFileID)
			}
		}

		// Lanjutkan upload
		f, err := os.Open(localPath)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file untuk upload"})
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

	// 9. Final Save
	if !isChanged {
		c.JSON(http.StatusOK, UpdateSKLResponse{Message: "Tidak ada perubahan data"})
		return
	}

	if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data SKL"})
		return
	}

	// Reload data
	config.DB.Where("id = ?", id).First(&existing)

	c.JSON(http.StatusOK, UpdateSKLResponse{
		Message:     "Data SKL berhasil diperbarui",
		StorageType: existing.StorageType,
		NewNisn:     existing.NISN,
		LinkDrive:   existing.LinkDrive,
	})
}
