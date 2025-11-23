// backend/controllers/updateSKLController.go
package arsip_skls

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

type UpdateSKLRequest struct {
	NamaSiswa         string `json:"nama_siswa"`
	NISN              string `json:"nisn"`
	TempatLahir       string `json:"tempat_lahir"`
	TanggalLahir      string `json:"tanggal_lahir"`
	Kelas             string `json:"kelas"`
	TahunLulus        string `json:"tahun_lulus"`
	Keterangan        string `json:"keterangan"`
	ConfirmNisnChange bool   `json:"confirm_nisn_change"`
	StorageType       string `json:"storage_type"`
}

type UpdateSKLResponse struct {
	Message            string `json:"message"`
	RequireNisnConfirm bool   `json:"require_nisn_confirm,omitempty"`
	Error              string `json:"error,omitempty"`
	OldNisn            string `json:"old_nisn,omitempty"`
	NewNisn            string `json:"new_nisn,omitempty"`
	StorageType        string `json:"storage_type,omitempty"`
}

func UpdateSKL(c *gin.Context) {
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

	var input UpdateSKLRequest
	fileHeader, fileErr := c.FormFile("file")
	if fileErr != nil {
		if fh2, err2 := c.FormFile("file_skl"); err2 == nil {
			fileHeader = fh2
			fileErr = nil
		}
	}

	// ✅ Support multipart / JSON
	if fileHeader != nil || strings.Contains(c.Request.Header.Get("Content-Type"), "multipart/form-data") {
		input.NISN = c.PostForm("nisn")
		input.NamaSiswa = c.PostForm("nama_siswa")
		input.TempatLahir = c.PostForm("tempat_lahir")
		input.TanggalLahir = c.PostForm("tanggal_lahir")
		input.Kelas = c.PostForm("kelas")
		input.TahunLulus = c.PostForm("tahun_lulus")
		input.Keterangan = c.PostForm("keterangan")
		input.ConfirmNisnChange = c.PostForm("confirm_nisn_change") == "true"
		input.StorageType = c.PostForm("storage_type")
	} else {
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Payload tidak valid", "details": err.Error()})
			return
		}
	}

	// === Sanitasi & normalisasi data ===
	newNisn := strings.TrimSpace(input.NISN)
	nama := helper.SanitizeUTF8(strings.TrimSpace(input.NamaSiswa))
	tempat := helper.SanitizeUTF8(strings.TrimSpace(input.TempatLahir))
	tanggal := input.TanggalLahir
	kelas := helper.SanitizeUTF8(strings.TrimSpace(input.Kelas))
	tahun := helper.NormalizeTahunLulus(strings.TrimSpace(input.TahunLulus))
	keterangan := helper.NormalizeKeterangan(helper.SanitizeUTF8(input.Keterangan))
	confirmNisnChange := input.ConfirmNisnChange

	// === Resolve storage type ===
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

	// === Validasi (Tetap) ===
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
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Format tanggal lahir tidak valid: %v", err)})
		return
	}

	// Validasi tahun
	tahunParts := strings.Split(tahun, "-")
	if len(tahunParts) != 2 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tahun angkatan tidak valid (harus YYYY-YYYY)"})
		return
	}
	tMulai, e1 := strconv.Atoi(tahunParts[0])
	tSelesai, e2 := strconv.Atoi(tahunParts[1])
	if e1 != nil || e2 != nil || tMulai < 1900 || tSelesai > time.Now().Year()+5 || tMulai >= tSelesai {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Rentang tahun angkatan tidak valid"})
		return
	}

	// === Konfirmasi perubahan NISN (Tetap) ===
	nisnChanged := newNisn != existing.NISN
	if nisnChanged && !confirmNisnChange {
		c.JSON(http.StatusOK, UpdateSKLResponse{
			Message:            fmt.Sprintf("NISN akan diubah dari %s menjadi %s. Lanjutkan?", existing.NISN, newNisn),
			RequireNisnConfirm: true,
			OldNisn:            existing.NISN,
			NewNisn:            newNisn,
			StorageType:        storageType,
		})
		return
	}
	if nisnChanged {
		var temp models.SKL
		if err := config.DB.Where("nisn = ? AND id != ?", newNisn, existing.ID).First(&temp).Error; err == nil {
			c.JSON(http.StatusConflict, gin.H{"error": "NISN baru sudah digunakan oleh SKL lain"})
			return
		}
	}

	// ⭐️ Inisialisasi map untuk update
	updates := make(map[string]any)

	// === Deteksi dan Siapkan Perubahan Metadata ===
	upperNama := strings.ToUpper(nama)
	upperKelas := strings.ToUpper(kelas)
	capitalizedTempat := helper.CapitalizeWords(tempat)
	capitalizedKeterangan := helper.CapitalizeWords(keterangan)

	// Perbandingan field
	if upperNama != existing.NamaSiswa {
		updates["nama_siswa"] = upperNama
	}
	if newNisn != existing.NISN {
		updates["nisn"] = newNisn
	}
	if capitalizedTempat != existing.TempatLahir {
		updates["tempat_lahir"] = capitalizedTempat
	}
	// Bandingkan tanggal (hanya bagian tanggal)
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
	// Tambahkan UpdatedBy jika ada perubahan metadata
	if len(updates) > 0 {
		updates["uploaded_by"] = uint(userID)
	}

	isChanged := len(updates) > 0

	// === Upload file baru (modular & sinkronisasi data file) ===
	if fileHeader != nil {

		// ... (Validasi & Max Size) ...
		if !strings.HasSuffix(strings.ToLower(fileHeader.Filename), ".pdf") {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Hanya file PDF yang diizinkan"})
			return
		}
		maxSizeMB, _ := strconv.Atoi(config.GetEnv("MAX_UPLOAD_SIZE_MB_FILE_SKL", "2"))
		if fileHeader.Size > int64(maxSizeMB)*1024*1024 {
			c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Ukuran file melebihi %dMB", maxSizeMB)})
			return
		}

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

		// --- BAGIAN PERBAIKAN: VALIDASI DENGAN OCR & PENGGUNAAN DATA ---
		ocrOutput, err := helper.ScanOCR(localPath)
		if err != nil {
			fmt.Printf("[WARNING] OCR Gagal: %v\n", err)
		} else {
			var ocrData map[string]string
			if jsonErr := json.Unmarshal([]byte(ocrOutput), &ocrData); jsonErr == nil {
				ocrNisn := strings.TrimSpace(ocrData["nisn"])

				// ❌ Pengecekan Kritis: NISN File vs NISN Input
				if ocrNisn != "" && ocrNisn != newNisn {
					// PENTING: Batalkan seluruh proses update
					c.JSON(http.StatusConflict, UpdateSKLResponse{
						Error:   fmt.Sprintf("NISN (%s) dari file SKL tidak cocok dengan NISN (%s).", ocrNisn, nama),
						Message: "Validasi file gagal.",
					})
					return
				}

				// --- Perbaikan Logika OCR: Hanya Timpa jika input user kosong atau berbeda ---
				// Tempat Lahir
				if ocrData["tempat_lahir"] != "" {
					ocrTempat := helper.CapitalizeWords(ocrData["tempat_lahir"])
					if capitalizedTempat == "" || capitalizedTempat != ocrTempat {
						updates["tempat_lahir"] = ocrTempat
					}
				}

				// Tanggal Lahir
				if ocrData["tanggal_lahir"] != "" {
					if parsed, perr := helper.ParseTanggalLahir(ocrData["tanggal_lahir"]); perr == nil {
						ocrTanggalFormat := parsed.Format("2006-01-02")
						// Hanya timpa jika input tanggal kosong ATAU hasil OCR berbeda dari input yang sudah dinormalisasi
						if tanggal == "" || parsedTanggalFormat != ocrTanggalFormat {
							updates["tanggal_lahir"] = parsed
						}
					}
				}

				// Kelas
				if ocrData["kelas"] != "" {
					ocrKelas := strings.ToUpper(ocrData["kelas"])
					if upperKelas == "" || upperKelas != ocrKelas {
						updates["kelas"] = ocrKelas
					}
				}

				// ❌ PENTING: Perbaikan Tahun Lulus. Prioritaskan Tahun dari Input/Existing.
				// Hanya gunakan OCR jika tahun dari input kosong DAN hasil OCR valid.
				// Jika 'tahun' sudah terisi ('2024-2025'), JANGAN timpa dengan hasil OCR
				if ocrData["tahun_lulus"] != "" && tahun == "" {
					ocrTahun := helper.NormalizeTahunLulus(ocrData["tahun_lulus"])
					if ocrTahun != "" && ocrTahun != existing.TahunLulus {
						updates["tahun_lulus"] = ocrTahun
					}
				}
			}
		}
		// --- AKHIR VALIDASI DENGAN OCR ---

		// Arsipkan file lama (Pindah ke sini, setelah dipastikan file baru valid)
		if existing.DriveFileID != "" {
			archiveName := fmt.Sprintf("%s+archive+%s.pdf",
				strings.TrimSuffix(existing.NamaFile, filepath.Ext(existing.NamaFile)),
				time.Now().Format("20060102-150405"))
			_ = helper.RenameFile(storageType, existing.DriveFileID, archiveName)
			if arsipFolder := config.GetEnv("FOLDER_ARSIP_ID", ""); arsipFolder != "" {
				_ = helper.DeleteFile(existing.StorageType, existing.DriveFileID)
			}
		}

		// Lanjutkan upload setelah validasi OCR berhasil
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

		// Tambahkan metadata file ke map updates (sinkronisasi)
		updates["nama_file"] = newFilename
		updates["link_drive"] = up.Link
		updates["drive_file_id"] = up.FileID
		updates["storage_type"] = storageType

		// Set isChanged karena file diupload
		isChanged = true
	}

	// === Cek Akhir dan Simpan Perubahan ke DB (Dioptimalkan) ===
	if !isChanged {
		c.JSON(http.StatusOK, UpdateSKLResponse{Message: "Tidak ada perubahan data"})
		return
	}

	// Gunakan Updates() untuk hanya mengubah field yang ada di map
	if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data SKL"})
		return
	}

	// Ambil data terbaru setelah Updates() agar response sinkron
	config.DB.Where("id = ?", id).First(&existing)

	c.JSON(http.StatusOK, UpdateSKLResponse{
		Message:     "Data SKL berhasil diperbarui",
		StorageType: existing.StorageType,
	})
}
