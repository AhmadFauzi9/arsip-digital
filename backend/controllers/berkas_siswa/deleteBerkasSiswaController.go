// FILE: backend/controllers/berkas_siswa/deleteBerkasSiswaController.go
package berkas_siswa

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"fmt"
	"net/http"
	"path"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type DeleteBerkasSiswaByClassRequest struct {
	Tingkat     string `json:"tingkat" binding:"required"`
	Kelas       string `json:"kelas" binding:"required"`
	TahunAjaran string `json:"tahun_ajaran"`
}

type BatchIDsRequest struct {
	IDs []uint `json:"ids" binding:"required"`
}

func sanitizeFileName(name string) string {
	n := strings.TrimSpace(name)
	n = strings.ReplaceAll(n, "/", "_")
	n = strings.ReplaceAll(n, "\\", "_")
	n = strings.ReplaceAll(n, ":", "_")
	n = strings.ReplaceAll(n, "*", "_")
	n = strings.ReplaceAll(n, "?", "_")
	n = strings.ReplaceAll(n, "\"", "_")
	n = strings.ReplaceAll(n, "<", "_")
	n = strings.ReplaceAll(n, ">", "_")
	n = strings.ReplaceAll(n, "|", "_")
	n = strings.Join(strings.Fields(n), " ")
	n = strings.ReplaceAll(n, " ", "_")
	if n == "" {
		return "file"
	}
	return n
}

func isCombinedIjazah(b *models.BerkasSiswa) bool {
	a := strings.TrimSpace(b.DriveFileIDIjazahDepan)
	c := strings.TrimSpace(b.DriveFileIDIjazahBelakang)
	return a != "" && c != "" && a == c
}

func clearIjazahDepan(b *models.BerkasSiswa) {
	b.HasIjazahDepan = false
	b.NamaFileIjazahDepan = ""
	b.LinkDriveIjazahDepan = ""
	b.DriveFileIDIjazahDepan = ""
}

func clearIjazahBelakang(b *models.BerkasSiswa) {
	b.HasIjazahBelakang = false
	b.NamaFileIjazahBelakang = ""
	b.LinkDriveIjazahBelakang = ""
	b.DriveFileIDIjazahBelakang = ""
}

func clearKK(b *models.BerkasSiswa) {
	b.HasKK = false
	b.NamaFileKK = ""
	b.LinkDriveKK = ""
	b.DriveFileIDKK = ""
}

func pickFileFromBerkasForDelete(b *models.BerkasSiswa, fileType string) (fileID string, fileName string, ok bool) {
	switch strings.ToUpper(strings.TrimSpace(fileType)) {
	case "IJAZAH_DEPAN":
		return b.DriveFileIDIjazahDepan, b.NamaFileIjazahDepan, b.HasIjazahDepan
	case "IJAZAH_BELAKANG":
		return b.DriveFileIDIjazahBelakang, b.NamaFileIjazahBelakang, b.HasIjazahBelakang
	case "KK":
		return b.DriveFileIDKK, b.NamaFileKK, b.HasKK
	default:
		return "", "", false
	}
}

