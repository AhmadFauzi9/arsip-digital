---
sidebar_position: 78
title: Edit Ijazah oleh Admin (Single)
sidebar_label: updateIjazahController.go
slug: Arsip-Digital/backend/controllers/arsip_ijazahs/updateIjazahController
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `backend/controllers/arsip_ijazahs/updateIjazahController.go`</Highlight>

`EditIjazahByAdmin` adalah controller update ijazah (khusus admin) yang mendukung:

- JSON (update metadata)
- multipart (update metadata + upload/replace PDF)

Fitur penting:
- validasi NISN (10 digit)
- validasi tanggal lahir
- konfirmasi bertingkat (`ConfirmNisnChange`, `ConfirmFileOverwrite`)
- validasi PDF + OCR sebelum upload
- arsipkan file lama sebelum timpa

---

## 🧾 Endpoint yang Dilayani (Umum)

| Fungsi | Method | Param | Input | Output |
|---|---|---|---|---|
| `EditIjazahByAdmin` | `PUT` | `:id` | JSON / multipart | `EditIjazahResponse` |

---

## 🧩 Kontrak Konfirmasi (Untuk Frontend)

Jika NISN berubah dan belum dikonfirmasi:
- HTTP 200, response `RequireNisnConfirm: true`

Jika ada upload file dan file lama sudah ada, namun belum dikonfirmasi:
- HTTP 200, response `RequireFileConfirm: true`

Frontend kemudian mengirim ulang request dengan flag confirm bernilai `true`.

---

## 📄 Upload File: Validasi Utama

Jika ada file:
- validasi size env `MAX_UPLOAD_SIZE_MB_FILE_IJAZAH` (default 2MB)
- wajib PDF
- simpan temp ke `uploads/ijazah`
- `helper.IsValidPDF()`
- OCR `helper.ScanOCR()`
  - NISN file harus cocok
  - No Ijazah (jika diinput) harus cocok
  - jika terdeteksi SKL → ditolak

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
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// ... (Struct EditIjazahInput & Response tetap sama) ...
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
	ConfirmFileOverwrite bool   `json:"confirm_file_overwrite"`
	StorageType          string `json:"storage_type"`
}

type EditIjazahResponse struct {
	Message            string `json:"message"`
	RequireNisnConfirm bool   `json:"require_nisn_confirm,omitempty"`
	RequireFileConfirm bool   `json:"require_file_confirm,omitempty"`
	Error              string `json:"error,omitempty"`
	OldNisn            string `json:"old_nisn,omitempty"`
	NewNisn            string `json:"new_nisn,omitempty"`
	LinkDrive          string `json:"link_drive,omitempty"`
}

func getStringFromPtrLocal(ptr *string) string {
	if ptr == nil {
		return "-"
	}
	return *ptr
}

