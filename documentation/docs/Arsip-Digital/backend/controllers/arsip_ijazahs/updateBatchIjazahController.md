---
sidebar_position: 79
title: Edit Ijazah oleh Admin (Batch)
sidebar_label: updateBatchIjazahController.go
slug: Arsip-Digital/backend/controllers/arsip_ijazahs/updateBatchIjazahController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/updateBatchIjazahController.go`</Highlight>

`UpdateBatchIjazah` melakukan batch update untuk banyak ijazah sekaligus.

Ciri utama:
- request berisi `items[]`
- tiap item bisa membawa `file_path` (lokal di server) untuk ganti PDF
- OCR validation dilakukan sebelum upload
- hasil akhir mengembalikan summary sukses & gagal per item

---

## 🧾 Endpoint yang Dilayani (Umum)

| Fungsi | Method | Input | Output |
|---|---|---|---|
| `UpdateBatchIjazah` | `PUT` | JSON `BatchUpdateIjazahRequest` | JSON `BatchUpdateIjazahResponse` |

Contoh struktur request (ringkas):

```json
{
  "items": [
    {
      "id": 1,
      "nisn": "1234567890",
      "nama_siswa": "BUDI",
      "file_path": "/tmp/ijazah.pdf"
    }
  ]
}
```

---

## 🧠 Alur Batch (Ringkas)

Untuk tiap item:
- ambil existing dari DB
- susun `updates` (hanya yang berubah)
- jika `file_path` ada:
  - OCR validate (NISN/NoIjazah/jenis dokumen)
  - arsipkan file lama
  - upload file baru ke storage
  - update link/drive_file_id/nama_file
- simpan log + update DB
- kalau gagal, masukkan ke `failed_items[]` dengan alasan

---

## ✅ Full Code (Sumber Utuh)

~~~go
package arsip_ijazahs

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// === Structs Definition ===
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
	FilePath     string `json:"file_path"` // Path file di server (hasil upload temp)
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

// Helper lokal untuk mengambil string dari pointer
// (Pastikan tidak bentrok jika sudah ada di file lain dalam package yg sama,
// atau biarkan karena Go mengizinkan private function yg sama di file berbeda asal tidak exported,
// tapi amannya kita namakan unik atau gunakan yang sudah ada)
func getStringFromPtrBatch(ptr *string) string {
	if ptr == nil {
		return "-"
	}
	return *ptr
}

// === Controller Batch Update ===
func UpdateBatchIjazah(c *gin.Context) {
	// 1. Validasi Role
	role := c.GetString("role")
	if role != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Hanya admin yang dapat mengedit data ijazah"})
		return
	}

	// 2. Binding JSON Request
	var req BatchUpdateIjazahRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Request batch tidak valid", "details": err.Error()})
		return
	}

	// Get User ID
	userID := 0
	if id, exists := c.Get("user_id"); exists {
		switch v := id.(type) {
		case float64:
			userID = int(v)
		case int:
			userID = int(v)
		case uint:
			userID = int(v)
		}
	}

	successCount := 0
	failedItems := []BatchFailedItem{}

	// 3. Iterasi Item Batch
	for _, it := range req.Items {
		var existing models.ArsipIjazah
		if err := config.DB.Where("id = ?", it.ID).First(&existing).Error; err != nil {
			failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: it.NISN, Reason: "Data ijazah tidak ditemukan"})
			continue
		}

		// Sanitasi Input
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

		// Map Updates & Log
		updates := make(map[string]any)
		log := models.LogPerubahanIjazah{UpdatedBy: uint(userID)}

		// --- 1. Validasi Tanggal Lahir ---
		var parsedTanggal time.Time
		tanggalUpdated := false
		if tanggal != "" {
			if pt, err := time.Parse("02-01-2006", tanggal); err == nil {
				if pt.Format("2006-01-02") != existing.TanggalLahir.Format("2006-01-02") {
					parsedTanggal = pt
					updates["tanggal_lahir"] = parsedTanggal
					tanggalUpdated = true
				}
			} else {
				// Gunakan existing jika format salah (opsional: atau throw error)
				parsedTanggal = existing.TanggalLahir
			}
		} else {
			parsedTanggal = existing.TanggalLahir
		}

		log.TanggalSebelum = existing.TanggalLahir
		log.TanggalSesudah = parsedTanggal
		if !tanggalUpdated {
			log.TanggalSesudah = existing.TanggalLahir
		}

		// --- 2. Validasi Field String Metadata ---
		upperNama := strings.ToUpper(nama)
		upperKelas := strings.ToUpper(kelas)

		if newNisn != existing.NISN {
			updates["nisn"] = newNisn
			log.NISNSebelum, log.NISNSesudah = existing.NISN, newNisn
		}
		if upperNama != existing.NamaSiswa {
			updates["nama_siswa"] = upperNama
			log.NamaSebelum, log.NamaSesudah = existing.NamaSiswa, upperNama
		}
		if tempat != existing.TempatLahir {
			updates["tempat_lahir"] = tempat
			log.TempatSebelum, log.TempatSesudah = existing.TempatLahir, tempat
		}
		if upperKelas != existing.Kelas {
			updates["kelas"] = upperKelas
			log.KelasSebelum, log.KelasSesudah = existing.Kelas, upperKelas
		}
		if tahun != existing.TahunLulus {
			updates["tahun_lulus"] = tahun
			log.TahunSebelum, log.TahunSesudah = existing.TahunLulus, tahun
		}
		if keterangan != existing.Keterangan {
			updates["keterangan"] = keterangan
			log.KeteranganSebelum, log.KeteranganSesudah = existing.Keterangan, keterangan
		}

		// --- 3. Logika No Ijazah (Pointer) ---
		var noIjazahPtr *string
		if noIjazahInput != "" && noIjazahInput != "-" {
			sanitized := helper.SanitizeUTF8(noIjazahInput)
			noIjazahPtr = &sanitized
		}

		isNoIjazahChanged := false
		if existing.NoIjazah == nil && noIjazahPtr != nil {
			isNoIjazahChanged = true
		}
		if existing.NoIjazah != nil && noIjazahPtr == nil {
			isNoIjazahChanged = true
		}
		if existing.NoIjazah != nil && noIjazahPtr != nil && *existing.NoIjazah != *noIjazahPtr {
			isNoIjazahChanged = true
		}

		if isNoIjazahChanged {
			updates["no_ijazah"] = noIjazahPtr
			log.NoIjazahSebelum = getStringFromPtrBatch(existing.NoIjazah)
			log.NoIjazahSesudah = getStringFromPtrBatch(noIjazahPtr)
		}

		if noKeputusan != existing.NoKeputusan {
			updates["no_keputusan"] = noKeputusan
			log.NoKeputusanSebelum, log.NoKeputusanSesudah = existing.NoKeputusan, noKeputusan
		}

		// Set Storage Type (hanya jika ada file update, default ke existing)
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

			// 1. Lakukan OCR (Menggunakan Struct Baru)
			ocrResult, err := helper.ScanOCR(it.FilePath)
			if err != nil {
				fmt.Printf("[WARNING] OCR untuk ID %d Gagal: %v\n", it.ID, err)
				// Jika OCR error teknis (misal script not found), bisa pilih lanjut atau fail.
				// Di sini kita lanjut tapi tanpa validasi konten mendalam.
			} else {
				// Akses Field Struct
				ocrNisn := strings.TrimSpace(ocrResult.NISN)
				ocrNoIjazah := strings.TrimSpace(ocrResult.NomorIjazah)

				// ❌ Pengecekan Kritis 1: NISN File vs NISN Input/Data
				if ocrNisn != "" && ocrNisn != newNisn {
					pesanError := fmt.Sprintf(`NISN (%s) dari file ijazah tidak cocok dengan NISN "%s".`, ocrNisn, existing.NamaSiswa)
					failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: newNisn, Reason: pesanError})
					continue
				}

				// ❌ Pengecekan Kritis 2: No. Ijazah File vs No. Ijazah Input
				// Cek hanya jika input ada
				if noIjazahInput != "" && noIjazahInput != "-" && ocrNoIjazah != "" && ocrNoIjazah != noIjazahInput {
					failedItems = append(failedItems, BatchFailedItem{
						ID: it.ID, NISN: newNisn,
						Reason: fmt.Sprintf("No Ijazah file (%s) != input (%s)", ocrNoIjazah, noIjazahInput),
					})
					continue
				}

				// ❌ Pengecekan Kritis 3: Jenis Dokumen
				if ocrResult.JenjangPendidikan == "SKL" {
					failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: newNisn, Reason: "File terdeteksi sebagai SKL, bukan Ijazah."})
					continue
				}
			}

			// 2. Jika Validasi Lolos, Lanjutkan Upload
			f, err := os.Open(it.FilePath)
			if err == nil {
				func() {
					defer f.Close()
					// Arsipkan file lama
					if existing.DriveFileID != "" {
						archiveName := fmt.Sprintf("%s+archive+%s.pdf", strings.TrimSuffix(existing.NamaFile, filepath.Ext(existing.NamaFile)), time.Now().Format("20060102-150405"))
						_ = helper.RenameFile(storageType, existing.DriveFileID, archiveName)
						// Optional move
						if arsipFolder := config.GetEnv("FOLDER_ARSIP_ID", ""); arsipFolder != "" {
							_ = helper.MoveFile(storageType, existing.DriveFileID, arsipFolder)
						}
					}

					ext := filepath.Ext(it.FilePath)
					newFilename := fmt.Sprintf("IJAZAH-%s-%s%s", helper.SanitizeFileName(strings.TrimSpace(existing.NamaSiswa)), newNisn, ext)

					up, err := helper.UploadFile(storageType, f, newFilename, "")

					if err == nil {
						updates["link_drive"] = up.Link
						updates["drive_file_id"] = up.FileID
						updates["storage_type"] = storageType
						updates["nama_file"] = newFilename
					} else {
						fmt.Printf("[ERROR] Gagal upload file untuk ID %d: %v\n", it.ID, err)
						failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: newNisn, Reason: "Gagal upload cloud"})
						return // return from inner func
					}
				}()
				// Cek jika error terjadi di dalam func anonim (failedItems bertambah)
				if len(failedItems) > 0 && failedItems[len(failedItems)-1].ID == it.ID {
					continue
				}
			} else {
				failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: newNisn, Reason: "Gagal buka file fisik"})
				continue
			}
		}

		// Pengecekan Akhir: Apakah ada perubahan?
		if len(updates) == 0 && !isFileUpdated {
			successCount++
			continue
		}

		// 1. Simpan Log
		_ = config.DB.Create(&log)

		// 2. Simpan Perubahan ke DB
		if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
			failedItems = append(failedItems, BatchFailedItem{ID: it.ID, NISN: newNisn, Reason: "Gagal update DB"})
			continue
		}

		successCount++
	}

	c.JSON(http.StatusOK, BatchUpdateIjazahResponse{
		Message:      "Update batch selesai.",
		TotalItems:   len(req.Items),
		SuccessCount: successCount,
		FailedItems:  failedItems,
	})
}

~~~