// archiveOneFile memindahkan file ke folder Trash dan mengganti drive_file_id menjadi path baru.
func archiveOneFile(storageType string, berkas *models.BerkasSiswa, fileType string) (string, error) {
	fileID, fileName, ok := pickFileFromBerkasForDelete(berkas, fileType)
	fileID = strings.TrimSpace(fileID)
	fileName = strings.TrimSpace(fileName)
	if !ok || fileID == "" {
		return "", nil
	}

	// ✅ pakai env yang kamu pakai
	trashFolder := config.GetEnv("DROPBOX_TRASH_FOLDER_BERKAS", "/Trash Berkas Siswa")

	// pastikan folder trash ada (dropbox)
	if strings.ToUpper(storageType) == "DROPBOX" {
		_ = helper.PastikanFolderDropbox(trashFolder)
	}

	baseKey := strings.TrimSpace(berkas.NISN)
	if baseKey == "" {
		baseKey = strings.TrimSpace(berkas.Induk)
	}
	if baseKey == "" {
		baseKey = fmt.Sprintf("id_%d", berkas.ID)
	}
	baseKey = sanitizeFileName(baseKey)

	origName := fileName
	if origName == "" {
		origName = fmt.Sprintf("%s_%s.pdf", strings.ToLower(fileType), baseKey)
	}
	archiveName := fmt.Sprintf("ARCHIVE_%d_%s_%s", time.Now().Unix(), baseKey, sanitizeFileName(origName))
	destPath := path.Join(trashFolder, archiveName)

	if err := helper.MoveFile(storageType, fileID, destPath); err != nil {
		return "", err
	}

	switch strings.ToUpper(fileType) {
	case "IJAZAH_DEPAN":
		berkas.NamaFileIjazahDepan = archiveName
		berkas.DriveFileIDIjazahDepan = destPath
	case "IJAZAH_BELAKANG":
		berkas.NamaFileIjazahBelakang = archiveName
		berkas.DriveFileIDIjazahBelakang = destPath
	case "KK":
		berkas.NamaFileKK = archiveName
		berkas.DriveFileIDKK = destPath
	}

	return destPath, nil
}

func toTrashRecord(b *models.BerkasSiswa, deletedBy *uint) models.BerkasSiswaTrash {
	now := time.Now()
	return models.BerkasSiswaTrash{
		OriginalID: b.ID,

		NamaSiswa: b.NamaSiswa,
		Induk:     b.Induk,
		NISN:      b.NISN,

		Kelas:       b.Kelas,
		TahunAjaran: b.TahunAjaran,
		Keterangan:  b.Keterangan,

		HasIjazahDepan:         b.HasIjazahDepan,
		NamaFileIjazahDepan:    b.NamaFileIjazahDepan,
		LinkDriveIjazahDepan:   b.LinkDriveIjazahDepan,
		DriveFileIDIjazahDepan: b.DriveFileIDIjazahDepan,

		HasIjazahBelakang:         b.HasIjazahBelakang,
		NamaFileIjazahBelakang:    b.NamaFileIjazahBelakang,
		LinkDriveIjazahBelakang:   b.LinkDriveIjazahBelakang,
		DriveFileIDIjazahBelakang: b.DriveFileIDIjazahBelakang,

		HasKK:         b.HasKK,
		NamaFileKK:    b.NamaFileKK,
		LinkDriveKK:   b.LinkDriveKK,
		DriveFileIDKK: b.DriveFileIDKK,

		HasIjazah:      b.HasIjazah,
		IjazahFileName: b.IjazahFileName,
		LinkDrive:      b.LinkDrive,
		DriveFileID:    b.DriveFileID,

		StorageType: b.StorageType,
		UploadedBy:  b.UploadedBy,

		DeletedAt: now,
		DeletedBy: deletedBy,
	}
}

