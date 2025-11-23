// helper/idCloudHost.go
package helper

import (
	"arsip-digital/backend/config"
	"bytes"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
)

// UploadToIdCloudHost uploads a file to idCloudHost (dummy/mock implementation).
func UploadToIdCloudHost(file io.Reader, filename string) (string, string, error) {
	var buf bytes.Buffer
	_, err := io.Copy(&buf, file)
	if err != nil {
		return "", "", fmt.Errorf("gagal membaca file untuk upload ke idCloudHost: %w", err)
	}

	var folderPath string
	if strings.Contains(strings.ToLower(filename), "skl") {
		folderPath = os.Getenv("IDCLOUDHOST_SKL_FOLDER")
		if folderPath == "" {
			folderPath = "/Arsip SKL"
		}
	} else {
		folderPath = os.Getenv("IDCLOUDHOST_MAIN_FOLDER")
		if folderPath == "" {
			folderPath = "/Arsip Ijazah"
		}
	}

	localPath := filepath.Join("/tmp/upload_idcloudhost", strings.TrimPrefix(folderPath, "/"), filename)

	if err := os.MkdirAll(filepath.Dir(localPath), os.ModePerm); err != nil {
		return "", "", fmt.Errorf("gagal membuat direktori lokal sementara: %w", err)
	}

	if err := os.WriteFile(localPath, buf.Bytes(), 0644); err != nil {
		return "", "", fmt.Errorf("gagal menulis file ke direktori lokal idCloudHost: %w", err)
	}

	log.Printf("[IDCLOUDHOST] Simulasi upload sukses ke: %s", localPath)

	fileID := filename
	link := fmt.Sprintf("https://yourdomain.com/storage/%s", filename)
	return link, fileID, nil
}

func GetDownloadURLFromIdCloudHost(fileID string) (string, error) {
	bucketName := os.Getenv("IDCLOUDHOST_BUCKET_NAME")
	region := os.Getenv("IDCLOUDHOST_REGION")

	if bucketName == "" || region == "" {
		return "", fmt.Errorf("variabel lingkungan IDCLOUDHOST_BUCKET_NAME atau IDCLOUDHOST_REGION tidak terdefinisi")
	}

	// Format URL umum untuk IDCloudHost Object Storage
	// Contoh: https://<bucket_name>.<region>.idcloudhost.com/<file_id>
	downloadURL := fmt.Sprintf("https://%s.%s.idcloudhost.com/%s", bucketName, region, url.PathEscape(fileID))

	// Opsional: Cek apakah URL valid
	resp, err := http.Head(downloadURL)
	if err != nil {
		return "", fmt.Errorf("gagal memvalidasi URL download: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("file tidak ditemukan di URL: %s (Status: %d)", downloadURL, resp.StatusCode)
	}

	return downloadURL, nil
}

// Download file dari IDCloudHost (streaming)
func DownloadFileFromIdCloudHost(fileID string) (io.ReadCloser, string, error) {
	apiKey := config.GetEnv("IDCLOUDHOST_API_KEY", "")
	if apiKey == "" {
		return nil, "", errors.New("IDCloudHost API key tidak ditemukan")
	}

	url := fmt.Sprintf("https://storage.idcloudhost.com/%s", fileID)
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, "", err
	}
	req.Header.Set("Authorization", "Bearer "+apiKey)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, "", err
	}

	if resp.StatusCode != http.StatusOK {
		defer resp.Body.Close()
		return nil, "", fmt.Errorf("IDCloudHost download error: %s", resp.Status)
	}

	fileName := fileID

	return resp.Body, fileName, nil
}

func DeleteFileFromIdCloudHost(fileID string) error {
	// TODO: Implementasikan logika hapus di penyimpanan IDCLOUDHOST
	log.Printf("Simulasi menghapus file dari IDCLOUDHOST: %s", fileID)
	return nil
}

// MoveFileInIdCloudHost memindahkan file antar folder di simulasi lokal IDCloudHost
func MoveFileInIdCloudHost(fileID, newPath string) error {
	oldPath := "/tmp/upload_idcloudhost/" + fileID
	newFullPath := "/tmp/upload_idcloudhost/" + newPath

	// Pastikan folder tujuan ada
	if err := os.MkdirAll(filepath.Dir(newFullPath), os.ModePerm); err != nil {
		return fmt.Errorf("gagal membuat folder tujuan: %w", err)
	}

	if err := os.Rename(oldPath, newFullPath); err != nil {
		return fmt.Errorf("gagal memindahkan file: %w", err)
	}

	return nil
}

// RenameFileInIdCloudHost mengganti nama file di simulasi lokal IDCloudHost
func RenameFileInIdCloudHost(fileID, newName string) error {
	newPath := newName
	return MoveFileInIdCloudHost(fileID, newPath)
}
