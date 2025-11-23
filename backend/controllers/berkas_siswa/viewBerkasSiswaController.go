package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// 👁️ ViewBerkasSiswaSingleFile: Digunakan untuk menampilkan (streaming) Ijazah atau KK secara terpisah.
// Menggunakan satu fungsi dengan parameter ':type' (ijazah atau kk) untuk efisiensi route dan kode.
func ViewBerkasSiswa(c *gin.Context) {
	// Ambil ID dan jenis berkas
	id := c.Param("id")
	fileType := strings.ToLower(c.Param("type")) // 'ijazah' atau 'kk'
	filenameParam := c.Param("filename")

	// 1. Ambil Data Berkas Siswa
	var berkas models.BerkasSiswa
	if err := config.DB.First(&berkas, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Data berkas siswa tidak ditemukan."})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mencari data berkas siswa."})
		return
	}

	var driveFileID string
	var fallbackName string

	// 2. Tentukan File mana yang akan di-view berdasarkan parameter ':type'
	switch fileType {
	case "ijazah":
		driveFileID = berkas.DriveFileIDIjazah
		fallbackName = "ijazah_" + berkas.NISN + ".pdf"
	case "kk":
		driveFileID = berkas.DriveFileIDKK
		fallbackName = "kk_" + berkas.NISN + ".pdf"
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Jenis berkas tidak valid. Gunakan 'ijazah' atau 'kk'."})
		return
	}

	// 3. Cek ketersediaan file ID
	if driveFileID == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": fmt.Sprintf("File %s tidak ditemukan atau belum diunggah.", fileType)})
		return
	}

	// 4. Tentukan Storage Type
	storageType := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// 5. Unduh File (Streaming)
	reader, _, err := helper.DownloadFile(storageType, driveFileID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file", "details": err.Error()})
		return
	}
	defer reader.Close()

	// 6. Tentukan Nama File untuk Header
	safeName := filenameParam
	if safeName == "" {
		safeName = fallbackName
	}

	// 7. Set Header dan Streaming
	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf(
		`inline; filename="%s"; filename*=UTF-8''%s`,
		safeName, url.PathEscape(safeName)))

	c.Status(http.StatusOK)
	if _, copyErr := io.Copy(c.Writer, reader); copyErr != nil {
		fmt.Println("Gagal streaming file:", copyErr)
	}
}
