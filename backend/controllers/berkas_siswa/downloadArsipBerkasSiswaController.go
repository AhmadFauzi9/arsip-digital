// FILE: backend/controllers/berkas_siswa/downloadArsipBerkasSiswaController.go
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
)

type DownloadZipArsipByClassRequest struct {
	TahunAjaran string `json:"tahun_ajaran"`
	Kelas       string `json:"kelas" binding:"required"`
}

func normalizeKelasForQuery(kelas string) string {
	s := strings.TrimSpace(kelas)
	s = strings.TrimPrefix(strings.ToLower(s), "kelas")
	s = strings.TrimSpace(s)
	s = strings.ToUpper(s)
	s = strings.ReplaceAll(s, "-", "")
	s = strings.ReplaceAll(s, " ", "")
	return s
}

func DownloadArsipBerkasSiswaByClass(c *gin.Context) {
	var req DownloadZipArsipByClassRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	tahun := strings.TrimSpace(req.TahunAjaran)
	kelasRaw := strings.TrimSpace(req.Kelas)
	kelasNorm := normalizeKelasForQuery(kelasRaw)

	if kelasNorm == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "kelas wajib diisi"})
		return
	}

	q := config.DB.Model(&models.BerkasSiswaArsip{})
	if tahun != "" {
		q = q.Where("tahun_ajaran = ?", tahun)
	}

	// arsip: field Kelas idealnya sudah ternormalisasi (9A, 9B, dst)
	if len(kelasNorm) == 1 { // "9" => semua prefix 9
		q = q.Where("kelas LIKE ?", kelasNorm+"%")
	} else {
		q = q.Where("kelas = ?", kelasNorm)
	}

	var data []models.BerkasSiswaArsip
	if err := q.Order("kelas asc").Order("nama_siswa asc").Find(&data).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data arsip"})
		return
	}
	if len(data) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data arsip tidak ditemukan untuk kelas tersebut"})
		return
	}

	zipFileName := fmt.Sprintf("ArsipBerkasSiswaKelas_%s", kelasNorm)
	if tahun != "" {
		zipFileName = fmt.Sprintf("%s_TA_%s", zipFileName, strings.ReplaceAll(tahun, "/", "-"))
	}
	zipFileName += ".zip"

	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)

	// ✅ Rekap CSV (mirip zip berkas_siswa)
	if err := addRekapCSVToZipArsip(zw, data, kelasNorm, tahun); err != nil {
		_ = zw.Close()
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	// ✅ File per siswa
	for _, s := range data {
		storage := strings.ToUpper(strings.TrimSpace(s.StorageType))
		if storage == "" {
			storage = "DROPBOX"
		}

		if strings.TrimSpace(s.DriveFileIDIjazahDepan) != "" {
			if err := addFileToZipArsip(zw, storage, s, "Ijazah_Depan", s.DriveFileIDIjazahDepan); err != nil {
				_ = zw.Close()
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}
		}
		if strings.TrimSpace(s.DriveFileIDIjazahBelakang) != "" {
			if err := addFileToZipArsip(zw, storage, s, "Transkrip", s.DriveFileIDIjazahBelakang); err != nil {
				_ = zw.Close()
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}
		}
		if strings.TrimSpace(s.DriveFileIDKK) != "" {
			if err := addFileToZipArsip(zw, storage, s, "KK", s.DriveFileIDKK); err != nil {
				_ = zw.Close()
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}
		}
	}

	if err := zw.Close(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyelesaikan zip"})
		return
	}

	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s", zipFileName))
	c.Data(http.StatusOK, "application/zip", buf.Bytes())
}

func addFileToZipArsip(zipWriter *zip.Writer, storage string, siswa models.BerkasSiswaArsip, fileLabel string, driveFileID string) error {
	// samakan gaya penamaan dengan zip berkas_siswa
	nama := strings.TrimSpace(siswa.NamaSiswa)
	if nama == "" {
		nama = fmt.Sprintf("siswa_%d", siswa.ID)
	}
	nisn := strings.TrimSpace(siswa.NISN)
	if nisn == "" {
		nisn = fmt.Sprintf("ID_%d", siswa.ID)
	}

	entryName := fmt.Sprintf("%s_%s_%s.pdf",
		fileLabel,
		sanitizeFileNameForZip(nama),
		sanitizeFileNameForZip(nisn),
	)

	reader, _, err := helper.DownloadFile(storage, driveFileID)
	if err != nil {
		return fmt.Errorf("gagal download (%s): %v", entryName, err)
	}
	defer reader.Close()

	w, err := zipWriter.Create(entryName)
	if err != nil {
		return fmt.Errorf("gagal membuat entry zip: %v", err)
	}

	if _, err := io.Copy(w, reader); err != nil {
		return fmt.Errorf("gagal menulis ke zip: %v", err)
	}
	return nil
}

func addRekapCSVToZipArsip(zipWriter *zip.Writer, siswaList []models.BerkasSiswaArsip, kelasKey string, tahun string) error {
	fileName := fmt.Sprintf("Rekap_Data_%s.csv", kelasKey)

	w, err := zipWriter.Create(fileName)
	if err != nil {
		return fmt.Errorf("gagal membuat file csv di zip: %v", err)
	}

	cw := csv.NewWriter(w)
	defer cw.Flush()

	_ = cw.Write([]string{
		"NamaSiswa", "INDUK", "NISN", "Kelas", "TahunAjaran",
		"AdaIjazahDepan", "AdaTranskrip", "AdaKK",
	})

	for _, s := range siswaList {
		_ = cw.Write([]string{
			strings.TrimSpace(s.NamaSiswa),
			strings.TrimSpace(s.Induk),
			strings.TrimSpace(s.NISN),
			strings.TrimSpace(s.Kelas),
			strings.TrimSpace(s.TahunAjaran),
			boolToYA(s.HasIjazahDepan),
			boolToYA(s.HasIjazahBelakang),
			boolToYA(s.HasKK),
		})
	}

	if err := cw.Error(); err != nil {
		return fmt.Errorf("gagal menulis csv: %v", err)
	}
	_ = tahun // biar mudah kalau mau dipakai nanti
	return nil
}

func boolToYA(v bool) string {
	if v {
		return "YA"
	}
	return "TIDAK"
}

func sanitizeFileNameForZip(s string) string {
	s = strings.TrimSpace(s)
	replacer := strings.NewReplacer(
		"/", "-",
		"\\", "-",
		":", "-",
		"*", "-",
		"?", "-",
		"\"", "-",
		"<", "-",
		">", "-",
		"|", "-",
	)
	s = replacer.Replace(s)
	if s == "" {
		return fmt.Sprintf("item_%d", time.Now().Unix())
	}
	return s
}
