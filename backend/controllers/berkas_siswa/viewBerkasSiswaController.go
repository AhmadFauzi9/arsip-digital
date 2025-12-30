// FILE: backend/controllers/berkas_siswa/viewBerkasSiswaController.go
package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"io"
	"mime"
	"net/http"
	"net/url"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// ViewBerkasSiswa: Handler Sederhana (Direct Access - No Merge)
func ViewBerkasSiswa(c *gin.Context) {
	// DEBUG LOG: Cek apakah kode ini dipanggil
	fmt.Println("-------------------------------------------------")
	fmt.Println("🔥 DEBUG: CONTROLLER BARU DIPANGGIL (DIRECT VIEW) 🔥")
	fmt.Println("-------------------------------------------------")

	id := c.Param("id")
	// Parameter type bisa berupa: 'ijazah_depan', 'ijazah_belakang', atau 'kk'
	fileType := strings.ToLower(c.Param("type"))
	filenameParam := c.Param("filename")

	// 1. Ambil Data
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
	var fileID string

	// Helper untuk nama file
	cleanName := helper.SanitizeFileName(berkas.NamaSiswa)
	if cleanName == "" {
		cleanName = "SISWA"
	}

	// 2. Logic Selection (DIRECT ACCESS)
	switch fileType {
	case "ijazah_depan":
		if !berkas.HasIjazahDepan || berkas.DriveFileIDIjazahDepan == "" {
			c.JSON(http.StatusNotFound, gin.H{"error": "File Ijazah Bagian Depan belum diunggah."})
			return
		}
		fileID = berkas.DriveFileIDIjazahDepan
		defaultName := fmt.Sprintf("BERKAS_IJAZAH_DEPAN_%s.pdf", cleanName)
		finalName = ternary(berkas.NamaFileIjazahDepan != "", berkas.NamaFileIjazahDepan, defaultName)

	case "ijazah_belakang":
		if !berkas.HasIjazahBelakang || berkas.DriveFileIDIjazahBelakang == "" {
			c.JSON(http.StatusNotFound, gin.H{"error": "File Ijazah Bagian Belakang (Transkrip) belum diunggah."})
			return
		}
		fileID = berkas.DriveFileIDIjazahBelakang
		defaultName := fmt.Sprintf("BERKAS_IJAZAH_BELAKANG_%s.pdf", cleanName)
		finalName = ternary(berkas.NamaFileIjazahBelakang != "", berkas.NamaFileIjazahBelakang, defaultName)

	case "kk":
		if !berkas.HasKK || berkas.DriveFileIDKK == "" {
			c.JSON(http.StatusNotFound, gin.H{"error": "Berkas KK belum diunggah."})
			return
		}
		fileID = berkas.DriveFileIDKK
		defaultName := fmt.Sprintf("BERKAS_KK_%s.pdf", cleanName)
		finalName = ternary(berkas.NamaFileKK != "", berkas.NamaFileKK, defaultName)

	// Fallback untuk kompatibilitas lama
	case "ijazah":
		if berkas.HasIjazahDepan {
			fileID = berkas.DriveFileIDIjazahDepan
			finalName = ternary(berkas.NamaFileIjazahDepan != "", berkas.NamaFileIjazahDepan, fmt.Sprintf("BERKAS_IJAZAH_%s.pdf", cleanName))
		} else if berkas.HasIjazahBelakang {
			fileID = berkas.DriveFileIDIjazahBelakang
			finalName = ternary(berkas.NamaFileIjazahBelakang != "", berkas.NamaFileIjazahBelakang, fmt.Sprintf("BERKAS_TRANSKRIP_%s.pdf", cleanName))
		} else {
			c.JSON(http.StatusNotFound, gin.H{"error": "Berkas Ijazah belum diunggah."})
			return
		}

	default:
		// Perhatikan pesan error ini berbeda dengan log lama Anda
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipe file tidak valid. Gunakan: ijazah_depan, ijazah_belakang, atau kk"})
		return
	}

	// 3. Eksekusi Download
	r, _, err := helper.DownloadFile(storageType, fileID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Gagal mengunduh file fisik (Mungkin terhapus di storage): " + err.Error()})
		return
	}
	finalReader = r

	// 4. Cleanup saat selesai stream
	defer finalReader.Close()

	// 5. Override nama file jika ada param
	if filenameParam != "" {
		finalName = filenameParam
	}
	finalName = helper.SanitizeFileName(finalName)
	if !strings.HasSuffix(strings.ToLower(finalName), ".pdf") {
		finalName += ".pdf"
	}

	// 6. Set Headers & Stream
	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf(`inline; filename="%s"; filename*=UTF-8''%s`, finalName, url.PathEscape(finalName)))

	if _, err := io.Copy(c.Writer, finalReader); err != nil {
		fmt.Println("Error streaming file:", err)
	}
}

func ViewBerkasSiswaArsip(c *gin.Context) {
	idStr := c.Param("id")
	fileType := strings.TrimSpace(c.Param("type"))

	id64, err := strconv.ParseUint(idStr, 10, 64)
	if err != nil || id64 == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "id tidak valid"})
		return
	}

	var rec models.BerkasSiswaArsip
	if err := config.DB.First(&rec, uint(id64)).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "data arsip tidak ditemukan"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	fileID, fileName, hasFile := pickFileFromArsip(&rec, fileType)
	if !hasFile || strings.TrimSpace(fileID) == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": "berkas tidak tersedia"})
		return
	}

	storageKey := strings.ToUpper(strings.TrimSpace(rec.StorageType))
	reader, originalName, err := helper.DownloadFile(storageKey, fileID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	defer reader.Close()

	nm := strings.TrimSpace(fileName)
	nm = strings.TrimPrefix(nm, "/")
	if nm == "" {
		nm = originalName
	}
	if nm == "" {
		nm = fmt.Sprintf("%s_%d", fileType, rec.ID)
	}

	ext := filepath.Ext(nm)
	ctype := mime.TypeByExtension(ext)
	if ctype == "" {
		ctype = "application/pdf"
	}

	disposition := "inline"
	if strings.Contains(c.FullPath(), "/download/") {
		disposition = "attachment"
	}
	c.Header("Content-Disposition", fmt.Sprintf("%s; filename=\"%s\"", disposition, nm))
	c.DataFromReader(http.StatusOK, -1, ctype, reader, nil)
}

func ternary(condition bool, a, b string) string {
	if condition {
		return a
	}
	return b
}
