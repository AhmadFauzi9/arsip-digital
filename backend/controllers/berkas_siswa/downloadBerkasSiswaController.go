// FILE: downloadBerkasSiswaController.go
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
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// ⬇️ DownloadBerkasSiswa: Mengunduh satu berkas siswa (streaming)
// Path: /download/:id/:file_type (file_type: ijazah atau kk)
func DownloadBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	fileType := strings.ToLower(c.Param("file_type")) // Ambil tipe file

	fmt.Println("INFO: Handler DownloadBerkasSiswa dipanggil.")
	fmt.Printf("INFO: ID: %s, File Type: %s\n", id, fileType)

	var berkas models.BerkasSiswa

	// 1. Ambil data dari DB
	if err := config.DB.First(&berkas, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data berkas siswa tidak ditemukan."})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mencari data berkas siswa."})
		return
	}

	var driveFileID string
	var dbFileName string

	// 2. Tentukan File mana yang akan diunduh
	switch fileType {
	case "ijazah":
		driveFileID = berkas.DriveFileIDIjazah
		dbFileName = berkas.NamaFileIjazah
	case "kk":
		driveFileID = berkas.DriveFileIDKK
		dbFileName = berkas.NamaFileKK
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipe file tidak valid. Gunakan 'ijazah' atau 'kk'."})
		return
	}

	if driveFileID == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": fmt.Sprintf("File %s tidak ditemukan atau data tidak lengkap (ID file kosong).", strings.ToUpper(fileType))})
		return
	}

	// 3. Tentukan Storage Type
	storage := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storage == "" {
		storage = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// 4. Panggil Helper Download
	reader, autoFileName, err := helper.DownloadFile(storage, driveFileID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": fmt.Sprintf("Gagal mengunduh file %s dari %s: %v", strings.ToUpper(fileType), storage, err)})
		return
	}
	defer reader.Close()

	// 5. Tentukan Nama File Akhir
	var finalFileName string
	if strings.TrimSpace(dbFileName) != "" {
		finalFileName = dbFileName
	} else {
		finalFileName = autoFileName
	}
	finalFileName = strings.TrimPrefix(finalFileName, "/")

	// 6. Set Header dan Streaming
	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=\"%s\"", finalFileName))
	c.Status(http.StatusOK)
	_, err = io.Copy(c.Writer, reader)
	if err != nil {
		c.AbortWithError(http.StatusInternalServerError, err)
		return
	}
}

