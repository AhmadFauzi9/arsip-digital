// backend/controllers/updateBatchSKLController.go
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
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// BatchUpdateSKLItem mendefinisikan struktur data untuk setiap item dalam batch update.
type BatchUpdateSKLItem struct {
	ID           uint   `json:"id"`
	NamaSiswa    string `json:"nama_siswa"`
	NISN         string `json:"nisn"`
	TempatLahir  string `json:"tempat_lahir"`
	TanggalLahir string `json:"tanggal_lahir"` // format YYYY-MM-DD
	Kelas        string `json:"kelas"`
	TahunLulus   string `json:"tahun_lulus"`
	Keterangan   string `json:"keterangan"`
	StorageType  string `json:"storage_type"`
	FilePath     string `json:"file_path"` // path server opsional ke file PDF untuk diupload
}

// BatchUpdateSKLRequest adalah payload untuk permintaan batch update.
type BatchUpdateSKLRequest struct {
	Items []BatchUpdateSKLItem `json:"items"`
}

// BatchUpdateSKLResponse adalah respons setelah pemrosesan batch update.
type BatchUpdateSKLResponse struct {
	Message      string               `json:"message"`
	TotalItems   int                  `json:"total_items"`
	SuccessCount int                  `json:"success_count"`
	FailedItems  []BatchFailedSKLItem `json:"failed_items"`
}

// BatchFailedSKLItem mendefinisikan detail item yang gagal divalidasi.
type BatchFailedSKLItem struct {
	ID     uint   `json:"id"`
	NISN   string `json:"nisn"`
	Reason string `json:"reason"`
}

