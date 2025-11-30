// backend/controllers/updateBatchIjazahController.go
// backend/controllers/updateBatchIjazahController.go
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
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// BatchUpdateIjazahItem dan Request
type BatchUpdateIjazahItem struct {
	ID           uint   `json:"id"`
	NamaSiswa    string `json:"nama_siswa"`
	NISN         string `json:"nisn"`
	Kelas        string `json:"kelas"`
	TempatLahir  string `json:"tempat_lahir"`
	TanggalLahir string `json:"tanggal_lahir"` // DD-MM-YYYY
	TahunLulus   string `json:"tahun_lulus"`
	NoIjazah     string `json:"no_ijazah"`
	NoKeputusan  string `json:"no_keputusan"`
	Keterangan   string `json:"keterangan"`
	StorageType  string `json:"storage_type"`
	FilePath     string `json:"file_path"` // optional: server path to file to upload
}

type BatchUpdateIjazahRequest struct {
	Items []BatchUpdateIjazahItem `json:"items"`
}

type BatchUpdateIjazahResponse struct {
	Message      string            `json:"message"`
	TotalItems   int               `json:"total_items"`
	SuccessCount int               `json:"success_count"`
	FailedItems  []BatchFailedItem `json:"failed_items"`
}

type BatchFailedItem struct {
	ID     uint   `json:"id"`
	NISN   string `json:"nisn"`
	Reason string `json:"reason"`
}

// Helper untuk mengambil nilai string dari pointer dengan aman
func getStringFromPtr(ptr *string) string {
	if ptr == nil {
		return "-"
	}
	return *ptr
}