func EditIjazahByAdmin(c *gin.Context) {
	// 1. Validasi Role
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

	// 2. Binding Input
	var input EditIjazahInput
	fileHeader, fileErr := c.FormFile("file")
	if fileErr != nil {
		if fh2, err2 := c.FormFile("file_ijazah"); err2 == nil {
			fileHeader = fh2
			fileErr = nil
		}
	}

	// Support Multipart Form & JSON
	isMultipart := fileHeader != nil || strings.Contains(c.Request.Header.Get("Content-Type"), "multipart/form-data")

	if isMultipart {
		input.Nisn = c.PostForm("nisn")
		input.NamaSiswa = c.PostForm("nama_siswa")
		input.TempatLahir = c.PostForm("tempat_lahir")
		input.TanggalLahir = c.PostForm("tanggal_lahir")
		input.Kelas = c.PostForm("kelas")
		input.TahunLulus = c.PostForm("tahun_lulus")
		input.Keterangan = c.PostForm("keterangan")
		input.NoIjazah = c.PostForm("no_ijazah")
		input.NoKeputusan = c.PostForm("no_keputusan")
		input.ConfirmNisnChange = c.PostForm("confirm_nisn_change") == "true" || c.PostForm("ConfirmNisnChange") == "true"
		input.ConfirmFileOverwrite = c.PostForm("confirm_file_overwrite") == "true" || c.PostForm("ConfirmFileOverwrite") == "true"
		input.StorageType = c.PostForm("storage_type")
	} else {
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Data yang dikirim tidak valid", "details": err.Error()})
			return
		}
	}

	// === VALIDASI UKURAN FILE (Tetap dari File 1) ===
	if fileHeader != nil {
		maxSizeMBStr := config.GetEnv("MAX_UPLOAD_SIZE_MB_FILE_IJAZAH", "2")
		maxSizeMB, _ := strconv.Atoi(maxSizeMBStr)
		if maxSizeMB == 0 {
			maxSizeMB = 2
		}

		if fileHeader.Size > int64(maxSizeMB)*1024*1024 {
			c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Ukuran file melebihi batas %dMB", maxSizeMB)})
			return
		}
	}

	// 3. Sanitasi Variable
	newNisn := strings.TrimSpace(input.Nisn)
	nama := helper.SanitizeUTF8(strings.TrimSpace(input.NamaSiswa))
	tempat := helper.SanitizeUTF8(strings.TrimSpace(input.TempatLahir))
	tanggal := input.TanggalLahir
	kelas := helper.SanitizeUTF8(strings.TrimSpace(input.Kelas))
	tahun := helper.NormalizeTahunLulus(strings.TrimSpace(input.TahunLulus))
	keterangan := helper.NormalizeKeterangan(helper.SanitizeUTF8(input.Keterangan))
	noIjazah := helper.SanitizeUTF8(strings.TrimSpace(input.NoIjazah))
	noKeputusan := helper.SanitizeUTF8(strings.TrimSpace(input.NoKeputusan))

	// Get User ID for Logging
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
		}
	}

	// Resolve Storage Type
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
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal lahir tidak valid"})
		return
	}

	// 5. Cek Perubahan NISN (Conflict Check - Tetap menggunakan Logika File 1 yang lebih efisien)
	nisnChanged := newNisn != existing.NISN
	if nisnChanged {
		var temp models.ArsipIjazah
		if config.DB.Where("nisn = ? AND id != ?", newNisn, existing.ID).First(&temp).Error == nil {
			c.JSON(http.StatusConflict, gin.H{"error": fmt.Sprintf("NISN %s sudah digunakan", newNisn)})
			return
		}
		if !input.ConfirmNisnChange {
			c.JSON(http.StatusOK, EditIjazahResponse{
				Message:            fmt.Sprintf("NISN akan diubah dari %s menjadi %s. Lanjutkan?", existing.NISN, newNisn),
				RequireNisnConfirm: true,
				OldNisn:            existing.NISN,
				NewNisn:            newNisn,
			})
			return
		}
	}

	// 6. Cek Konfirmasi Overwrite File
	if fileHeader != nil && existing.DriveFileID != "" && !input.ConfirmFileOverwrite {
		c.JSON(http.StatusOK, EditIjazahResponse{
			Message:            "File ijazah sudah ada. Timpa dengan yang baru?",
			RequireFileConfirm: true,
		})
		return
	}

	// 7. Persiapan Log & Updates Map
	updates := make(map[string]any)
	log := models.LogPerubahanIjazah{UpdatedBy: adminID}

	upperNama := strings.ToUpper(nama)
	upperKelas := strings.ToUpper(kelas)

	if upperNama != existing.NamaSiswa {
		updates["nama_siswa"] = upperNama
		log.NamaSebelum, log.NamaSesudah = existing.NamaSiswa, upperNama
	}
	if newNisn != existing.NISN {
		updates["nisn"] = newNisn
		log.NISNSebelum, log.NISNSesudah = existing.NISN, newNisn
	}
	if tempat != existing.TempatLahir {
		updates["tempat_lahir"] = helper.CapitalizeWords(tempat)
		log.TempatSebelum, log.TempatSesudah = existing.TempatLahir, helper.CapitalizeWords(tempat)
	}
	if parsedTanggal.Format("2006-01-02") != existing.TanggalLahir.Format("2006-01-02") {
		updates["tanggal_lahir"] = parsedTanggal
		log.TanggalSebelum, log.TanggalSesudah = existing.TanggalLahir, parsedTanggal
	} else {
		log.TanggalSesudah = existing.TanggalLahir
	}
	if upperKelas != existing.Kelas {
		updates["kelas"] = upperKelas
		log.KelasSebelum, log.KelasSesudah = existing.Kelas, upperKelas
	}
	if tahun != existing.TahunLulus {
		updates["tahun_lulus"] = tahun
		log.TahunSebelum, log.TahunSesudah = existing.TahunLulus, tahun
	}
	capitalizedKeterangan := helper.CapitalizeWords(keterangan)
	if capitalizedKeterangan != existing.Keterangan {
		updates["keterangan"] = capitalizedKeterangan
		log.KeteranganSebelum, log.KeteranganSesudah = existing.Keterangan, capitalizedKeterangan
	}

	// Logic Pointer No Ijazah
	var ptrNoIjazah *string
	if noIjazah != "" && noIjazah != "-" {
		ptrNoIjazah = &noIjazah
	}

	isNoIjazahChanged := false
	if existing.NoIjazah == nil && ptrNoIjazah != nil {
		isNoIjazahChanged = true
	} else if existing.NoIjazah != nil && ptrNoIjazah == nil {
		isNoIjazahChanged = true
	} else if existing.NoIjazah != nil && ptrNoIjazah != nil && *existing.NoIjazah != *ptrNoIjazah {
		isNoIjazahChanged = true
	}

	if isNoIjazahChanged {
		updates["no_ijazah"] = ptrNoIjazah
		log.NoIjazahSebelum = getStringFromPtrLocal(existing.NoIjazah)
		log.NoIjazahSesudah = getStringFromPtrLocal(ptrNoIjazah)
	}

	if noKeputusan != existing.NoKeputusan {
		updates["no_keputusan"] = noKeputusan
		log.NoKeputusanSebelum, log.NoKeputusanSesudah = existing.NoKeputusan, noKeputusan
	}

	// 8. Proses Upload File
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

		// --- VALIDASI OCR (DIPERBARUI MENGGUNAKAN PESAN DARI FILE 2) ---
		ocrResult, err := helper.ScanOCR(localPath)
		if err != nil {
			fmt.Printf("[WARNING] OCR Gagal: %v\n", err)
		} else {
			ocrNisn := strings.TrimSpace(ocrResult.NISN)
			ocrNoIjazah := strings.TrimSpace(ocrResult.NomorIjazah)

			// 1. Cek NISN File vs Input (Pesan Error Informatif)
			if ocrNisn != "" && ocrNisn != newNisn {
				c.JSON(http.StatusConflict, EditIjazahResponse{
					Error:   fmt.Sprintf("NISN dari file ijazah (%s) tidak cocok dengan input (%s). File ini bukan milik %s.", ocrNisn, newNisn, existing.NamaSiswa),
					Message: "Validasi file gagal.",
				})
				return
			}

			// 2. Cek No Ijazah File vs Input (Pesan Error dengan Emoji)
			if noIjazah != "" && noIjazah != "-" && ocrNoIjazah != "" && ocrNoIjazah != noIjazah {
				c.JSON(http.StatusConflict, EditIjazahResponse{
					Error:   fmt.Sprintf("❌ Nomor Ijazah dari file (%s) tidak cocok dengan input (%s).", ocrNoIjazah, noIjazah),
					Message: "Validasi file gagal.",
				})
				return
			}

			// 3. Cek Jenjang (Pesan Error SKL)
			if ocrResult.JenjangPendidikan == "SKL" || ocrResult.JenjangPendidikan == "SKL_MTS" {
				c.JSON(http.StatusBadRequest, gin.H{"error": "File yang diupload terdeteksi sebagai SKL, bukan Ijazah."})
				return
			}
		}

		// Arsip & Upload Cloud (Logic lama tetap dipertahankan)
		if existing.DriveFileID != "" {
			archiveName := fmt.Sprintf("%s+archive+%s.pdf", strings.TrimSuffix(existing.NamaFile, filepath.Ext(existing.NamaFile)), time.Now().Format("20060102-150405"))
			_ = helper.RenameFile(storageType, existing.DriveFileID, archiveName)
			if arsipFolder := config.GetEnv("FOLDER_ARSIP_ID", ""); arsipFolder != "" {
				_ = helper.MoveFile(storageType, existing.DriveFileID, arsipFolder)
			}
		}

		f, _ := os.Open(localPath)
		defer f.Close()
		up, err := helper.UploadFile(storageType, f, newFilename, "")
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal upload: " + err.Error()})
			return
		}

		updates["nama_file"] = newFilename
		updates["link_drive"] = up.Link
		updates["drive_file_id"] = up.FileID
		updates["storage_type"] = storageType
	}

	// 9. Simpan Perubahan ke DB
	if len(updates) > 0 {
		config.DB.Model(&existing).Updates(updates)
		_ = config.DB.Create(&log)
	}

	c.JSON(http.StatusOK, EditIjazahResponse{
		Message:   "Data ijazah berhasil diperbarui",
		OldNisn:   existing.NISN,
		NewNisn:   newNisn, // Tetap menggunakan logic File 1 yang benar (return newNisn)
		LinkDrive: existing.LinkDrive,
	})
}

~~~
