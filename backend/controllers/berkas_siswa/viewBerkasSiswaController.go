// FILE: backend/controllers/berkas_siswa/viewBerkasSiswaController.go
package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"bytes"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// ViewBerkasSiswa: Handler tunggal untuk view/download Ijazah (Merge auto) atau KK
func ViewBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	fileType := strings.ToLower(c.Param("type")) // 'ijazah' atau 'kk'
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
	var tempMergedPath string // Untuk track file temp yang perlu dihapus

	// 2. Logic Selection
	switch fileType {
	case "ijazah":
		hasDepan := berkas.HasIjazahDepan && berkas.DriveFileIDIjazahDepan != ""
		hasBelakang := berkas.HasIjazahBelakang && berkas.DriveFileIDIjazahBelakang != ""

		if hasDepan && hasBelakang {
			// --- CASE A: MERGE DUA FILE ---
			// 1. Download Stream Depan
			readerDepan, _, err1 := helper.DownloadFile(storageType, berkas.DriveFileIDIjazahDepan)
			if err1 != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal download bagian depan: " + err1.Error()})
				return
			}
			defer readerDepan.Close()

			// 2. Download Stream Belakang
			readerBelakang, _, err2 := helper.DownloadFile(storageType, berkas.DriveFileIDIjazahBelakang)
			if err2 != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal download bagian belakang: " + err2.Error()})
				return
			}
			defer readerBelakang.Close()

			// 3. Buffer ke Memory (Diperlukan karena MergePDFs butuh ReadSeeker)
			// Catatan: Jika file sangat besar (>100MB), sebaiknya simpan ke temp file dulu, bukan RAM.
			// Tapi untuk Ijazah (1-2MB), RAM aman.
			bufDepan := new(bytes.Buffer)
			bufBelakang := new(bytes.Buffer)
			io.Copy(bufDepan, readerDepan)
			io.Copy(bufBelakang, readerBelakang)

			readers := []io.ReadSeeker{
				bytes.NewReader(bufDepan.Bytes()),
				bytes.NewReader(bufBelakang.Bytes()),
			}

			// 4. Proses Merge
			mergedPath, err := helper.MergePDFs(readers)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menggabungkan PDF: " + err.Error()})
				return
			}

			// 5. Buka File Hasil Merge
			fileMerged, err := os.Open(mergedPath)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuka file hasil merge."})
				return
			}

			finalReader = fileMerged
			finalName = fmt.Sprintf("IJAZAH_LENGKAP_%s_%s.pdf", berkas.NamaSiswa, berkas.NISN)
			tempMergedPath = mergedPath // Tandai untuk dihapus nanti

		} else if hasDepan {
			// --- CASE B: HANYA DEPAN ---
			r, name, err := helper.DownloadFile(storageType, berkas.DriveFileIDIjazahDepan)
			if err != nil {
				c.JSON(http.StatusNotFound, gin.H{"error": "Gagal download file depan."})
				return
			}
			finalReader = r
			finalName = ternary(berkas.NamaFileIjazahDepan != "", berkas.NamaFileIjazahDepan, name)

		} else if hasBelakang {
			// --- CASE C: HANYA BELAKANG ---
			r, name, err := helper.DownloadFile(storageType, berkas.DriveFileIDIjazahBelakang)
			if err != nil {
				c.JSON(http.StatusNotFound, gin.H{"error": "Gagal download file belakang."})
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
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal download KK: " + err.Error()})
			return
		}
		finalReader = r
		finalName = ternary(berkas.NamaFileKK != "", berkas.NamaFileKK, name)

	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tipe file tidak valid."})
		return
	}

	// 3. Cleanup Function
	defer func() {
		finalReader.Close()
		if tempMergedPath != "" {
			// Hapus file merge sementara setelah stream selesai (best effort)
			// Beri delay sedikit untuk memastikan handle lepas (penting di Windows)
			go func() {
				time.Sleep(2 * time.Second)
				os.Remove(tempMergedPath)
			}()
		}
	}()

	// 4. Override nama file jika ada param
	if filenameParam != "" {
		finalName = filenameParam
	}
	finalName = helper.SanitizeFileName(finalName)
	if !strings.HasSuffix(strings.ToLower(finalName), ".pdf") {
		finalName += ".pdf"
	}

	// 5. Set Headers & Stream
	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf(`inline; filename="%s"; filename*=UTF-8''%s`, finalName, url.PathEscape(finalName)))

	if _, err := io.Copy(c.Writer, finalReader); err != nil {
		fmt.Println("Error streaming file:", err)
	}
}

// Helper kecil
func ternary(condition bool, a, b string) string {
	if condition {
		return a
	}
	return b
}
