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
)

// HandleSingleIjazahFile memproses satu file PDF dalam batch
func HandleSingleIjazahFile(filePath, batchID string, userID uint, siswaList []common.DataSiswaExel) error {
	namaFileAsli := filepath.Base(filePath)

	// Step 1: OCR
	outputOCR, errOCR := helper.ScanOCR(filePath)
	if errOCR != nil {
		log.Printf("[WARNING] OCR gagal untuk file %s: %v", filePath, errOCR)
		outputOCR = `{"nama": ""}` // lanjut pakai nama dari filename
	}

	ocrData := helper.ParseOCRData(outputOCR)
	namaOCR := strings.ToUpper(ocrData["nama"])

	// Step 2: Pencocokan nama dari OCR atau nama file
	var matchedSiswa *common.DataSiswaExel
	if namaOCR != "" {
		matchedSiswa = helper.MatchNamaWithExcel(namaOCR, siswaList)
	}
	if matchedSiswa == nil {
		matchedSiswa = helper.MatchNamaWithExcel(helper.NormalizeNama(namaFileAsli), siswaList)
	}
	if matchedSiswa == nil {
		_ = config.DB.Create(&models.LogGagalUploadFileIjazah{
			BatchID:       batchID,
			NamaFileGagal: namaFileAsli,
			AlasanGagal:   "Tidak cocok dengan data Excel",
			UploadedBy:    userID,
			StartTime:     helper.GetStartTimeFromBatchID(batchID),
		})
		_ = os.Remove(filePath)
		return fmt.Errorf("tidak cocok dengan data Excel")
	}

	// Step 3: Rename
	namaFileBaru := fmt.Sprintf("%s.pdf", helper.SanitizeFileName(matchedSiswa.Nama))
	newPath := filepath.Join(filepath.Dir(filePath), namaFileBaru)

	if err := os.Rename(filePath, newPath); err != nil {
		_ = config.DB.Create(&models.LogGagalUploadFileIjazah{
			BatchID:       batchID,
			NamaFileGagal: namaFileAsli,
			AlasanGagal:   fmt.Sprintf("Gagal rename file: %v", err),
			UploadedBy:    userID,
			StartTime:     helper.GetStartTimeFromBatchID(batchID),
		})
		return fmt.Errorf("gagal rename file: %w", err)
	}

	// Step 4: Upload ke Google Drive
	filePDF, err := os.Open(newPath)
	if err != nil {
		_ = config.DB.Create(&models.LogGagalUploadFileIjazah{
			BatchID:       batchID,
			NamaFileGagal: namaFileBaru,
			AlasanGagal:   "Gagal membuka file PDF",
			UploadedBy:    userID,
			StartTime:     helper.GetStartTimeFromBatchID(batchID),
		})
		return fmt.Errorf("gagal buka file PDF: %w", err)
	}
	defer filePDF.Close()

	linkDrive, driveFileID, err := helper.UploadToDrive(filePDF, namaFileBaru)
	if err != nil {
		_ = config.DB.Create(&models.LogGagalUploadFileIjazah{
			BatchID:       batchID,
			NamaFileGagal: namaFileBaru,
			AlasanGagal:   fmt.Sprintf("Gagal upload ke Google Drive: %v", err),
			UploadedBy:    userID,
			StartTime:     helper.GetStartTimeFromBatchID(batchID),
		})
		return fmt.Errorf("gagal upload ke Google Drive: %w", err)
	}

	// --- PERBAIKAN DI SINI: Logika Pointer untuk No Ijazah ---
	var noIjazahPtr *string
	// Pastikan string tidak kosong dan bukan strip
	if matchedSiswa.NoIjazah != "" && matchedSiswa.NoIjazah != "-" {
		tmp := matchedSiswa.NoIjazah // Copy value
		noIjazahPtr = &tmp           // Ambil alamat memori
	}
	// ---------------------------------------------------------

	// Step 5: Simpan ke database utama
	save := models.ArsipIjazah{
		NamaSiswa:    matchedSiswa.Nama,
		NISN:         matchedSiswa.NISN,
		TempatLahir:  matchedSiswa.TempatLahir,
		TanggalLahir: matchedSiswa.TanggalLahir,
		Kelas:        matchedSiswa.Kelas,
		TahunLulus:   matchedSiswa.Tahun,
		NamaFile:     namaFileBaru,
		LinkDrive:    linkDrive,
		DriveFileID:  driveFileID,
		NoKeputusan:  matchedSiswa.NoKeputusan,
		NoIjazah:     noIjazahPtr, // Gunakan variabel pointer yang sudah dibuat
		Keterangan:   matchedSiswa.Keterangan,
		UploadedBy:   userID,
	}

	var existing models.ArsipIjazah
	tx := config.DB.Where("nisn = ?", save.NISN).First(&existing)
	if tx.RowsAffected > 0 {
		config.DB.Model(&existing).Updates(save)
	} else {
		if err := config.DB.Create(&save).Error; err != nil {
			_ = config.DB.Create(&models.LogGagalUploadFileIjazah{
				BatchID:       batchID,
				NamaFileGagal: namaFileBaru,
				AlasanGagal:   fmt.Sprintf("Gagal simpan ke database: %v", err),
				UploadedBy:    userID,
				StartTime:     helper.GetStartTimeFromBatchID(batchID),
			})
			return fmt.Errorf("gagal simpan ke database: %w", err)
		}
	}

	_ = os.Remove(newPath) // Bersihkan file lokal
	return nil
}