// EditBatchIjazahByAdmin - batch update berdasarkan pola EditIjazahByAdmin
func UpdateBatchIjazah(c *gin.Context) {
	role := c.GetString("role")
	if role != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Hanya admin yang dapat mengedit data ijazah"})
		return
	}

	var req BatchUpdateIjazahRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Request batch tidak valid", "details": err.Error()})
		return
	}

	userID := c.GetInt("user_id")
	successCount := 0
	failedItems := []BatchFailedItem{}

	for _, it := range req.Items {
		var existing models.ArsipIjazah
		if err := config.DB.Where("id = ?", it.ID).First(&existing).Error; err != nil {
			failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: it.NISN, Reason: "Data ijazah tidak ditemukan"})
			continue
		}

		// Ambil dan bersihkan input
		newNisn := strings.TrimSpace(it.NISN)
		nama := strings.TrimSpace(it.NamaSiswa)
		tempat := strings.TrimSpace(it.TempatLahir)
		tanggal := strings.TrimSpace(it.TanggalLahir)
		kelas := strings.TrimSpace(it.Kelas)
		tahun := strings.TrimSpace(it.TahunLulus)
		keterangan := helper.NormalizeKeterangan(it.Keterangan)
		noIjazahInput := strings.TrimSpace(it.NoIjazah)
		noKeputusan := strings.TrimSpace(it.NoKeputusan)
		storageType := strings.ToUpper(strings.TrimSpace(it.StorageType))

		// Map untuk melacak field yang berubah
		updates := make(map[string]any)

		// Map untuk menampung data log (Sebelum/Sesudah)
		log := models.LogPerubahanIjazah{
			UpdatedBy: uint(userID),
		}

		var parsedTanggal time.Time
		tanggalUpdated := false // Flag untuk TanggalLahir

		// 1. Pengecekan Tanggal Lahir
		if tanggal != "" {
			if pt, err := time.Parse("02-01-2006", tanggal); err == nil {
				// Cek apakah tanggal berubah (hanya bandingkan tanggal, abaikan waktu)
				if pt.Format("2006-01-02") != existing.TanggalLahir.Format("2006-01-02") {
					parsedTanggal = pt
					updates["tanggal_lahir"] = parsedTanggal
					tanggalUpdated = true
				}
			} else {
				parsedTanggal = existing.TanggalLahir // Jika format input salah, gunakan yang existing
			}
		} else {
			parsedTanggal = existing.TanggalLahir // Jika input kosong, gunakan yang existing
		}

		// Inisialisasi log 'Sebelum'
		log.TanggalSebelum = existing.TanggalLahir
		log.TanggalSesudah = parsedTanggal

		// 2. Pengecekan Field String (Metadata)
		upperNama := strings.ToUpper(nama)
		upperKelas := strings.ToUpper(kelas)

		if newNisn != existing.NISN {
			updates["nisn"] = newNisn
			log.NISNSebelum = existing.NISN
			log.NISNSesudah = newNisn
		}
		if upperNama != existing.NamaSiswa {
			updates["nama_siswa"] = upperNama
			log.NamaSebelum = existing.NamaSiswa
			log.NamaSesudah = upperNama
		}
		if tempat != existing.TempatLahir {
			updates["tempat_lahir"] = tempat
			log.TempatSebelum = existing.TempatLahir
			log.TempatSesudah = tempat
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
		if keterangan != existing.Keterangan {
			updates["keterangan"] = keterangan
			log.KeteranganSebelum = existing.Keterangan
			log.KeteranganSesudah = keterangan
		}

		// --- PERBAIKAN LOGIKA NO IJAZAH (Input String vs DB Pointer) ---
		var noIjazahPtr *string
		if noIjazahInput != "" && noIjazahInput != "-" {
			sanitized := helper.SanitizeUTF8(noIjazahInput)
			noIjazahPtr = &sanitized
		}

		// Bandingkan pointer
		isNoIjazahChanged := false
		if existing.NoIjazah == nil && noIjazahPtr != nil {
			isNoIjazahChanged = true
		} else if existing.NoIjazah != nil && noIjazahPtr == nil {
			isNoIjazahChanged = true
		} else if existing.NoIjazah != nil && noIjazahPtr != nil && *existing.NoIjazah != *noIjazahPtr {
			isNoIjazahChanged = true
		}

		if isNoIjazahChanged {
			updates["no_ijazah"] = noIjazahPtr
			// Logging (dereference pointer ke string agar bisa disimpan di log)
			log.NoIjazahSebelum = getStringFromPtr(existing.NoIjazah)
			log.NoIjazahSesudah = getStringFromPtr(noIjazahPtr)
		}
		// -------------------------------------------------------------

		if noKeputusan != existing.NoKeputusan {
			updates["no_keputusan"] = noKeputusan
			log.NoKeputusanSebelum = existing.NoKeputusan
			log.NoKeputusanSesudah = noKeputusan
		}

		// Inisialisasi log 'Sebelum' untuk field yang tidak perlu di-log jika tidak berubah
		if !tanggalUpdated {
			log.TanggalSesudah = existing.TanggalLahir
		}

		// Tentukan storage type (hanya jika ada perubahan file)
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

		// === [PERUBAHAN KRITIS] Logika Upload dan Validasi OCR ===
		if it.FilePath != "" {
			isFileUpdated = true

			// 1. Lakukan OCR untuk Validasi
			ocrOutput, err := helper.ScanOCR(it.FilePath)
			if err != nil {
				fmt.Printf("[WARNING] OCR untuk ID %d Gagal: %v\n", it.ID, err)
			} else {
				var ocrData map[string]string
				if jsonErr := json.Unmarshal([]byte(ocrOutput), &ocrData); jsonErr == nil {
					ocrNisn := strings.TrimSpace(ocrData["nisn"])
					ocrNoIjazah := strings.TrimSpace(ocrData["no_ijazah"])

					// ❌ Pengecekan Kritis 1: NISN File vs NISN Input
					if ocrNisn != "" && ocrNisn != newNisn {
						pesanError := fmt.Sprintf(`NISN (%s) dari file ijazah tidak cocok dengan NISN "%s".`,
							ocrNisn,
							existing.NamaSiswa)

						failedItems = append(failedItems, BatchFailedItem{
							ID:     it.ID,
							NISN:   newNisn,
							Reason: pesanError,
						})
						continue
					}

					// ❌ Pengecekan Kritis 2: No. Ijazah File vs No. Ijazah Input
					// Hanya cek jika input tidak kosong
					if noIjazahInput != "" && noIjazahInput != "-" && ocrNoIjazah != "" && ocrNoIjazah != noIjazahInput {
						failedItems = append(failedItems, BatchFailedItem{
							ID:     it.ID,
							NISN:   newNisn,
							Reason: fmt.Sprintf("Nomor Ijazah dari file (%s) tidak cocok dengan Nomor Ijazah yang di-input (%s).", ocrNoIjazah, noIjazahInput),
						})
						continue
					}
				}
			}

			// 2. Jika Validasi OCR Lolos (atau diabaikan/OCR gagal), Lanjutkan Proses Upload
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
							_ = helper.MoveFile(storageType, existing.DriveFileID, arsipFolder)
						}
					}

					ext := filepath.Ext(it.FilePath)
					newFilename := fmt.Sprintf("IJAZAH-%s-%s%s", helper.SanitizeFileName(strings.TrimSpace(existing.NamaSiswa)), newNisn, ext)

					up, err := helper.UploadFile(storageType, f, newFilename, "")

					if err == nil {
						// Tandai field file yang berubah
						updates["link_drive"] = up.Link
						updates["drive_file_id"] = up.FileID
						updates["storage_type"] = storageType
						updates["nama_file"] = newFilename
					} else {
						fmt.Printf("[ERROR] Gagal upload file untuk ID %d: %v\n", it.ID, err)
						failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: newNisn, Reason: fmt.Sprintf("Gagal upload ke %s", storageType)})
						return // Keluar dari func anonim, melanjutkan ke item batch berikutnya
					}
				}()
			} else {
				failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: newNisn, Reason: fmt.Sprintf("Gagal membuka file path: %v", err)})
				continue
			}
		}
		// === [AKHIR LOGIKA UPLOAD] ===

		// Pengecekan Akhir: Apakah ada perubahan metadata atau file yang diupload?
		if len(updates) == 0 && !isFileUpdated {
			// Tidak ada perubahan yang terdeteksi, lewati update DB.
			successCount++
			continue
		}

		// 1. Simpan Log Perubahan
		// Log dibuat terlepas dari keberhasilan update metadata/file, asalkan ada perubahan
		_ = config.DB.Create(&log)

		// 2. Simpan Perubahan (Hanya field yang ada di map 'updates')
		if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
			failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: newNisn, Reason: fmt.Sprintf("Gagal menyimpan ke DB: %v", err)})
			continue
		}

		successCount++
	}

	c.JSON(http.StatusOK, BatchUpdateIjazahResponse{
		Message:      "Update selesai. Cek detail kegagalan jika ada.",
		TotalItems:   len(req.Items),
		SuccessCount: successCount,
		FailedItems:  failedItems,
	})
}
