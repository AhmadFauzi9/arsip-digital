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
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// === Struct Definition (Sama Persis) ===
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

type BatchUpdateSKLRequest struct {
	Items []BatchUpdateSKLItem `json:"items"`
}

type BatchUpdateSKLResponse struct {
	Message      string               `json:"message"`
	TotalItems   int                  `json:"total_items"`
	SuccessCount int                  `json:"success_count"`
	FailedItems  []BatchFailedSKLItem `json:"failed_items"`
}

type BatchFailedSKLItem struct {
	ID     uint   `json:"id"`
	NISN   string `json:"nisn"`
	Reason string `json:"reason"`
}

// === Controller ===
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

		updates := make(map[string]any)
		isMetadataChanged := false

		// 3.3. Validasi & Penyiapan Data (Logic Mapping)
		finalNisn := existing.NISN
		if newNisn != "" {
			if len(newNisn) > 10 || !nisnRegex.MatchString(newNisn) {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: it.NISN, Reason: "NISN tidak valid (harus 10 digit)"})
				continue
			}
			finalNisn = newNisn
		}

		finalNama := existing.NamaSiswa
		if nama != "" {
			finalNama = strings.ToUpper(nama)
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

		if finalTahun == "" {
			failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "Tahun Lulus kosong"})
			continue
		}

		// Cek Duplikasi NISN
		if finalNisn != existing.NISN {
			var temp models.SKL
			if err := config.DB.Where("nisn = ? AND id != ?", finalNisn, existing.ID).First(&temp).Error; err == nil {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "NISN baru sudah digunakan"})
				continue
			}
		}

		// Tanggal Lahir Logic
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
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "Format tanggal salah"})
				continue
			}
		}

		// 3.4. Deteksi Perubahan Metadata
		if finalNisn != existing.NISN {
			updates["nisn"], isMetadataChanged = finalNisn, true
		}
		if finalNama != existing.NamaSiswa {
			updates["nama_siswa"], isMetadataChanged = finalNama, true
		}
		if finalTempat != existing.TempatLahir {
			updates["tempat_lahir"], isMetadataChanged = finalTempat, true
		}
		if finalKelas != existing.Kelas {
			updates["kelas"], isMetadataChanged = finalKelas, true
		}
		if finalTahun != existing.TahunLulus {
			updates["tahun_lulus"], isMetadataChanged = finalTahun, true
		}
		if finalKeterangan != existing.Keterangan {
			updates["keterangan"], isMetadataChanged = finalKeterangan, true
		}

		if isMetadataChanged {
			updates["uploaded_by"] = uint(userID)
		}

		// Resolve Storage Type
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

		// 3.5. Logika Upload dan Validasi OCR (MODIFIED)
		if it.FilePath != "" {
			isFileUpdated = true

			// Validasi Ekstensi
			if !strings.HasSuffix(strings.ToLower(it.FilePath), ".pdf") {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "Hanya file PDF"})
				continue
			}
			// Validasi Header PDF
			if !helper.IsValidPDF(it.FilePath) {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "File PDF rusak"})
				continue
			}

			// --- 1. PROSES OCR ---
			ocrResult, err := helper.ScanOCR(it.FilePath)
			if err != nil {
				fmt.Printf("[WARNING] OCR untuk ID %d Gagal: %v\n", it.ID, err)
			} else {
				ocrNisn := strings.TrimSpace(ocrResult.NISN)

				// ❌ Pengecekan Kritis: NISN
				if ocrNisn != "" && ocrNisn != finalNisn {
					pesanError := fmt.Sprintf("NISN File (%s) != Input (%s)", ocrNisn, finalNisn)
					failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: pesanError})
					continue
				}

				// ❌ Pengecekan Kritis: Jenis Dokumen
				if ocrResult.JenjangPendidikan == "IJAZAH" {
					failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "File terdeteksi sebagai IJAZAH"})
					continue
				}

				// --- Sinkronisasi Data Metadata (Opsional) ---
				// Isi data yang masih kosong/default dari hasil OCR
				if ocrResult.TempatLahir != "" {
					ocrTempat := helper.CapitalizeWords(ocrResult.TempatLahir)
					if finalTempat == existing.TempatLahir || finalTempat != ocrTempat {
						updates["tempat_lahir"] = ocrTempat
						isMetadataChanged = true
					}
				}
				if ocrResult.TanggalLahir != "" {
					if parsed, perr := helper.ParseTanggalLahir(ocrResult.TanggalLahir); perr == nil {
						ocrFormat := parsed.Format("2006-01-02")
						if !tanggalUpdated || parsedTanggal.Format("2006-01-02") != ocrFormat {
							updates["tanggal_lahir"] = parsed
							isMetadataChanged = true
						}
					}
				}
				if ocrResult.TahunLulus != "" && finalTahun == existing.TahunLulus {
					tlClean := strings.ReplaceAll(ocrResult.TahunLulus, "/", "-")
					updates["tahun_lulus"] = tlClean
					isMetadataChanged = true
				}
			}

			// --- 2. Lanjutkan Proses Upload ---
			f, err := os.Open(it.FilePath)
			if err == nil {
				func() {
					defer f.Close()
					// Archive Old File
					if existing.DriveFileID != "" {
						archiveName := fmt.Sprintf("%s+archive+%s.pdf", strings.TrimSuffix(existing.NamaFile, filepath.Ext(existing.NamaFile)), time.Now().Format("20060102-150405"))
						_ = helper.RenameFile(storageType, existing.DriveFileID, archiveName)
						if arsipFolder := config.GetEnv("FOLDER_ARSIP_ID", ""); arsipFolder != "" {
							_ = helper.DeleteFile(existing.StorageType, existing.DriveFileID)
						}
					}

					ext := filepath.Ext(it.FilePath)
					newFilename := fmt.Sprintf("SKL-%s-%s%s", helper.SanitizeFileName(finalNama), finalNisn, ext)

					up, err := helper.UploadFile(storageType, f, newFilename, "")

					if err == nil {
						updates["nama_file"] = newFilename
						updates["link_drive"] = up.Link
						updates["drive_file_id"] = up.FileID
						updates["storage_type"] = storageType
					} else {
						failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "Gagal upload cloud"})
						return
					}
				}()
				// Cek error dalam anonymous func (via failedItems check)
				if len(failedItems) > 0 && failedItems[len(failedItems)-1].ID == it.ID {
					continue
				}
			} else {
				failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "Gagal buka file path"})
				continue
			}
		}

		// 3.6. Simpan Perubahan
		if len(updates) == 0 && !isFileUpdated {
			successCount++
			continue
		}

		if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
			failedItems = append(failedItems, BatchFailedSKLItem{ID: it.ID, NISN: finalNisn, Reason: "Gagal update DB"})
			continue
		}

		successCount++
	}

	// 4. Response
	c.JSON(http.StatusOK, BatchUpdateSKLResponse{
		Message:      "Update batch SKL selesai.",
		TotalItems:   len(req.Items),
		SuccessCount: successCount,
		FailedItems:  failedItems,
	})
}
