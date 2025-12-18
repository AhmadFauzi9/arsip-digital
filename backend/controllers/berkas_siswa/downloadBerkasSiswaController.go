// FILE: backend/controllers/berkas_siswa/downloadBerkasSiswaController.go
package berkas_siswa

import (
	"archive/zip"
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"bytes"
	"encoding/csv"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// ⬇️ DownloadBerkasSiswa: Mengunduh berkas siswa (streaming)
// Path: /download/:id/:file_type (file_type: ijazah atau kk)
// Jika tipe 'ijazah' dan siswa punya depan+belakang, akan dimerge otomatis.
func DownloadBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	fileType := strings.ToLower(c.Param("file_type"))

	var berkas models.BerkasSiswa
	if err := config.DB.First(&berkas, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data berkas siswa tidak ditemukan."})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mencari data berkas siswa."})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	var finalReader io.ReadCloser
	var finalName string
	var tempMergedPath string // Track temp file to delete later

	// LOGIC DOWNLOAD (Mirip View Controller)
	switch fileType {
	case "ijazah":
		// Cek ketersediaan file
		hasDepan := berkas.HasIjazahDepan && berkas.DriveFileIDIjazahDepan != ""
		hasBelakang := berkas.HasIjazahBelakang && berkas.DriveFileIDIjazahBelakang != ""

		if hasDepan && hasBelakang {
			// --- SKENARIO 1: MERGE DEPAN + BELAKANG ---
			// 1. Download Stream Depan
			r1, _, err1 := helper.DownloadFile(storageType, berkas.DriveFileIDIjazahDepan)
			if err1 != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal download ijazah depan: " + err1.Error()})
				return
			}
			defer r1.Close()

			// 2. Download Stream Belakang
			r2, _, err2 := helper.DownloadFile(storageType, berkas.DriveFileIDIjazahBelakang)
			if err2 != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal download ijazah belakang: " + err2.Error()})
				return
			}
			defer r2.Close()

			// 3. Buffer ke Memory (Required by pdfcpu Merge)
			buf1 := new(bytes.Buffer)
			buf2 := new(bytes.Buffer)
			io.Copy(buf1, r1)
			io.Copy(buf2, r2)

			readers := []io.ReadSeeker{
				bytes.NewReader(buf1.Bytes()),
				bytes.NewReader(buf2.Bytes()),
			}

			// 4. Merge
			mergedPath, err := helper.MergePDFs(readers)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal merge PDF: " + err.Error()})
				return
			}

			// 5. Open Merged File
			fileMerged, err := os.Open(mergedPath)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file hasil merge."})
				return
			}

			finalReader = fileMerged
			finalName = fmt.Sprintf("IJAZAH_LENGKAP_%s_%s.pdf", helper.SanitizeFileName(berkas.NamaSiswa), berkas.NISN)
			tempMergedPath = mergedPath

		} else if hasDepan {
			// --- SKENARIO 2: HANYA DEPAN ---
			r, name, err := helper.DownloadFile(storageType, berkas.DriveFileIDIjazahDepan)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}
			finalReader = r
			finalName = ternary(berkas.NamaFileIjazahDepan != "", berkas.NamaFileIjazahDepan, name)

		} else if hasBelakang {
			// --- SKENARIO 3: HANYA BELAKANG ---
			r, name, err := helper.DownloadFile(storageType, berkas.DriveFileIDIjazahBelakang)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}
			finalReader = r
			finalName = ternary(berkas.NamaFileIjazahBelakang != "", berkas.NamaFileIjazahBelakang, name)

		} else {
			c.JSON(http.StatusNotFound, gin.H{"error": "Berkas Ijazah belum diunggah."})
			return
		}

	case "kk":
		if !berkas.HasKK || berkas.DriveFileIDKK == "" {
			c.JSON(http.StatusNotFound, gin.H{"error": "Berkas KK belum diunggah."})
			return
		}
		r, name, err := helper.DownloadFile(storageType, berkas.DriveFileIDKK)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		finalReader = r
		finalName = ternary(berkas.NamaFileKK != "", berkas.NamaFileKK, name)

	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipe file tidak valid. Gunakan 'ijazah' atau 'kk'."})
		return
	}

	// CLEANUP
	defer func() {
		finalReader.Close()
		if tempMergedPath != "" {
			go func() {
				time.Sleep(2 * time.Second)
				os.Remove(tempMergedPath)
			}()
		}
	}()

	// Sanitasi nama file akhir
	finalName = helper.SanitizeFileName(finalName)
	if !strings.HasSuffix(strings.ToLower(finalName), ".pdf") {
		finalName += ".pdf"
	}

	// STREAMING RESPONSE
	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=\"%s\"", finalName))
	c.Status(http.StatusOK)
	io.Copy(c.Writer, finalReader)
}

