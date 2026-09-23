// FILE: backend/services/berkas_siswa_rollover.go
package services

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/models"
	"errors"
	"fmt"
	"log"
	"path"
	"strings"
	"time"

	"gorm.io/gorm"
)

// Arsip Berkas Siswa/Kelas 9A TA 2025-2026
func buildArchiveFolderName(kelas, tahunAjaran string) string {
	k := normalizeKelasForFolder(kelas)
	ta := strings.TrimSpace(tahunAjaran)
	return fmt.Sprintf("Kelas %s TA %s", k, ta)
}

func normalizeKelasForFolder(kelas string) string {
	s := strings.ToUpper(strings.TrimSpace(kelas))
	s = strings.ReplaceAll(s, "-", "")
	s = strings.ReplaceAll(s, " ", "")
	if s == "" {
		return "UNKNOWN"
	}
	return s
}

// sanitizeFilename memastikan nama file aman untuk dipakai di path (tidak absolute, tidak traversal),
// lalu memanggil helper.SanitizeFileName() (punyamu) untuk konsistensi sanitasi.
func sanitizeFilename(name string, fallback string) string {
	n := strings.TrimSpace(name)
	n = strings.TrimPrefix(n, "/")
	n = path.Base(n)
	if n == "." || n == ".." {
		n = ""
	}
	if strings.TrimSpace(n) == "" {
		n = strings.TrimSpace(fallback)
	}
	if strings.TrimSpace(n) == "" {
		n = "file.pdf"
	}
	return helper.SanitizeFileName(n)
}

func parseKelasLevel(kelas string) int {
	kelasUpper := strings.ToUpper(strings.TrimSpace(kelas))

	if strings.HasPrefix(kelasUpper, "XII") {
		return 12
	}
	if strings.HasPrefix(kelasUpper, "XI") {
		return 11
	}
	if strings.HasPrefix(kelasUpper, "X") {
		return 10
	}

	if len(kelasUpper) > 0 && kelasUpper[0] >= '0' && kelasUpper[0] <= '9' {
		return int(kelasUpper[0] - '0')
	}
	return 0
}

func nextKelas(kelas string) (string, error) {
	level := parseKelasLevel(kelas)
	if level == 0 {
		return "", fmt.Errorf("kelas tidak valid: %s", kelas)
	}

	rest := ""
	trim := strings.TrimSpace(kelas)
	if len(trim) > 1 {
		rest = trim[1:]
	}

	return fmt.Sprintf("%d%s", level+1, rest), nil
}

func ArchiveKelas9AndDeleteFromActive(tahunAjaran string, archivedBy *uint) error {
	return archiveKelas9AndDeleteFromActive(tahunAjaran, "", archivedBy)
}

func ArchiveKelas9ByKelasAndDeleteFromActive(tahunAjaran string, kelas string, archivedBy *uint) error {
	return archiveKelas9AndDeleteFromActive(tahunAjaran, kelas, archivedBy)
}

