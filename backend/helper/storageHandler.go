// helper/storageHandler.go
package helper

import (
	"errors"
	"io"
	"os"
	"path"
	"strings"
)

type UploadResult struct {
	Link       string
	FileID     string
	FileName   string
	StorageRef string
}

func UploadFile(storageType string, file io.Reader, filename string, targetFolder string) (UploadResult, error) {
	if storageType != "DROPBOX" {
		return UploadResult{}, errors.New("storage type ditolak (hanya mendukung DROPBOX): " + storageType)
	}
	link, id, err := UploadToDropbox(file, filename, targetFolder)
	return UploadResult{Link: link, FileID: id, FileName: "/" + filename, StorageRef: id}, err
}

func DeleteFile(storageType, fileID string) error {
	if storageType != "DROPBOX" {
		return errors.New("storage type ditolak (hanya mendukung DROPBOX): " + storageType)
	}
	return DeleteFileFromDropbox(fileID)
}

func DownloadFile(storageType, fileID string) (io.ReadCloser, string, error) {
	if storageType != "DROPBOX" {
		return nil, "", errors.New("storage type ditolak (hanya mendukung DROPBOX): " + storageType)
	}
	return DownloadFileFromDropbox(fileID)
}

func MoveFileWithResult(storageType, fileID, targetPath string) (string, error) {
	if storageType != "DROPBOX" {
		return "", errors.New("storage type ditolak (hanya mendukung DROPBOX): " + storageType)
	}
	return MoveFileInDropboxWithResult(fileID, targetPath)
}

func MoveFile(storageType, fileID, targetPath string) error {
	if storageType != "DROPBOX" {
		return errors.New("storage type ditolak (hanya mendukung DROPBOX): " + storageType)
	}
	return MoveFileInDropbox(fileID, targetPath)
}

func RenameFile(storageType, fileID, newName string) error {
	if storageType != "DROPBOX" {
		return errors.New("storage type ditolak (hanya mendukung DROPBOX): " + storageType)
	}
	return RenameFileInDropbox(fileID, newName)
}

func PindahkanKeFolderSKL(storageType string, uploadResult UploadResult, namaFile string) error {
	if storageType != "DROPBOX" {
		return errors.New("storage type ditolak (hanya mendukung DROPBOX): " + storageType)
	}

	targetFolder := os.Getenv("DROPBOX_SKL_FOLDER")
	if targetFolder == "" {
		targetFolder = "/Arsip SKL"
	}

	targetFolder = strings.TrimSpace(targetFolder)
	targetFolder = strings.ReplaceAll(targetFolder, "//", "/")
	if !strings.HasPrefix(targetFolder, "/") {
		targetFolder = "/" + targetFolder
	}

	if err := PastikanFolderDropbox(targetFolder); err != nil {
		return errors.New("gagal memastikan folder SKL di Dropbox: " + err.Error())
	}

	if strings.TrimSpace(namaFile) == "" {
		return errors.New("nama file kosong, tidak bisa memindahkan ke folder Dropbox")
	}

	destPath := path.Join(targetFolder, namaFile)
	destPath = strings.ReplaceAll(destPath, "//", "/")

	if err := MoveFile(storageType, uploadResult.FileID, destPath); err != nil {
		return errors.New("gagal memindahkan file ke folder SKL Dropbox: " + err.Error())
	}

	return nil
}
