// controllers/downloadIjazahController.go
package arsip_ijazahs

/*
backend akan:
-Ambil storageType & fileID.
-Panggil DownloadFileFromDropbox(fileID) dengan token backend.
-Stream hasilnya ke browser.

Dengan begitu:
-User tidak perlu login Dropbox.
-Link langsung ke Dropbox tidak bocor.
-File tetap aman di server.
*/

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

// Download satu ijazah (streaming langsung)
func DownloadIjazah(c *gin.Context) {
	id := c.Param("id")
	var ijazah models.ArsipIjazah

	if err := config.DB.First(&ijazah, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data ijazah tidak ditemukan."})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mencari data ijazah."})
		return
	}

	if ijazah.DriveFileID == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": "File tidak ditemukan atau data tidak lengkap."})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(ijazah.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// 1) Coba unduh berdasarkan DriveFileID
	reader, fileName, err := helper.DownloadFile(storageType, ijazah.DriveFileID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengunduh file", "details": err.Error()})
		return
	}

	// 2) Jika nama dari Dropbox tidak cocok dengan NamaFile di DB, fallback unduh by-path
	if strings.EqualFold(storageType, "DROPBOX") &&
		ijazah.NamaFile != "" &&
		!strings.EqualFold(strings.TrimSpace(fileName), strings.TrimSpace(ijazah.NamaFile)) {

		_ = reader.Close()

		path := ijazah.NamaFile
		if !strings.HasPrefix(path, "/") {
			path = "/Arsip Ijazah/" + path
		}

		reader2, fileName2, err2 := helper.DownloadFile(storageType, path)
		if err2 == nil && strings.TrimSpace(fileName2) != "" {
			reader = reader2
			fileName = fileName2
		} else {
			reader, fileName, err = helper.DownloadFile(storageType, ijazah.DriveFileID)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengunduh file setelah fallback", "details": err.Error()})
				return
			}
		}
	}

	defer reader.Close()

	// 6️⃣ Tentukan nama file hasil download
	namaSiswa := strings.TrimSpace(ijazah.NamaSiswa)
	if namaSiswa == "" {
		namaSiswa = "Tanpa_Nama"
	}

	nisn := strings.TrimSpace(ijazah.NISN)
	if nisn == "" {
		nisn = fmt.Sprintf("ID%s", id)
	}

	// Hilangkan spasi & karakter ilegal dari nama file
	safeNamePart := strings.ReplaceAll(namaSiswa, " ", "_")
	safeNamePart = strings.ReplaceAll(safeNamePart, ".", "_")
	safeNamePart = strings.ReplaceAll(safeNamePart, "/", "_")

	safeName := fmt.Sprintf("%s_%s.pdf", safeNamePart, nisn)
	if safeName == "" {
		safeName = fmt.Sprintf("ijazah_%s.pdf", id)
	}

	// Tentukan MIME type berdasarkan ekstensi (dipertahankan dari skrip Anda)
	mimeType := "application/pdf"
	if !strings.HasSuffix(strings.ToLower(safeName), ".pdf") {
		mimeType = "application/octet-stream"
	}

	// Header Content-Disposition yang memaksa unduhan
	contentDisposition := fmt.Sprintf(`attachment; filename="%s"; filename*=UTF-8''%s`,
		safeName, url.PathEscape(safeName))

	// Menggunakan c.DataFromReader untuk pengiriman data yang lebih andal
	c.DataFromReader(
		http.StatusOK,
		-1, // Content Length tidak diketahui
		mimeType,
		reader,
		map[string]string{
			"Content-Disposition": contentDisposition,
			"Cache-Control":       "no-store",
			"Pragma":              "no-cache",
		},
	)
}

// Download batch ijazah ke ZIP (streaming)
func DownloadIjazahBatchZip(c *gin.Context) {
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Daftar ID kosong atau tidak valid"})
		return
	}

	var ijazahList []models.ArsipIjazah
	if err := config.DB.Where("id IN ?", req.IDs).Find(&ijazahList).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data ijazah"})
		return
	}

	tempDir := filepath.Join(os.TempDir(), fmt.Sprintf("ijazah_batch_%d", time.Now().UnixNano()))
	if err := os.MkdirAll(tempDir, 0700); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat direktori sementara"})
		return
	}
	defer os.RemoveAll(tempDir)

	var files []string
	var namesInZip []string
	var failedDownloads []string

	for _, ij := range ijazahList {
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

	zipPath := filepath.Join(os.TempDir(), fmt.Sprintf("ijazah-batch-%d.zip", time.Now().Unix()))
	if err := helper.CreateZipFromFiles(zipPath, files, namesInZip); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat file ZIP", "details": err.Error()})
		return
	}
	defer os.Remove(zipPath)

	c.FileAttachment(zipPath, "ijazah_batch.zip")
}

// DownloadTemplateExcelIjazah menghasilkan template Excel (.xlsx) untuk upload batch metadata arsip ijazah
func DownloadTemplateExcelIjazah(c *gin.Context) {
	f := excelize.NewFile()
	defer f.Close()

	sheetName := "Template Ijazah"
	f.SetSheetName("Sheet1", sheetName)

	headers := []string{
		"nama_siswa",
		"nisn",
		"kelas",
		"tempat_lahir",
		"tanggal_lahir",
		"bulan_lahir",
		"tahun_lahir",
		"tahun_lulus",
		"keterangan",
	}

	for colIdx, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(colIdx+1, 1)
		f.SetCellValue(sheetName, cell, h)
	}

	headerStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"4F46E5"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
	})
	f.SetRowStyle(sheetName, 1, 1, headerStyle)

	// Dummy data contoh pengisian baris
	dummyRows := [][]interface{}{
		{"AHMAD FAUZI", "0051234567", "9A", "Jakarta", "15", "05", "2006", "2023-2024", "Lulus"},
		{"SITI AMINAH", "0057654321", "9B", "Bandung", "20", "08", "2006", "2023-2024", "Lulus"},
	}

	for rIdx, row := range dummyRows {
		rowNum := rIdx + 2
		for cIdx, val := range row {
			cell, _ := excelize.CoordinatesToCellName(cIdx+1, rowNum)
			f.SetCellValue(sheetName, cell, val)
		}
	}

	f.SetColWidth(sheetName, "A", "A", 26)
	f.SetColWidth(sheetName, "B", "B", 18)
	f.SetColWidth(sheetName, "C", "C", 12)
	f.SetColWidth(sheetName, "D", "D", 20)
	f.SetColWidth(sheetName, "E", "G", 15)
	f.SetColWidth(sheetName, "H", "I", 18)

	c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	c.Header("Content-Disposition", "attachment; filename=template_batch_ijazah.xlsx")
	c.Header("File-Name", "template_batch_ijazah.xlsx")
	c.Header("Access-Control-Expose-Headers", "Content-Disposition, File-Name")

	if err := f.Write(c.Writer); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghasilkan template Excel"})
	}
}
