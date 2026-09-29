// backend/worker/batchFileHandler.go

package worker

import (
	"arsip-digital/backend/common"
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// HandleSingleIjazahFile memproses satu file PDF dalam batch
func HandleSingleIjazahFile(filePath, batchID string, userID uint, siswaList []common.DataSiswaExel) error {
	namaFileAsli := filepath.Base(filePath)

	// Step 1: OCR (Menggunakan Struct Baru)
	// helper.ScanOCR sekarang mengembalikan (models.OCRResult, error)
	ocrResult, errOCR := helper.ScanOCR(filePath)

	if errOCR != nil {
		log.Printf("[WARNING] OCR gagal untuk file %s: %v", filePath, errOCR)
		// Fix: Jangan isi string manual, gunakan struct kosong
		ocrResult = models.OCRResult{}
	}

	// Fix: Akses langsung field struct, tidak perlu helper.ParseOCRData
	namaOCR := strings.ToUpper(ocrResult.NamaSiswa)

	// Step 2: Pencocokan nama dari OCR atau nama file
	var matchedSiswa *common.DataSiswaExel
	if namaOCR != "" {
		matchedSiswa = helper.MatchNamaWithExcel(namaOCR, siswaList)
	}

	// Fallback ke nama file jika OCR gagal atau tidak match
	if matchedSiswa == nil {
		matchedSiswa = helper.MatchNamaWithExcel(helper.NormalizeNama(namaFileAsli), siswaList)
	}

	if matchedSiswa == nil {
		_ = config.DB.Create(&models.LogUploadFileIjazah{
			BatchID:    batchID,
			NamaFile:   namaFileAsli,
			Keterangan: "Tidak cocok dengan data Excel",
			UploadedBy: userID,
			StartTime:  helper.GetStartTimeFromBatchID(batchID),
		})
		_ = os.Remove(filePath)
		return fmt.Errorf("tidak cocok dengan data Excel")
	}

	// Step 3: Rename
	// Format nama file baru: NAMA_NISN.pdf agar unik
	namaFileBaru := fmt.Sprintf("IJAZAH-%s-%s.pdf", helper.SanitizeFileName(matchedSiswa.Nama), matchedSiswa.NISN)
	newPath := filepath.Join(filepath.Dir(filePath), namaFileBaru)

	if err := os.Rename(filePath, newPath); err != nil {
		_ = config.DB.Create(&models.LogUploadFileIjazah{
			BatchID:    batchID,
			NamaFile:   namaFileAsli,
			Keterangan: fmt.Sprintf("Gagal rename file: %v", err),
			UploadedBy: userID,
			StartTime:  helper.GetStartTimeFromBatchID(batchID),
		})
		return fmt.Errorf("gagal rename file: %w", err)
	}

	// Step 4: Upload ke Cloud (Modular Helper)
	filePDF, err := os.Open(newPath)
	if err != nil {
		_ = config.DB.Create(&models.LogUploadFileIjazah{
			BatchID:    batchID,
			NamaFile:   namaFileBaru,
			Keterangan: "Gagal membuka file PDF",
			UploadedBy: userID,
			StartTime:  helper.GetStartTimeFromBatchID(batchID),
		})
		return fmt.Errorf("gagal buka file PDF: %w", err)
	}
	defer filePDF.Close()

	// Ambil storage type default
	storageType := config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")

	uploadResult, err := helper.UploadFile(storageType, filePDF, namaFileBaru, "")
	if err != nil {
		_ = config.DB.Create(&models.LogUploadFileIjazah{
			BatchID:    batchID,
			NamaFile:   namaFileBaru,
			Keterangan: fmt.Sprintf("Gagal upload ke Cloud: %v", err),
			UploadedBy: userID,
			StartTime:  helper.GetStartTimeFromBatchID(batchID),
		})
		return fmt.Errorf("gagal upload ke Cloud: %w", err)
	}

	// --- Logika Pointer untuk No Ijazah (Dari Excel) ---
	var noIjazahPtr *string
	// Prioritas 1: Dari Excel
	if matchedSiswa.NoIjazah != "" && matchedSiswa.NoIjazah != "-" {
		tmp := matchedSiswa.NoIjazah
		noIjazahPtr = &tmp
	} else if ocrResult.NomorIjazah != "" && ocrResult.NomorIjazah != "-" {
		// Prioritas 2: Dari OCR (Jika Excel kosong)
		tmp := ocrResult.NomorIjazah
		noIjazahPtr = &tmp
	}
	// ---------------------------------------------------------

	// Gunakan data OCR untuk melengkapi jika Excel kosong
	tempatLahir := matchedSiswa.TempatLahir
	if tempatLahir == "" {
		tempatLahir = ocrResult.TempatLahir
	}

	tanggalLahir := matchedSiswa.TanggalLahir
	if tanggalLahir.IsZero() && ocrResult.TanggalLahir != "" {
		if parsed, err := helper.ParseTanggalLahir(ocrResult.TanggalLahir); err == nil && !parsed.IsZero() {
			tanggalLahir = parsed
		}
	}
	if tanggalLahir.IsZero() {
		tanggalLahir = time.Date(1970, 1, 1, 0, 0, 0, 0, time.UTC)
	}

	noKeputusan := matchedSiswa.NoKeputusan
	if noKeputusan == "" {
		noKeputusan = ocrResult.NomorKeputusan
	}

	// Step 5: Simpan ke database utama
	save := models.ArsipIjazah{
		NamaSiswa:    matchedSiswa.Nama,
		NISN:         matchedSiswa.NISN,
		TempatLahir:  tempatLahir,
		TanggalLahir: tanggalLahir,
		Kelas:        matchedSiswa.Kelas,
		TahunLulus:   matchedSiswa.Tahun,
		NamaFile:     namaFileBaru,
		LinkDrive:    uploadResult.Link,
		DriveFileID:  uploadResult.FileID,
		StorageType:  storageType, // Simpan tipe storage
		NoKeputusan:  noKeputusan,
		NoIjazah:     noIjazahPtr,
		Keterangan:   matchedSiswa.Keterangan,
		UploadedBy:   userID,
	}

	var existing models.ArsipIjazah
	// Cek Update or Create
	tx := config.DB.Where("nisn = ?", save.NISN).First(&existing)
	if tx.RowsAffected > 0 {
		config.DB.Model(&existing).Updates(save)
	} else {
		if err := config.DB.Create(&save).Error; err != nil {
			_ = config.DB.Create(&models.LogUploadFileIjazah{
				BatchID:    batchID,
				NamaFile:   namaFileBaru,
				Keterangan: fmt.Sprintf("Gagal simpan ke database: %v", err),
				UploadedBy: userID,
				StartTime:  helper.GetStartTimeFromBatchID(batchID),
			})
			return fmt.Errorf("gagal simpan ke database: %w", err)
		}
	}

	_ = os.Remove(newPath) // Bersihkan file lokal sukses
	return nil
}
