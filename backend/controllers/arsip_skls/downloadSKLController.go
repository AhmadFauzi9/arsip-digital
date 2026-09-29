// controllers/downloadSKLController.go
package arsip_skls

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/xuri/excelize/v2"
	"gorm.io/gorm"
)

// DownloadTemplateExcelSKL menghasilkan file template excel untuk upload batch SKL
func DownloadTemplateExcelSKL(c *gin.Context) {
	f := excelize.NewFile()
	defer f.Close()
	sheetName := "Template SKL"
	f.SetSheetName("Sheet1", sheetName)

	// Header kolom template
	headers := []string{
		"nama_siswa",
		"nisn",
		"kelas",
		"tempat_lahir",
		"tanggal_lahir",
		"tahun_lulus",
		"keterangan",
	}

	for i, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(i+1, 1)
		f.SetCellValue(sheetName, cell, h)
	}

	// Format Header: Background Biru/Indigo, Huruf Putih Tebal, Rata Tengah
	headerStyle, err := f.NewStyle(&excelize.Style{
		Font: &excelize.Font{
			Bold:  true,
			Color: "#FFFFFF",
		},
		Fill: excelize.Fill{
			Type:    "pattern",
			Color:   []string{"#4F46E5"},
			Pattern: 1,
		},
		Alignment: &excelize.Alignment{
			Horizontal: "center",
			Vertical:   "center",
		},
	})
	if err == nil {
		lastCol, _ := excelize.CoordinatesToCellName(len(headers), 1)
		f.SetCellStyle(sheetName, "A1", lastCol, headerStyle)
	}

	// Baris Dummy Data Contoh
	dummyData := [][]interface{}{
		{"Ahmad Fauzi", "0012345678", "9A", "Jakarta", "15/08/2008", "2023/2024", "Tidak ada tanggungan"},
		{"Siti Aminah", "0087654321", "9B", "Bandung", "22/11/2008", "2023/2024", "Tidak ada tanggungan"},
	}

	for rowIdx, row := range dummyData {
		for colIdx, val := range row {
			cell, _ := excelize.CoordinatesToCellName(colIdx+1, rowIdx+2)
			f.SetCellValue(sheetName, cell, val)
		}
	}

	// Set lebar kolom otomatis agar rapi
	for i := 1; i <= len(headers); i++ {
		colName, _ := excelize.ColumnNumberToName(i)
		f.SetColWidth(sheetName, colName, colName, 18)
	}

	fileName := "template_batch_skl.xlsx"
	c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, fileName))

	if err := f.Write(c.Writer); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat template Excel"})
		return
	}
}

// Download satu skl (streaming langsung)
func DownloadSKL(c *gin.Context) {
	id := c.Param("id")
	var skl models.SKL

	if err := config.DB.First(&skl, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data skl tidak ditemukan."})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mencari data skl."})
		return
	}

	if skl.DriveFileID == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": "File tidak ditemukan atau data tidak lengkap."})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(skl.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// 1) Coba unduh berdasarkan DriveFileID
	reader, fileName, err := helper.DownloadFile(storageType, skl.DriveFileID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengunduh file", "details": err.Error()})
		return
	}

	// 2) Jika nama dari Dropbox tidak cocok dengan NamaFile di DB, fallback unduh by-path
	if strings.EqualFold(storageType, "DROPBOX") &&
		skl.NamaFile != "" &&
		!strings.EqualFold(strings.TrimSpace(fileName), strings.TrimSpace(skl.NamaFile)) {

		// Tutup stream pertama sebelum fallback
		_ = reader.Close()

		path := skl.NamaFile
		if !strings.HasPrefix(path, "/") {
			path = "/Arsip SKL/" + path
		}

		reader2, fileName2, err2 := helper.DownloadFile(storageType, path)
		if err2 == nil && strings.TrimSpace(fileName2) != "" {
			reader = reader2
			fileName = fileName2
		} else {
			// Jika fallback gagal, pakai hasil pertama (meski namanya tidak match)
			// NOTE: Dalam kondisi data DB salah, minimal tetap bisa terunduh.
			// Tetapi idealnya perbaiki DriveFileID di DB untuk record ini.
			reader, fileName, err = helper.DownloadFile(storageType, skl.DriveFileID)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengunduh file setelah fallback", "details": err.Error()})
				return
			}
		}
	}

	defer reader.Close()

	// Amankan nama file
	safeName := strings.TrimSpace(fileName)
	if safeName == "" {
		safeName = "skl.pdf"
	}

	// Header download (sertakan filename* agar kompatibel nama UTF-8)
	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"; filename*=UTF-8''%s`,
		safeName, url.PathEscape(safeName)))

	c.Status(http.StatusOK)
	if _, copyErr := io.Copy(c.Writer, reader); copyErr != nil {
		// Log saja; response sudah mulai dikirim
		fmt.Println("Gagal streaming file:", copyErr)
	}
}

// Download batch skl ke ZIP (streaming)
func DownloadSKLBatchZip(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Daftar ID kosong atau tidak valid"})
		return
	}

	var sklList []models.SKL
	if err := config.DB.Where("id IN ?", req.IDs).Find(&sklList).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data skl"})
		return
	}

	tempDir := filepath.Join(os.TempDir(), fmt.Sprintf("skl_batch_%d", time.Now().UnixNano()))
	if err := os.MkdirAll(tempDir, 0700); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat direktori sementara"})
		return
	}
	defer os.RemoveAll(tempDir)

	var files []string
	var namesInZip []string
	var failedDownloads []string

	for _, ij := range sklList {
		if ij.DriveFileID == "" {
			failedDownloads = append(failedDownloads, fmt.Sprintf("ID %d: DriveFileID kosong", ij.ID))
			continue
		}

		storage := strings.ToUpper(strings.TrimSpace(ij.StorageType))
		if storage == "" {
			storage = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
		}

		reader, fileName, err := helper.DownloadFile(storage, ij.DriveFileID)
		if err != nil {
			failedDownloads = append(failedDownloads, fmt.Sprintf("%s (id=%d) gagal unduh: %v", ij.NamaFile, ij.ID, err))
			continue
		}

		// Gunakan nama unik agar tidak tertimpa
		tmpPath := filepath.Join(tempDir, fmt.Sprintf("%d_%s", ij.ID, fileName))
		outF, err := os.Create(tmpPath)
		if err != nil {
			reader.Close()
			failedDownloads = append(failedDownloads, fmt.Sprintf("Gagal tulis tmp file %s: %v", tmpPath, err))
			continue
		}

		if _, err := io.Copy(outF, reader); err != nil {
			reader.Close()
			outF.Close()
			failedDownloads = append(failedDownloads, fmt.Sprintf("Gagal copy ke tmp file %s: %v", tmpPath, err))
			continue
		}

		reader.Close()
		outF.Close()

		files = append(files, tmpPath)
		namesInZip = append(namesInZip, fileName) // di dalam ZIP tetap pakai nama asli
	}

	if len(files) == 0 {
		c.JSON(http.StatusNotFound, gin.H{
			"error":   "Tidak ada file yang berhasil diunduh untuk dibuat ZIP",
			"details": failedDownloads,
		})
		return
	}

	zipPath := filepath.Join(os.TempDir(), fmt.Sprintf("skl-batch-%d.zip", time.Now().Unix()))
	if err := helper.CreateZipFromFiles(zipPath, files, namesInZip); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat file ZIP", "details": err.Error()})
		return
	}
	defer os.Remove(zipPath)

	c.FileAttachment(zipPath, "skl_batch.zip")
}