// 🆕 DownloadBerkasSiswaByClass: Mengunduh ZIP semua berkas dalam satu kelas
func DownloadBerkasSiswaByClass(c *gin.Context) {
	// 1. Bind Request
	var req struct {
		Kelas string `json:"kelas" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Request tidak valid: " + err.Error()})
		return
	}

	kelas := strings.TrimSpace(req.Kelas)

	// 2. Fetch Data Siswa
	var siswaList []models.BerkasSiswa
	if err := config.DB.Where("kelas = ?", kelas).Find(&siswaList).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data siswa."})
		return
	}

	if len(siswaList) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tidak ada data siswa untuk kelas tersebut."})
		return
	}

	// 3. Init ZIP Writer
	zipBuffer := new(bytes.Buffer)
	zipWriter := zip.NewWriter(zipBuffer)

	// 4. Tambahkan Excel Rekap
	if err := addExcelFileToZip(zipWriter, siswaList, kelas); err != nil {
		fmt.Printf("WARNING: Gagal menambahkan file Excel: %v\n", err)
	}

	// 5. Iterasi Siswa & Tambahkan File ke ZIP
	for _, siswa := range siswaList {
		// A. Ijazah Depan
		if siswa.HasIjazahDepan && siswa.DriveFileIDIjazahDepan != "" {
			_ = addFileToZip(zipWriter, siswa, "IJAZAH_DEPAN", siswa.DriveFileIDIjazahDepan)
		}
		// B. Ijazah Belakang
		if siswa.HasIjazahBelakang && siswa.DriveFileIDIjazahBelakang != "" {
			_ = addFileToZip(zipWriter, siswa, "IJAZAH_BELAKANG", siswa.DriveFileIDIjazahBelakang)
		}
		// C. KK
		if siswa.HasKK && siswa.DriveFileIDKK != "" {
			_ = addFileToZip(zipWriter, siswa, "KK", siswa.DriveFileIDKK)
		}
	}

	// 6. Finalize ZIP
	if err := zipWriter.Close(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal finalisasi ZIP: " + err.Error()})
		return
	}

	// 7. Send Response
	zipFileName := fmt.Sprintf("Berkas_Siswa_%s_%s.zip", strings.ReplaceAll(kelas, " ", "_"), time.Now().Format("2006-01-02"))
	c.Header("Content-Type", "application/zip")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=\"%s\"", zipFileName))
	c.Data(http.StatusOK, "application/zip", zipBuffer.Bytes())
}

// Helper: Add Excel Recap to ZIP
func addExcelFileToZip(zipWriter *zip.Writer, siswaList []models.BerkasSiswa, kelas string) error {
	csvBuffer := new(bytes.Buffer)
	csvWriter := csv.NewWriter(csvBuffer)

	// Update Header sesuai struktur baru
	headers := []string{
		"Induk", "NISN", "Nama Siswa", "Kelas", "Tahun Ajaran", "Keterangan",
		"Status Ijazah Depan", "Status Ijazah Belakang", "Status KK",
	}
	if err := csvWriter.Write(headers); err != nil {
		return err
	}

	for _, siswa := range siswaList {
		record := []string{
			siswa.Induk,
			siswa.NISN,
			siswa.NamaSiswa,
			siswa.Kelas,
			siswa.TahunAjaran,
			siswa.Keterangan,
			ternary(siswa.HasIjazahDepan, "ADA", "TIDAK ADA"),
			ternary(siswa.HasIjazahBelakang, "ADA", "TIDAK ADA"),
			ternary(siswa.HasKK, "ADA", "TIDAK ADA"),
		}
		if err := csvWriter.Write(record); err != nil {
			return err
		}
	}
	csvWriter.Flush()

	kelasSanitized := helper.SanitizeFileName(strings.ReplaceAll(kelas, " ", "_"))
	zipEntryName := fmt.Sprintf("Rekap_Data_%s.csv", kelasSanitized)

	zipEntry, err := zipWriter.Create(zipEntryName)
	if err != nil {
		return err
	}
	if _, err := io.Copy(zipEntry, csvBuffer); err != nil {
		return err
	}
	return nil
}

// Helper: Add Single File to ZIP
func addFileToZip(zipWriter *zip.Writer, siswa models.BerkasSiswa, fileLabel string, driveFileID string) error {
	storage := strings.ToUpper(strings.TrimSpace(siswa.StorageType))
	if storage == "" {
		storage = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	reader, _, err := helper.DownloadFile(storage, driveFileID)
	if err != nil {
		return fmt.Errorf("gagal download: %w", err)
	}
	defer reader.Close()

	namaSiswaSanitized := helper.SanitizeFileName(strings.ReplaceAll(siswa.NamaSiswa, " ", "_"))
	// Format: TIPE_NAMA_NISN.pdf
	zipEntryName := fmt.Sprintf("%s_%s_%s.pdf", fileLabel, namaSiswaSanitized, siswa.NISN)

	zipEntry, err := zipWriter.Create(zipEntryName)
	if err != nil {
		return err
	}
	if _, err := io.Copy(zipEntry, reader); err != nil {
		return err
	}
	return nil
}