func archiveKelas9AndDeleteFromActive(tahunAjaran string, kelasFilter string, archivedBy *uint) error {
	db := config.DB

	// =========================================================================
	// FASE 1: Kumpulkan Data & Validasi Identitas (Di Luar Transaksi DB)
	// =========================================================================
	var kelas9 []models.BerkasSiswa

	tahunAjaran = strings.TrimSpace(tahunAjaran)
	kelasFilter = strings.TrimSpace(kelasFilter)

	if tahunAjaran == "" {
		return errors.New("tahun ajaran wajib diisi")
	}

	normalizedKelas := ""
	if kelasFilter != "" {
		normalizedKelas = normalizeKelasForFolder(kelasFilter)

		if normalizedKelas == "9" {
			normalizedKelas = ""
		} else {
			if !strings.HasPrefix(normalizedKelas, "9") {
				return fmt.Errorf("hanya boleh mengarsipkan kelas 9. kelas diterima: %s", kelasFilter)
			}
		}
	}

	if normalizedKelas != "" {
		if err := db.
			Where("tahun_ajaran = ?", tahunAjaran).
			Where("kelas LIKE ?", "9%").
			Where("UPPER(REPLACE(REPLACE(kelas,'-',''),' ','')) = ?", normalizedKelas).
			Find(&kelas9).Error; err != nil {
			return err
		}
	} else {
		if err := db.
			Where("tahun_ajaran = ? AND kelas LIKE ?", tahunAjaran, "9%").
			Find(&kelas9).Error; err != nil {
			return err
		}
	}

	if len(kelas9) == 0 {
		if normalizedKelas != "" {
			return fmt.Errorf("tidak ada data kelas %s untuk tahun ajaran %s", normalizedKelas, tahunAjaran)
		}
		return errors.New("tidak ada data kelas 9 untuk tahun ajaran tersebut")
	}

	var invalidNames []string
	for _, r := range kelas9 {
		if strings.TrimSpace(r.Induk) == "" || strings.TrimSpace(r.NISN) == "" {
			n := strings.TrimSpace(r.NamaSiswa)
			if n == "" {
				n = fmt.Sprintf("id=%d", r.ID)
			}
			invalidNames = append(invalidNames, n)
		}
	}
	if len(invalidNames) > 0 {
		show := invalidNames
		if len(show) > 10 {
			show = show[:10]
		}
		return fmt.Errorf("gagal arsip: masih ada %d siswa INDUK/NISN kosong (contoh: %s)",
			len(invalidNames), strings.Join(show, ", "))
	}

	archiveRoot := config.GetEnv("DROPBOX_MAIN_FOLDER_ARSIP_BERKAS", "/Arsip Berkas Siswa")

	type fileMoveTask struct {
		StorageKey string
		SourceID   string
		Target     string
	}
	var moveTasks []fileMoveTask
	destFolders := make(map[string]bool)

	now := time.Now()
	arsipRecords := make([]models.BerkasSiswaArsip, 0, len(kelas9))
	ids := make([]uint, 0, len(kelas9))

	for _, r := range kelas9 {
		ids = append(ids, r.ID)

		rec := models.BerkasSiswaArsip{
			NamaSiswa:   r.NamaSiswa,
			Induk:       r.Induk,
			NISN:        r.NISN,
			Kelas:       strings.TrimSpace(r.Kelas),
			TahunAjaran: r.TahunAjaran,
			Keterangan:  r.Keterangan,

			HasIjazahDepan:         r.HasIjazahDepan,
			NamaFileIjazahDepan:    r.NamaFileIjazahDepan,
			LinkDriveIjazahDepan:   r.LinkDriveIjazahDepan,
			DriveFileIDIjazahDepan: r.DriveFileIDIjazahDepan,

			HasIjazahBelakang:         r.HasIjazahBelakang,
			NamaFileIjazahBelakang:    r.NamaFileIjazahBelakang,
			LinkDriveIjazahBelakang:   r.LinkDriveIjazahBelakang,
			DriveFileIDIjazahBelakang: r.DriveFileIDIjazahBelakang,

			HasKK:         r.HasKK,
			NamaFileKK:    r.NamaFileKK,
			LinkDriveKK:   r.LinkDriveKK,
			DriveFileIDKK: r.DriveFileIDKK,

			StorageType: r.StorageType,
			UploadedBy:  r.UploadedBy,

			OriginalID: r.ID,
			ArchivedAt: now,
			ArchivedBy: archivedBy,
		}

		storageKey := strings.ToUpper(strings.TrimSpace(r.StorageType))
		if storageKey == "DROPBOX" {
			destFolder := path.Join(archiveRoot, buildArchiveFolderName(r.Kelas, r.TahunAjaran))
			destFolders[destFolder] = true

			base := strings.TrimSpace(r.NISN)
			if base == "" {
				base = fmt.Sprintf("id_%d", r.ID)
			}

			planMove := func(fileID, fileName, fallback string) string {
				id := strings.TrimSpace(fileID)
				if id == "" {
					return ""
				}
				name := sanitizeFilename(fileName, fallback)
				target := path.Join(destFolder, name)
				moveTasks = append(moveTasks, fileMoveTask{
					StorageKey: storageKey,
					SourceID:   id,
					Target:     target,
				})
				return target
			}

			if target := planMove(r.DriveFileIDIjazahDepan, r.NamaFileIjazahDepan, fmt.Sprintf("Ijazah_Depan_%s.pdf", base)); target != "" {
				rec.DriveFileIDIjazahDepan = target
			}
			if target := planMove(r.DriveFileIDIjazahBelakang, r.NamaFileIjazahBelakang, fmt.Sprintf("Transkrip_%s.pdf", base)); target != "" {
				rec.DriveFileIDIjazahBelakang = target
			}
			if target := planMove(r.DriveFileIDKK, r.NamaFileKK, fmt.Sprintf("KK_%s.pdf", base)); target != "" {
				rec.DriveFileIDKK = target
			}
		}

		arsipRecords = append(arsipRecords, rec)
	}

	// =========================================================================
	// FASE 2: DB Transaction Murni (Atomik & Terisolasi Tanpa Cloud I/O)
	// =========================================================================
	err := db.Transaction(func(tx *gorm.DB) error {
		// 1) Bulk insert ke table arsip
		if err := tx.CreateInBatches(&arsipRecords, 200).Error; err != nil {
			return err
		}

		// 2) Delete dari tabel aktif
		if err := tx.Where("id IN ?", ids).Delete(&models.BerkasSiswa{}).Error; err != nil {
			return err
		}

		return nil
	})
	if err != nil {
		return err
	}

	// =========================================================================
	// FASE 3: Cloud Cleanup / File Moving di Luar Transaksi Database
	// =========================================================================
	// TD-007 FIXED: Cloud operation outside transaction
	for folder := range destFolders {
		if err := helper.PastikanFolderDropbox(folder); err != nil {
			log.Printf("[TD-007] Warning: gagal memastikan folder dropbox '%s': %v\n", folder, err)
		}
	}

	moved := make(map[string]bool)
	for _, task := range moveTasks {
		if moved[task.SourceID] {
			continue
		}
		if err := helper.MoveFile(task.StorageKey, task.SourceID, task.Target); err != nil {
			log.Printf("[TD-007] Warning: gagal memindahkan file cloud (%s) ke '%s': %v\n", task.SourceID, task.Target, err)
			continue
		}
		moved[task.SourceID] = true
	}

	return nil
}