func softDeleteOne(tx *gorm.DB, berkas *models.BerkasSiswa, deletedBy *uint) error {
	storageType := strings.ToUpper(strings.TrimSpace(berkas.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	// arsipkan ijazah depan/belakang (handle gabungan)
	if isCombinedIjazah(berkas) {
		// move salah satu aja, lalu samakan ke kedua field
		moveType := "IJAZAH_DEPAN"
		if berkas.NamaFileIjazahDepan == "" && berkas.NamaFileIjazahBelakang != "" {
			moveType = "IJAZAH_BELAKANG"
		}
		dest, err := archiveOneFile(storageType, berkas, moveType)
		if err != nil {
			return fmt.Errorf("gagal mengarsipkan ijazah gabungan: %w", err)
		}
		if dest != "" {
			name := ""
			if moveType == "IJAZAH_DEPAN" {
				name = berkas.NamaFileIjazahDepan
			} else {
				name = berkas.NamaFileIjazahBelakang
			}

			berkas.HasIjazahDepan = false
			berkas.HasIjazahBelakang = false

			berkas.HasIjazahDepan = true
			berkas.HasIjazahBelakang = true
			berkas.DriveFileIDIjazahDepan = dest
			berkas.DriveFileIDIjazahBelakang = dest
			berkas.NamaFileIjazahDepan = name
			berkas.NamaFileIjazahBelakang = name
		}
	} else {
		if _, err := archiveOneFile(storageType, berkas, "IJAZAH_DEPAN"); err != nil {
			return fmt.Errorf("gagal mengarsipkan ijazah depan: %w", err)
		}
		if _, err := archiveOneFile(storageType, berkas, "IJAZAH_BELAKANG"); err != nil {
			return fmt.Errorf("gagal mengarsipkan transkrip: %w", err)
		}
	}

	if _, err := archiveOneFile(storageType, berkas, "KK"); err != nil {
		return fmt.Errorf("gagal mengarsipkan KK: %w", err)
	}

	// insert trash
	trash := toTrashRecord(berkas, deletedBy)
	if err := tx.Create(&trash).Error; err != nil {
		return fmt.Errorf("gagal insert trash: %w", err)
	}

	// hapus permanen dari tabel aktif supaya uniq NISN/Induk bebas dipakai lagi
	if err := tx.Unscoped().Delete(&models.BerkasSiswa{}, berkas.ID).Error; err != nil {
		return fmt.Errorf("gagal hapus dari tabel aktif: %w", err)
	}

	return nil
}

// 🗑️ SoftDeleteBerkasSiswa: pindahkan file -> trash table -> delete permanen dari tabel aktif
func SoftDeleteBerkasSiswa(c *gin.Context) {
	id := c.Param("id")
	var berkas models.BerkasSiswa
	if err := config.DB.First(&berkas, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
		return
	}

	deletedBy := getUserIDFromContext(c)

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		return softDeleteOne(tx, &berkas, deletedBy)
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memindahkan ke trash: " + err.Error()})
		return
	}

	helper.LogAudit(c, "DELETE", "BERKAS_SISWA", id, fmt.Sprintf("Soft delete berkas siswa ID %s (%s)", id, berkas.NamaSiswa), berkas.NamaSiswa)

	c.JSON(http.StatusOK, gin.H{"message": "Data dipindahkan ke Trash."})
}

// 🗑️ SoftDeleteBerkasSiswaByClass: soft delete semua siswa dalam kelas (aktif -> trash)
func SoftDeleteBerkasSiswaByClass(c *gin.Context) {
	var req DeleteBerkasSiswaByClassRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	kelas := strings.TrimSpace(req.Kelas)
	if kelas == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "kelas wajib diisi"})
		return
	}

	tahun := strings.TrimSpace(req.TahunAjaran)

	q := config.DB.Model(&models.BerkasSiswa{}).Where("kelas = ?", kelas)
	if tahun != "" {
		q = q.Where("tahun_ajaran = ?", tahun)
	}

	var data []models.BerkasSiswa
	if err := q.Find(&data).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data: " + err.Error()})
		return
	}
	if len(data) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan untuk kelas tersebut"})
		return
	}

	deletedBy := getUserIDFromContext(c)

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		for i := range data {
			if err := softDeleteOne(tx, &data[i], deletedBy); err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memindahkan ke trash: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": fmt.Sprintf("Berhasil memindahkan %d data ke Trash.", len(data))})
}

