// helper/syncHandler.go
package helper

import (
	"fmt"
	"io"
	"log"
	"strings"
)

// SafeUploadWithRollback mengurus alur transaksional:
//  1. Memastikan folder tujuan di Dropbox ada.
//  2. Mengunggah file ke Dropbox.
//  3. Menjalankan fungsi simpan ke database (dbSaveFunc).
//  4. ROLLBACK OTOMATIS: Jika database gagal menyimpan, file fisik yang terlanjur
//     diunggah ke Dropbox akan dihapus seketika untuk mencegah Orphan File.
func SafeUploadWithRollback(
	storageType string,
	file io.Reader,
	filename string,
	targetFolder string,
	dbSaveFunc func(uploadRes UploadResult) error,
) (UploadResult, error) {
	// Normalisasi storage type
	storageType = strings.ToUpper(strings.TrimSpace(storageType))
	if storageType == "" {
		storageType = "DROPBOX"
	}

	// 1. Pastikan folder tujuan eksis di Dropbox (jika targetFolder diset)
	if storageType == "DROPBOX" && strings.TrimSpace(targetFolder) != "" {
		normalizedFolder := strings.TrimSpace(targetFolder)
		if !strings.HasPrefix(normalizedFolder, "/") {
			normalizedFolder = "/" + normalizedFolder
		}
		if err := PastikanFolderDropbox(normalizedFolder); err != nil {
			return UploadResult{}, fmt.Errorf("gagal memastikan folder di Dropbox: %w", err)
		}
	}

	// 2. Eksekusi Upload File ke Storage
	uploadRes, err := UploadFile(storageType, file, filename, targetFolder)
	if err != nil {
		return UploadResult{}, fmt.Errorf("gagal mengunggah file ke cloud storage: %w", err)
	}

	// 3. Eksekusi penyimpanan data ke Database via callback function
	if err := dbSaveFunc(uploadRes); err != nil {
		// ⚠️ ROLLBACK: Hapus file dari Dropbox agar tidak menjadi Orphan File
		_ = DeleteFile(storageType, uploadRes.FileID)
		return UploadResult{}, fmt.Errorf("gagal menyimpan ke database (file telah di-rollback dari cloud): %w", err)
	}

	return uploadRes, nil
}

type MultiUploadTask struct {
	File     io.Reader
	FileName string
	Folder   string
	FileKey  string // Penanda (misal: 'depan', 'belakang', 'kk') agar gampang dipetakan nanti
}

// SafeUploadMultipleWithRollback mengunggah banyak file sekaligus dan melakukan rollback (hapus cloud) semua file yang sukses jika ada satu upload gagal atau database gagal.
func SafeUploadMultipleWithRollback(storageType string, tasks []MultiUploadTask, dbSaveFunc func(map[string]UploadResult) error) (map[string]UploadResult, error) {
	// Normalisasi storage type
	storageType = strings.ToUpper(strings.TrimSpace(storageType))
	if storageType == "" {
		storageType = "DROPBOX"
	}

	results := make(map[string]UploadResult)

	// 1. Upload semua file satu per satu
	for _, task := range tasks {
		if task.File == nil {
			continue
		}

		res, err := UploadFile(storageType, task.File, task.FileName, task.Folder)
		if err != nil {
			// ROLLBACK: Hapus file-file sebelumnya yang sudah terlanjur sukses diunggah
			for _, r := range results {
				_ = DeleteFile(storageType, r.FileID)
			}
			return nil, fmt.Errorf("gagal mengunggah %s: %w", task.FileName, err)
		}
		results[task.FileKey] = res
	}

	// 2. Jika semua upload berhasil, jalankan penyimpanan Database
	if err := dbSaveFunc(results); err != nil {
		// ROLLBACK: Hapus semua file di Dropbox karena database gagal
		for _, r := range results {
			_ = DeleteFile(storageType, r.FileID)
		}
		return results, err
	}

	return results, nil
}

// SafePermanentDeleteWithRollback memastikan file di cloud storage terhapus terlebih dahulu
// sebelum menghapus metadata di database.
// Jika penghapusan file di cloud gagal, eksekusi database dibatalkan untuk mencegah orphan file di cloud.
func SafePermanentDeleteWithRollback(storageType, fileID string, dbDeleteFunc func() error) error {
	storageType = strings.ToUpper(strings.TrimSpace(storageType))
	if storageType == "" {
		storageType = "DROPBOX"
	}

	// 1. Coba hapus file fisik dari cloud jika fileID ada
	if strings.TrimSpace(fileID) != "" {
		if err := DeleteFile(storageType, fileID); err != nil {
			return fmt.Errorf("gagal menghapus file dari cloud storage (%s), pembatalan penghapusan database: %w", storageType, err)
		}
	}

	// 2. Jika file cloud berhasil dihapus (atau memang tidak memiliki file), jalankan dbDeleteFunc
	if err := dbDeleteFunc(); err != nil {
		log.Printf("[WARN] File cloud ID '%s' telah terhapus, namun gagal menghapus record database: %v", fileID, err)
		return fmt.Errorf("gagal menghapus dari database: %w", err)
	}

	return nil
}

// SafeReplaceWithRollback mengelola siklus penggantian berkas fisik dan record database:
// 1. Jalankan dbSaveFunc(newFile) untuk memperbarui metadata DB ke file baru.
// 2. Jika dbSaveFunc gagal: Rollback dengan menghapus file baru di cloud agar tidak menjadi orphan.
// 3. Jika dbSaveFunc sukses: Hapus file lama di cloud (jika ada dan berbeda dengan file baru).
// Jika penghapusan file lama gagal, log peringatan tapi jangan gagalkan transaksi karena file baru sudah kanonikal.
func SafeReplaceWithRollback(oldFileID, storageType string, newFile UploadResult, dbSaveFunc func(newFile UploadResult) error) (UploadResult, error) {
	storageType = strings.ToUpper(strings.TrimSpace(storageType))
	if storageType == "" {
		storageType = "DROPBOX"
	}

	// 1. Simpan metadata file baru ke database via callback
	if err := dbSaveFunc(newFile); err != nil {
		// ROLLBACK: Hapus file baru yang sudah diupload agar tidak menjadi Orphan File
		if newFile.FileID != "" {
			_ = DeleteFile(storageType, newFile.FileID)
		}
		return UploadResult{}, fmt.Errorf("gagal memperbarui database (file baru di-rollback dari cloud): %w", err)
	}

	// 2. Database sukses diperbarui. Hapus file lama di cloud storage jika ada
	if strings.TrimSpace(oldFileID) != "" && oldFileID != newFile.FileID {
		if err := DeleteFile(storageType, oldFileID); err != nil {
			log.Printf("[WARN] Berhasil memperbarui database ke file baru, namun gagal menghapus file lama '%s' dari %s: %v", oldFileID, storageType, err)
		}
	}

	return newFile, nil
}

