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
	"path"
	"sort"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type DownloadZipArsipByClassRequest struct {
	TahunAjaran string `json:"tahun_ajaran"`
	Kelas       string `json:"kelas" binding:"required"` // "9" / "9A" / "9-A"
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

func normalizeKelasStrict(kelas string) string {
	s := strings.ToUpper(strings.TrimSpace(kelas))
	s = strings.ReplaceAll(s, "-", "")
	s = strings.ReplaceAll(s, " ", "")
	return s
}

func createFileNameForZip(label string, siswaName string, nisn string, noInduk string, originalFileName string) string {
	ext := strings.ToLower(path.Ext(originalFileName))
	if ext == "" {
		ext = ".pdf"
	}
	nama := helper.SanitizeFileNameUpper(siswaName)
	if nama == "" {
		nama = "SISWA"
	}
	nisn = helper.SanitizeNamaFile(nisn)
	noInduk = helper.SanitizeNamaFile(noInduk)

	parts := []string{label, nama}
	if nisn != "" {
		parts = append(parts, nisn)
	}
	if noInduk != "" {
		parts = append(parts, noInduk)
	}
	return strings.Join(parts, "_") + ext
}

func createCSVForZipArsip(data []models.BerkasSiswaArsip) ([]byte, error) {
	var buf bytes.Buffer
	w := csv.NewWriter(&buf)

	header := []string{
		"Nama Siswa", "No Induk", "NISN", "Kelas", "Tahun Ajaran", "Keterangan",
		"Storage Type", "Archived At",
	}
	if err := w.Write(header); err != nil {
		return nil, err
	}

	for _, r := range data {
		archivedAt := ""
		// kalau field ArchivedAt ada & time.Time
		if !r.ArchivedAt.IsZero() {
			archivedAt = r.ArchivedAt.Format(time.RFC3339)
		}

		row := []string{
			r.NamaSiswa,
			r.Induk,
			r.NISN,
			r.Kelas,
			r.TahunAjaran,
			r.Keterangan,
			r.StorageType,
			archivedAt,
		}
		if err := w.Write(row); err != nil {
			return nil, err
		}
	}
	w.Flush()
	if err := w.Error(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// kandidat path: pakai path yang tersimpan dulu, kalau gagal coba path arsip yang seharusnya
func buildCandidatePaths(storageType string, item models.BerkasSiswaArsip, storedPath string, storedFileName string, defaultFileName string) []string {
	p := strings.TrimSpace(storedPath)
	st := strings.ToUpper(strings.TrimSpace(storageType))

	var out []string
	if p != "" {
		out = append(out, p)
	}
	if st != "DROPBOX" {
		return out
	}

	archiveRoot := config.GetEnv("DROPBOX_MAIN_FOLDER_ARSIP_BERKAS", "/Arsip Berkas Siswa")
	folder := path.Join(archiveRoot, fmt.Sprintf("Kelas %s TA %s", normalizeKelasStrict(item.Kelas), strings.TrimSpace(item.TahunAjaran)))

	// nama file: prioritas NamaFile* -> basename dari storedPath -> default
	name := strings.TrimSpace(storedFileName)
	name = strings.TrimPrefix(name, "/")
	if name == "" && p != "" {
		base := path.Base(p)
		if base != "." && base != "/" {
			name = base
		}
	}
	if name == "" {
		name = defaultFileName
	}
	name = strings.TrimPrefix(name, "/")

	alt := path.Join(folder, name)
	if alt != "" && alt != p {
		out = append(out, alt)
	}

	// unik
	seen := map[string]bool{}
	uniq := make([]string, 0, len(out))
	for _, v := range out {
		if vv := strings.TrimSpace(v); vv != "" && !seen[vv] {
			seen[vv] = true
			uniq = append(uniq, vv)
		}
	}
	return uniq
}

func addDropboxFileToZip(zipWriter *zip.Writer, zipFolder string, item models.BerkasSiswaArsip, filePath string, fileName string, label string, defaultFileName string) error {
	storageType := strings.ToUpper(strings.TrimSpace(item.StorageType))
	if storageType == "" {
		storageType = "DROPBOX"
	}

	candidates := buildCandidatePaths(storageType, item, filePath, fileName, defaultFileName)

	var lastErr error
	for _, p := range candidates {
		reader, _, err := helper.DownloadFile(storageType, p)
		if err != nil {
			lastErr = err
			continue
		}
		defer reader.Close()

		zipEntryName := createFileNameForZip(label, item.NamaSiswa, item.NISN, item.Induk, fileName)
		zipEntryPath := zipFolder + "/" + zipEntryName

		w, err := zipWriter.Create(zipEntryPath)
		if err != nil {
			reader.Close()
			return err
		}

		if _, err := io.Copy(w, reader); err != nil {
			reader.Close()
			return err
		}
		reader.Close()
		return nil
	}

	return fmt.Errorf("dropbox download error: %v (coba path: %v)", lastErr, candidates)
}

func DownloadArsipBerkasSiswaByClass(c *gin.Context) {
	var req DownloadZipArsipByClassRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	tahun := strings.TrimSpace(req.TahunAjaran)
	kelasNorm := normalizeKelasForQuery(req.Kelas)
	if kelasNorm == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "kelas wajib diisi"})
		return
	}

	q := config.DB.Model(&models.BerkasSiswaArsip{})
	if tahun != "" {
		q = q.Where("tahun_ajaran = ?", tahun)
	}
	if len(kelasNorm) == 1 { // "9" -> prefix 9
		q = q.Where("kelas LIKE ?", kelasNorm+"%")
	} else {
		q = q.Where("UPPER(REPLACE(REPLACE(kelas,'-',''),' ','')) = ?", kelasNorm)
	}

	var data []models.BerkasSiswaArsip
	if err := q.Find(&data).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data arsip"})
		return
	}
	if len(data) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data arsip tidak ditemukan untuk kelas tersebut"})
		return
	}

	// urutkan biar rapi
	sort.Slice(data, func(i, j int) bool {
		if data[i].Kelas == data[j].Kelas {
			return data[i].NamaSiswa < data[j].NamaSiswa
		}
		return data[i].Kelas < data[j].Kelas
	})

	zipFileName := fmt.Sprintf("Arsip_Berkas_Siswa_Kelas_%s", kelasNorm)
	if tahun != "" {
		zipFileName += "_TA_" + strings.ReplaceAll(tahun, "/", "-")
	}
	zipFileName += ".zip"

	zipFolder := fmt.Sprintf("Kelas_%s", kelasNorm)
	if tahun != "" {
		zipFolder += "_TA_" + strings.ReplaceAll(tahun, "/", "-")
	}
	zipFolder = helper.SanitizeFileNamePreserve(zipFolder)

	var zipBuffer bytes.Buffer
	zipWriter := zip.NewWriter(&zipBuffer)

	// ✅ CSV (excel)
	csvBytes, err := createCSVForZipArsip(data)
	if err != nil {
		zipWriter.Close()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat CSV"})
		return
	}
	csvEntry, err := zipWriter.Create(zipFolder + "/Rekap_Data_Berkas_Siswa.csv")
	if err != nil {
		zipWriter.Close()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menambahkan CSV ke ZIP"})
		return
	}
	if _, err := csvEntry.Write(csvBytes); err != nil {
		zipWriter.Close()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menulis CSV ke ZIP"})
		return
	}

	// file berkas
	for _, item := range data {
		// ijazah depan
		if item.HasIjazahDepan && strings.TrimSpace(item.DriveFileIDIjazahDepan) != "" {
			if err := addDropboxFileToZip(zipWriter, zipFolder, item, item.DriveFileIDIjazahDepan, item.NamaFileIjazahDepan, "Ijazah_Depan", "Ijazah_Depan.pdf"); err != nil {
				zipWriter.Close()
				c.JSON(http.StatusInternalServerError, gin.H{"error": fmt.Sprintf("Gagal menambahkan ijazah depan (%s): %v", item.NamaSiswa, err)})
				return
			}
		}
		// transkrip / belakang
		if item.HasIjazahBelakang && strings.TrimSpace(item.DriveFileIDIjazahBelakang) != "" {
			if err := addDropboxFileToZip(zipWriter, zipFolder, item, item.DriveFileIDIjazahBelakang, item.NamaFileIjazahBelakang, "Transkrip", "Transkrip.pdf"); err != nil {
				zipWriter.Close()
				c.JSON(http.StatusInternalServerError, gin.H{"error": fmt.Sprintf("Gagal menambahkan transkrip (%s): %v", item.NamaSiswa, err)})
				return
			}
		}
		// KK
		if item.HasKK && strings.TrimSpace(item.DriveFileIDKK) != "" {
			if err := addDropboxFileToZip(zipWriter, zipFolder, item, item.DriveFileIDKK, item.NamaFileKK, "KK", "KK.pdf"); err != nil {
				zipWriter.Close()
				c.JSON(http.StatusInternalServerError, gin.H{"error": fmt.Sprintf("Gagal menambahkan KK (%s): %v", item.NamaSiswa, err)})
				return
			}
		}
	}

	if err := zipWriter.Close(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menutup ZIP"})
		return
	}

	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s", zipFileName))
	c.Data(http.StatusOK, "application/zip", zipBuffer.Bytes())
}
