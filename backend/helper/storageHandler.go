// helper/storageHandler.go
package helper

import (
	"errors"
	"io"
	"os"
	"path"
	"path/filepath"
	"strings"
)

type UploadResult struct {
	Link       string
	FileID     string
	FileName   string
	StorageRef string
}

// Upload file berdasarkan storageType
// Tambahkan targetFolder string ke parameter
func UploadFile(storageType string, file io.Reader, filename string, targetFolder string) (UploadResult, error) {
	switch storageType {
	case "DROPBOX":
		// Teruskan targetFolder ke fungsi Dropbox
		link, id, err := UploadToDropbox(file, filename, targetFolder)
		return UploadResult{Link: link, FileID: id, FileName: "/" + filename, StorageRef: id}, err
	case "GOOGLE_DRIVE":
		// Untuk Drive/storage lain, targetFolder mungkin tidak digunakan di level ini,
		// tapi di MoveFile/logika folder, jadi biarkan apa adanya (atau sesuaikan jika perlu).
		link, id, err := UploadToDrive(file, filename)
		return UploadResult{Link: link, FileID: id, FileName: filename, StorageRef: id}, err
	case "IDCLOUDHOST":
		link, id, err := UploadToIdCloudHost(file, filename)
		return UploadResult{Link: link, FileID: id, FileName: filename, StorageRef: id}, err
	default:
		return UploadResult{}, errors.New("storage type tidak dikenali: " + storageType)
	}
}

// Hapus file berdasarkan storageType
func DeleteFile(storageType, fileID string) error {
	switch storageType {
	case "DROPBOX":
		return DeleteFileFromDropbox(fileID)
	case "GOOGLE_DRIVE":
		return DeleteFileFromDrive(fileID)
	case "IDCLOUDHOST":
		return DeleteFileFromIdCloudHost(fileID)
	default:
		return errors.New("storage type tidak dikenali: " + storageType)
	}
}

// Unduh file berdasarkan storageType (streaming + nama file)
func DownloadFile(storageType, fileID string) (io.ReadCloser, string, error) {
	switch storageType {
	case "DROPBOX":
		// Pastikan fungsi ini return (io.ReadCloser, fileName, error)
		return DownloadFileFromDropbox(fileID)
	case "GOOGLE_DRIVE":
		return DownloadFileFromDrive(fileID)
	case "IDCLOUDHOST":
		return DownloadFileFromIdCloudHost(fileID)
	default:
		return nil, "", errors.New("storage type tidak dikenali: " + storageType)
	}
}

// ✅ NEW: Move yang mengembalikan “identifier” terbaru (khusus Dropbox: path_display baru)
func MoveFileWithResult(storageType, fileID, targetPath string) (string, error) {
	switch storageType {
	case "GOOGLE_DRIVE":
		if err := MoveFileInDrive(fileID, targetPath); err != nil {
			return "", err
		}
		// Drive ID tetap sama
		return fileID, nil

	case "DROPBOX":
		return MoveFileInDropboxWithResult(fileID, targetPath)

	case "IDCLOUDHOST":
		if err := MoveFileInIdCloudHost(fileID, targetPath); err != nil {
			return "", err
		}
		return targetPath, nil

	default:
		return "", errors.New("move file tidak dikenali untuk storage type: " + storageType)
	}
}

// Pindah file ke folder (semua storage jika mendukung)
func MoveFile(storageType, fileID, targetPath string) error {
	switch storageType {
	case "GOOGLE_DRIVE":
		return MoveFileInDrive(fileID, targetPath)
	case "DROPBOX":
		return MoveFileInDropbox(fileID, targetPath)
	case "IDCLOUDHOST":
		return MoveFileInIdCloudHost(fileID, targetPath)
	default:
		return errors.New("move file tidak dikenali untuk storage type: " + storageType)
	}
}

// Rename file (semua storage jika mendukung)
func RenameFile(storageType, fileID, newName string) error {
	switch storageType {
	case "GOOGLE_DRIVE":
		return RenameFileInDrive(fileID, newName)
	case "DROPBOX":
		return RenameFileInDropbox(fileID, newName)
	case "IDCLOUDHOST":
		return RenameFileInIdCloudHost(fileID, newName)
	default:
		return errors.New("rename file tidak dikenali: " + storageType)
	}
}

// Pastikan file yang diupload dipindahkan ke folder SKL sesuai storage type
func PindahkanKeFolderSKL(storageType string, uploadResult UploadResult, namaFile string) error {
	switch storageType {
	case "DROPBOX":
		targetFolder := os.Getenv("DROPBOX_SKL_FOLDER")
		if targetFolder == "" {
			targetFolder = "/Arsip SKL"
		}

		// Normalisasi folder path (hapus double slash)
		targetFolder = strings.TrimSpace(targetFolder)
		targetFolder = strings.ReplaceAll(targetFolder, "//", "/")
		if !strings.HasPrefix(targetFolder, "/") {
			targetFolder = "/" + targetFolder
		}

		if err := PastikanFolderDropbox(targetFolder); err != nil {
			return errors.New("gagal memastikan folder SKL di Dropbox: " + err.Error())
		}

		// Pastikan nama file valid
		if strings.TrimSpace(namaFile) == "" {
			return errors.New("nama file kosong, tidak bisa memindahkan ke folder Dropbox")
		}

		// Tentukan path tujuan yang benar
		destPath := path.Join(targetFolder, namaFile)
		destPath = strings.ReplaceAll(destPath, "//", "/")

		if err := MoveFile(storageType, uploadResult.FileID, destPath); err != nil {
			return errors.New("gagal memindahkan file ke folder SKL Dropbox: " + err.Error())
		}

	case "GOOGLE_DRIVE":
		sklFolderName := os.Getenv("DRIVE_SKL_FOLDER_NAME")
		if sklFolderName == "" {
			sklFolderName = "Arsip SKL"
		}

		folderID, err := PastikanFolderGoogleDrive(sklFolderName)
		if err != nil {
			return errors.New("gagal memastikan folder SKL di Google Drive: " + err.Error())
		}

		if err := MoveFile(storageType, uploadResult.FileID, folderID); err != nil {
			return errors.New("gagal memindahkan file ke folder SKL Google Drive: " + err.Error())
		}

		_ = RenameFile(storageType, uploadResult.FileID, namaFile)

	case "IDCLOUDHOST":
		targetFolder := os.Getenv("IDCLOUDHOST_SKL_FOLDER")
		if targetFolder == "" {
			targetFolder = "/Arsip SKL"
		}

		if err := PastikanFolderIdCloudHost(targetFolder); err != nil {
			return errors.New("gagal memastikan folder SKL di IDCloudHost: " + err.Error())
		}

		destPath := filepath.Join(strings.TrimPrefix(targetFolder, "/"), namaFile)
		if err := MoveFile(storageType, uploadResult.FileID, destPath); err != nil {
			return errors.New("gagal memindahkan file ke folder SKL IDCloudHost: " + err.Error())
		}

	default:
		return errors.New("storage type tidak dikenali: " + storageType)
	}
	return nil
}