// RolloverTahunAjaran: naikkan kelas 8→9 dan 7→8 (hanya jika kelas 9 tahun "from" sudah kosong).
func RolloverTahunAjaran(from, to string, userID *uint) error {
	db := config.DB
	return db.Transaction(func(tx *gorm.DB) error {
		var count9 int64
		if err := tx.Model(&models.BerkasSiswa{}).
			Where("tahun_ajaran = ? AND kelas LIKE ?", from, "9%").
			Count(&count9).Error; err != nil {
			return err
		}
		if count9 > 0 {
			return fmt.Errorf("tidak bisa rollover: kelas 9 tahun ajaran %s belum diarsipkan", from)
		}

		// Update kelas 8 -> 9
		var kelas8 []models.BerkasSiswa
		if err := tx.Where("tahun_ajaran = ? AND kelas LIKE ?", from, "8%").
			Find(&kelas8).Error; err != nil {
			return err
		}
		for _, r := range kelas8 {
			nk, err := nextKelas(r.Kelas)
			if err != nil {
				return err
			}
			if err := tx.Model(&models.BerkasSiswa{}).
				Where("id = ?", r.ID).
				Updates(map[string]any{
					"kelas":        nk,
					"tahun_ajaran": to,
				}).Error; err != nil {
				return err
			}
		}

		// Update kelas 7 -> 8
		var kelas7 []models.BerkasSiswa
		if err := tx.Where("tahun_ajaran = ? AND kelas LIKE ?", from, "7%").
			Find(&kelas7).Error; err != nil {
			return err
		}
		for _, r := range kelas7 {
			nk, err := nextKelas(r.Kelas)
			if err != nil {
				return err
			}
			if err := tx.Model(&models.BerkasSiswa{}).
				Where("id = ?", r.ID).
				Updates(map[string]any{
					"kelas":        nk,
					"tahun_ajaran": to,
				}).Error; err != nil {
				return err
			}
		}

		_ = userID
		return nil
	})
}