// 🆕 DownloadBerkasSiswaByClass: Mengunduh semua berkas (ZIP) untuk satu kelas
// Path: /download/zip-by-class (Method: POST)
func DownloadBerkasSiswaByClass(c *gin.Context) {
	// 1. Bind request body untuk mendapatkan nama kelas
	var req struct {
		Kelas string `json:"kelas" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Request tidak valid: " + err.Error()})
		return
	}

	kelas := strings.TrimSpace(req.Kelas)
	if kelas == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kelas tidak boleh kosong."})
		return
	}

	// 2. Cari semua siswa di kelas tersebut
	var siswaList []models.BerkasSiswa
	if err := config.DB.Where("kelas = ?", kelas).Find(&siswaList).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data siswa untuk kelas tersebut."})
		return
	}

	if len(siswaList) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Tidak ada data siswa untuk kelas tersebut."})
		return
	}

	// 3. Buat buffer untuk ZIP di memory
	zipBuffer := new(bytes.Buffer)
	zipWriter := zip.NewWriter(zipBuffer)

	// 4. Tambahkan file Excel dengan data siswa
	if err := addExcelFileToZip(zipWriter, siswaList, kelas); err != nil {
		fmt.Printf("WARNING: Gagal menambahkan file Excel: %v\n", err)
	}

	// 5. Iterasi setiap siswa dan tambahkan file ke ZIP
	for _, siswa := range siswaList {
		// Proses file Ijazah
		if siswa.DriveFileIDIjazah != "" {
			if err := addFileToZip(zipWriter, siswa, "ijazah"); err != nil {
				fmt.Printf("WARNING: Gagal menambahkan file ijazah untuk %s: %v\n", siswa.NamaSiswa, err)
			}
		}

		// Proses file KK
		if siswa.DriveFileIDKK != "" {
			if err := addFileToZip(zipWriter, siswa, "kk"); err != nil {
				fmt.Printf("WARNING: Gagal menambahkan file kk untuk %s: %v\n", siswa.NamaSiswa, err)
			}
		}
	}

	// 6. Tutup zip writer (ini penting untuk menulis data ke buffer)
	if err := zipWriter.Close(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyelesaikan pembuatan file ZIP: " + err.Error()})
		return
	}

	// 7. Set header untuk response ZIP
	zipFileName := fmt.Sprintf("berkas-siswa-%s-%s.zip", strings.ReplaceAll(kelas, " ", "_"), time.Now().Format("2006-01-02"))
	c.Header("Content-Type", "application/zip")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=\"%s\"", zipFileName))
	c.Data(http.StatusOK, "application/zip", zipBuffer.Bytes())
}

// Helper function untuk menambahkan file Excel ke dalam ZIP
func addExcelFileToZip(zipWriter *zip.Writer, siswaList []models.BerkasSiswa, kelas string) error {
	// Buat file CSV (yang bisa dibuka di Excel)
	csvBuffer := new(bytes.Buffer)
	csvWriter := csv.NewWriter(csvBuffer)

	// Tulis header CSV
	headers := []string{
		"Induk", "NISN", "Nama Siswa", "Kelas", "Tahun Ajaran",
		"Nama File KK", "Nama File Ijazah",
	}
	if err := csvWriter.Write(headers); err != nil {
		return fmt.Errorf("gagal menulis header CSV: %w", err)
	}

	// Tulis data siswa
	for _, siswa := range siswaList {
		record := []string{
			siswa.Induk,
			siswa.NISN,
			siswa.NamaSiswa,
			siswa.Kelas,
			siswa.TahunAjaran,
			siswa.NamaFileKK,
			siswa.NamaFileIjazah,
		}
		if err := csvWriter.Write(record); err != nil {
			return fmt.Errorf("gagal menulis data siswa ke CSV: %w", err)
		}
	}

	// Flush writer untuk memastikan semua data ditulis
	csvWriter.Flush()
	if err := csvWriter.Error(); err != nil {
		return fmt.Errorf("error saat menulis CSV: %w", err)
	}

	// Buat entry di ZIP untuk file CSV
	kelasSanitized := helper.SanitizeFileName(strings.ReplaceAll(kelas, " ", "_"))
	zipEntryName := fmt.Sprintf("Data_Siswa_%s_%s.csv", kelasSanitized, time.Now().Format("2006-01-02"))

	zipEntry, err := zipWriter.Create(zipEntryName)
	if err != nil {
		return fmt.Errorf("gagal membuat entry CSV di ZIP: %w", err)
	}

	// Salin data CSV ke ZIP
	if _, err := io.Copy(zipEntry, csvBuffer); err != nil {
		return fmt.Errorf("gagal menulis CSV ke ZIP: %w", err)
	}

	return nil
}

// Helper function untuk menambahkan file ke dalam ZIP
func addFileToZip(zipWriter *zip.Writer, siswa models.BerkasSiswa, fileType string) error {
	var driveFileID string
	storage := strings.ToUpper(strings.TrimSpace(siswa.StorageType))
	if storage == "" {
		storage = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	switch fileType {
	case "ijazah":
		driveFileID = siswa.DriveFileIDIjazah
	case "kk":
		driveFileID = siswa.DriveFileIDKK
	default:
		return fmt.Errorf("tipe file tidak valid")
	}

	// Unduh file dari storage
	reader, _, err := helper.DownloadFile(storage, driveFileID)
	if err != nil {
		return fmt.Errorf("gagal mengunduh file %s: %w", fileType, err)
	}
	defer reader.Close()

	// Buat nama file di dalam ZIP
	namaSiswaSanitized := helper.SanitizeFileName(strings.ReplaceAll(siswa.NamaSiswa, " ", "_"))
	zipEntryName := fmt.Sprintf("%s_%s_%s.pdf", strings.ToUpper(fileType), namaSiswaSanitized, siswa.NISN)

	// Buat entry baru di ZIP
	zipEntry, err := zipWriter.Create(zipEntryName)
	if err != nil {
		return fmt.Errorf("gagal membuat entry di ZIP: %w", err)
	}

	// Salin konten file ke entry ZIP
	if _, err := io.Copy(zipEntry, reader); err != nil {
		return fmt.Errorf("gagal menulis file ke ZIP: %w", err)
	}

	return nil
}