// 💥 DeletePermanentBerkasSiswaByClass: hapus permanen data AKTIF (tanpa trash)
func DeletePermanentBerkasSiswaByClass(c *gin.Context) {
	var req DeleteBerkasSiswaByClassRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	kelas := strings.TrimSpace(req.Kelas)
	tahun := strings.TrimSpace(req.TahunAjaran)
	if kelas == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "kelas wajib diisi"})
		return
	}

	q := config.DB.Model(&models.BerkasSiswa{}).Where("kelas = ?", kelas)
	if tahun != "" {
		q = q.Where("tahun_ajaran = ?", tahun)
	}

	var data []models.BerkasSiswa
	if err := q.Find(&data).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data: " + err.Error()})
		return
	}
	if len(data) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan untuk kelas tersebut"})
		return
	}

	for _, b := range data {
		storageType := strings.ToUpper(strings.TrimSpace(b.StorageType))
		if storageType == "" {
			storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
		}

		seen := map[string]struct{}{}
		del := func(fid string) {
			fid = strings.TrimSpace(fid)
			if fid == "" {
				return
			}
			if _, ok := seen[fid]; ok {
				return
			}
			seen[fid] = struct{}{}
			_ = helper.DeleteFile(storageType, fid)
		}

		del(b.DriveFileIDIjazahDepan)
		del(b.DriveFileIDIjazahBelakang)
		del(b.DriveFileIDKK)
	}

	if err := config.DB.Unscoped().Where("id IN ?", func() []uint {
		ids := make([]uint, 0, len(data))
		for _, b := range data {
			ids = append(ids, b.ID)
		}
		return ids
	}()).Delete(&models.BerkasSiswa{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal hapus permanen: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": fmt.Sprintf("Berhasil hapus permanen %d data.", len(data))})
}

func deleteFilesFromTrashRecord(storageType string, t *models.BerkasSiswaTrash) {
	seen := map[string]struct{}{}
	del := func(fid string) {
		fid = strings.TrimSpace(fid)
		if fid == "" {
			return
		}
		if _, ok := seen[fid]; ok {
			return
		}
		seen[fid] = struct{}{}
		_ = helper.DeleteFile(storageType, fid)
	}
	del(t.DriveFileIDIjazahDepan)
	del(t.DriveFileIDIjazahBelakang)
	del(t.DriveFileIDKK)
}

// 💥 PermanentDeleteBerkasSiswa: hapus permanen DARI TRASH + hapus file fisik
func PermanentDeleteBerkasSiswa(c *gin.Context) {
	id := c.Param("id")

	var trash models.BerkasSiswaTrash
	if err := config.DB.First(&trash, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data trash tidak ditemukan"})
		return
	}

	storageType := strings.ToUpper(strings.TrimSpace(trash.StorageType))
	if storageType == "" {
		storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
	}

	deleteFilesFromTrashRecord(storageType, &trash)

	if err := config.DB.Delete(&models.BerkasSiswaTrash{}, trash.ID).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus trash: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Trash dihapus permanen."})
}

// 💥 PermanentDeleteBerkasSiswaBatch: hapus permanen beberapa item trash sekaligus
// endpoint yang dipakai toolbar trash: DELETE /berkas_siswa/delete/permanent/batch
func PermanentDeleteBerkasSiswaBatch(c *gin.Context) {
	var req BatchIDsRequest
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ids wajib diisi"})
		return
	}

	var items []models.BerkasSiswaTrash
	if err := config.DB.Where("id IN ?", req.IDs).Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal ambil data trash: " + err.Error()})
		return
	}
	if len(items) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data trash tidak ditemukan"})
		return
	}

	for i := range items {
		storageType := strings.ToUpper(strings.TrimSpace(items[i].StorageType))
		if storageType == "" {
			storageType = config.GetEnv("DEFAULT_STORAGE_TYPE", "DROPBOX")
		}
		deleteFilesFromTrashRecord(storageType, &items[i])
	}

	if err := config.DB.Where("id IN ?", req.IDs).Delete(&models.BerkasSiswaTrash{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal hapus trash: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": fmt.Sprintf("Berhasil hapus permanen %d item trash.", len(items))})
}