// UpdateBatchSKL menangani pembaruan data SKL secara batch (update DB dan upload file).
func UpdateBatchSKL(c *gin.Context) {
	// 1. Validasi Role
	role := c.GetString("role")
	if role != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Hanya admin yang dapat mengedit data SKL secara batch"})
		return
	}

	// 2. Binding Request
	var req BatchUpdateSKLRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Request batch tidak valid", "details": err.Error()})
		return
	}

	nisnRegex := regexp.MustCompile(`^\d{10}$`)

	userID := c.GetFloat64("user_id")
	successCount := 0
	failedItems := []BatchFailedSKLItem{}

	// 3. Iterasi Item Batch
	for _, it := range req.Items {
		// 3.1. Cari Data Existing
		var existing models.SKL
		if err := config.DB.Where("id = ?", it.ID).First(&existing).Error; err != nil {
			failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: it.NISN, Reason: "Data SKL tidak ditemukan"})
			continue
		}

		// 3.2. Sanitasi & Normalisasi Data Input
		newNisn := strings.TrimSpace(it.NISN)
		nama := helper.SanitizeUTF8(strings.TrimSpace(it.NamaSiswa))
		tempat := helper.SanitizeUTF8(strings.TrimSpace(it.TempatLahir))
		tanggal := strings.TrimSpace(it.TanggalLahir)
		kelas := helper.SanitizeUTF8(strings.TrimSpace(it.Kelas))
		tahun := helper.NormalizeTahunLulus(strings.TrimSpace(it.TahunLulus))
		keterangan := helper.NormalizeKeterangan(helper.SanitizeUTF8(it.Keterangan))
		storageType := strings.ToUpper(strings.TrimSpace(it.StorageType))

		// Map untuk melacak field yang berubah
		updates := make(map[string]any)
		isMetadataChanged := false

		// 3.3. Validasi & Penyiapan Data
		// Menggunakan data input jika ada, jika tidak, gunakan data existing
		finalNisn := existing.NISN
		if newNisn != "" {
			if len(newNisn) > 10 || !nisnRegex.MatchString(newNisn) {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: it.NISN, Reason: "NISN tidak valid (harus 10 digit angka)"})
				continue
			}
			finalNisn = newNisn
		}

		finalNama := existing.NamaSiswa
		if nama != "" {
			finalNama = strings.ToUpper(nama)
		} else {
			finalNama = existing.NamaSiswa
		}

		finalTempat := existing.TempatLahir
		if tempat != "" {
			finalTempat = helper.CapitalizeWords(tempat)
		}

		finalKelas := existing.Kelas
		if kelas != "" {
			finalKelas = strings.ToUpper(kelas)
		}

		finalTahun := existing.TahunLulus
		if tahun != "" {
			finalTahun = tahun
		}

		finalKeterangan := existing.Keterangan
		if keterangan != "" {
			finalKeterangan = helper.CapitalizeWords(keterangan)
		}

		// Validasi Tahun
		if finalTahun == "" {
			failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "Tahun Lulus tidak boleh kosong"})
			continue
		}

		// Pengecekan Duplikasi NISN (jika NISN berubah)
		if finalNisn != existing.NISN {
			var temp models.SKL
			if err := config.DB.Where("nisn = ? AND id != ?", finalNisn, existing.ID).First(&temp).Error; err == nil {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "NISN baru sudah digunakan oleh SKL lain"})
				continue
			}
		}

		// Tanggal Lahir
		parsedTanggal := existing.TanggalLahir
		tanggalLahirExistingFormat := existing.TanggalLahir.Format("2006-01-02")
		tanggalUpdated := false

		if tanggal != "" {
			if pt, err := helper.ParseTanggalLahir(tanggal); err == nil {
				parsedTanggal = pt
				if parsedTanggal.Format("2006-01-02") != tanggalLahirExistingFormat {
					updates["tanggal_lahir"] = parsedTanggal
					isMetadataChanged = true
					tanggalUpdated = true
				}
			} else {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: fmt.Sprintf("Format tanggal lahir tidak valid: %v", err)})
				continue
			}
		}

		// 3.4. Deteksi dan Siapkan Perubahan Metadata
		if finalNisn != existing.NISN {
			updates["nisn"] = finalNisn
			isMetadataChanged = true
		}
		if finalNama != existing.NamaSiswa {
			updates["nama_siswa"] = finalNama
			isMetadataChanged = true
		}
		if finalTempat != existing.TempatLahir {
			updates["tempat_lahir"] = finalTempat
			isMetadataChanged = true
		}
		if finalKelas != existing.Kelas {
			updates["kelas"] = finalKelas
			isMetadataChanged = true
		}
		if finalTahun != existing.TahunLulus {
			updates["tahun_lulus"] = finalTahun
			isMetadataChanged = true
		}
		if finalKeterangan != existing.Keterangan {
			updates["keterangan"] = finalKeterangan
			isMetadataChanged = true
		}

		if isMetadataChanged {
			updates["uploaded_by"] = uint(userID)
		}

		// Tentukan final storage type
		if storageType == "" {
			storageType = strings.ToUpper(strings.TrimSpace(existing.StorageType))
		}
		if storageType == "" {
			storageType = strings.ToUpper(strings.TrimSpace(helper.GetCurrentStorageType()))
		}
		if storageType == "" {
			storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
		}

		isFileUpdated := false

		// 3.5. Logika Upload dan Validasi OCR
		if it.FilePath != "" {
			isFileUpdated = true

			// Validasi File
			if !strings.HasSuffix(strings.ToLower(it.FilePath), ".pdf") {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "Hanya file PDF yang diizinkan"})
				continue
			}
			if !helper.IsValidPDF(it.FilePath) {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "File PDF tidak valid atau rusak"})
				continue
			}

			// 1. Lakukan OCR untuk Validasi & Sinkronisasi
			ocrOutput, err := helper.ScanOCR(it.FilePath)
			if err != nil {
				fmt.Printf("[WARNING] OCR untuk ID %d Gagal: %v\n", it.ID, err)
			} else {
				var ocrData map[string]string
				if jsonErr := json.Unmarshal([]byte(ocrOutput), &ocrData); jsonErr == nil {
					ocrNisn := strings.TrimSpace(ocrData["nisn"])

					// ❌ Pengecekan Kritis: NISN File vs NISN Input/Existing
					if ocrNisn != "" && ocrNisn != finalNisn {
						pesanError := fmt.Sprintf(`NISN (%s) dari file SKL tidak cocok dengan NISN "%s".`,
							ocrNisn,
							finalNama)

						failedItems = append(failedItems, BatchFailedSKLItem{
							ID:     it.ID,
							NISN:   finalNisn,
							Reason: "Validasi file gagal: " + pesanError,
						})
						continue
					}

					// Sinkronisasi data dari OCR (sama seperti di UpdateSKLController)
					// Tempat Lahir
					if ocrData["tempat_lahir"] != "" {
						ocrTempat := helper.CapitalizeWords(ocrData["tempat_lahir"])
						if finalTempat == existing.TempatLahir || finalTempat != ocrTempat {
							updates["tempat_lahir"] = ocrTempat
							isMetadataChanged = true
						}
					}
					// Tanggal Lahir
					if ocrData["tanggal_lahir"] != "" {
						if parsed, perr := helper.ParseTanggalLahir(ocrData["tanggal_lahir"]); perr == nil {
							ocrTanggalFormat := parsed.Format("2006-01-02")
							if !tanggalUpdated || parsedTanggal.Format("2006-01-02") != ocrTanggalFormat {
								updates["tanggal_lahir"] = parsed
								isMetadataChanged = true
							}
						}
					}
					// Kelas
					if ocrData["kelas"] != "" {
						ocrKelas := strings.ToUpper(ocrData["kelas"])
						if finalKelas == existing.Kelas || finalKelas != ocrKelas {
							updates["kelas"] = ocrKelas
							isMetadataChanged = true
						}
					}
					// Tahun Lulus
					if ocrData["tahun_lulus"] != "" && finalTahun == existing.TahunLulus { // Hanya timpa jika input kosong
						ocrTahun := helper.NormalizeTahunLulus(ocrData["tahun_lulus"])
						if ocrTahun != "" && ocrTahun != existing.TahunLulus {
							updates["tahun_lulus"] = ocrTahun
							isMetadataChanged = true
						}
					}
				}
			}

			// 2. Lanjutkan Proses Upload
			f, err := os.Open(it.FilePath)
			if err == nil {
				func() {
					defer f.Close()
					// Arsipkan file lama sebelum diupload
					if existing.DriveFileID != "" {
						archiveName := fmt.Sprintf("%s+archive+%s.pdf",
							strings.TrimSuffix(existing.NamaFile, filepath.Ext(existing.NamaFile)),
							time.Now().Format("20060102-150405"))
						_ = helper.RenameFile(storageType, existing.DriveFileID, archiveName)
						if arsipFolder := config.GetEnv("FOLDER_ARSIP_ID", ""); arsipFolder != "" {
							_ = helper.DeleteFile(existing.StorageType, existing.DriveFileID)
						}
					}

					ext := filepath.Ext(it.FilePath)
					newFilename := fmt.Sprintf("SKL-%s-%s%s", helper.SanitizeFileName(finalNama), finalNisn, ext)

					up, err := helper.UploadFile(storageType, f, newFilename, "")

					if err == nil {
						// Tandai field file yang berubah
						updates["link_drive"] = up.Link
						updates["drive_file_id"] = up.FileID
						updates["storage_type"] = storageType
						updates["nama_file"] = newFilename
					} else {
						fmt.Printf("[ERROR] Gagal upload file untuk ID %d: %v\n", it.ID, err)
						failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: fmt.Sprintf("Gagal upload ke %s", storageType)})
						return // Keluar dari func anonim, melanjutkan ke item batch berikutnya
					}
				}()
			} else {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: fmt.Sprintf("Gagal membuka file path: %v", err)})
				continue
			}
		}
		// === [AKHIR LOGIKA UPLOAD] ===

		// 3.6. Pengecekan Akhir & Simpan ke DB
		if len(updates) == 0 && !isFileUpdated {
			// Tidak ada perubahan yang terdeteksi.
			successCount++
			continue
		}

		// ❌ LOGIKA LOGGING PERUBAHAN DIBUANG DI SINI
		// Tidak ada config.DB.Create(&log) karena SKL tidak memiliki tabel log perubahan

		// Simpan Perubahan (Hanya field yang ada di map 'updates')
		if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
			failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: fmt.Sprintf("Gagal menyimpan ke DB: %v", err)})
			continue
		}

		successCount++
	}

	// 4. Kirim Respon
	c.JSON(http.StatusOK, BatchUpdateSKLResponse{
		Message:      "Update batch SKL selesai. Cek detail kegagalan jika ada.",
		TotalItems:   len(req.Items),
		SuccessCount: successCount,
		FailedItems:  failedItems,
	})
}
