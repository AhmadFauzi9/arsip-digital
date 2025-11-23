// helper/folders.go
package helper

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"

	"github.com/dropbox/dropbox-sdk-go-unofficial/v6/dropbox/files"
	"google.golang.org/api/drive/v3"
	"google.golang.org/api/option"
)

// PastikanFolderGoogleDrive search folder by name in root; if not found, create and return folder ID.
// This function uses GetDriveService() if available; otherwise create a service from GOOGLE_CREDENTIALS_JSON env.
func PastikanFolderGoogleDrive(folderName string) (string, error) {
	if strings.TrimSpace(folderName) == "" {
		return "", fmt.Errorf("folderName kosong")
	}

	// Use helper's GetDriveService if present
	srv, err := GetDriveService()
	if err != nil {
		// fallback: try to create service using GOOGLE_CREDENTIALS_JSON and DRIVE_IMPERSONATION_EMAIL
		credJSON := os.Getenv("GOOGLE_CREDENTIALS_JSON")
		if credJSON == "" {
			return "", fmt.Errorf("GetDriveService error: %v", err)
		}
		ctx := context.Background()
		srv, err = drive.NewService(ctx, option.WithCredentialsJSON([]byte(credJSON)))
		if err != nil {
			return "", fmt.Errorf("gagal inisialisasi Google Drive service (fallback): %w", err)
		}
	}

	// 1) cari folder dengan nama folderName di root
	q := fmt.Sprintf("name = '%s' and mimeType = 'application/vnd.google-apps.folder' and trashed = false and 'root' in parents", escapeQueryString(folderName))
	filesList, err := srv.Files.List().Q(q).Fields("files(id,name)").Do()
	if err != nil {
		// kalau gagal list, laporkan
		return "", fmt.Errorf("gagal list folder di Google Drive: %w", err)
	}
	if filesList != nil && len(filesList.Files) > 0 {
		// return first match
		return filesList.Files[0].Id, nil
	}

	// 2) tidak ditemukan -> buat folder baru di root
	f := &drive.File{
		Name:     folderName,
		MimeType: "application/vnd.google-apps.folder",
		Parents:  []string{"root"},
	}
	created, err := srv.Files.Create(f).Fields("id").Do()
	if err != nil {
		return "", fmt.Errorf("gagal membuat folder di Google Drive: %w", err)
	}
	log.Printf("[helper] membuat folder Google Drive: %s -> %s\n", folderName, created.Id)
	return created.Id, nil
}

// escapeQueryString mengganti single quote agar query Drive aman
func escapeQueryString(s string) string {
	return strings.ReplaceAll(s, "'", "\\'")
}

// PastikanFolderIdCloudHost memastikan direktori lokal simulasi idCloudHost ada.
// Sesuaikan dengan implementasi idCloudHost: di idCloudHost.go kamu menulis ke '/tmp/upload_idcloudhost'
func PastikanFolderIdCloudHost(folderPath string) error {
	if strings.TrimSpace(folderPath) == "" {
		return fmt.Errorf("folderPath kosong")
	}
	// simpan root base yang sesuai implementasimu
	base := "/tmp/upload_idcloudhost"
	full := filepath.Join(base, strings.TrimPrefix(folderPath, "/"))
	if err := os.MkdirAll(full, os.ModePerm); err != nil {
		return fmt.Errorf("gagal membuat folder lokal idCloudHost: %w", err)
	}
	return nil
}

func PastikanFolderDropbox(folderPath string) error {
	cfg, err := GetDropboxConfig()
	if err != nil {
		return err
	}
	client := files.New(cfg)

	if !strings.HasPrefix(folderPath, "/") {
		folderPath = "/" + folderPath
	}
	_, err = client.CreateFolderV2(files.NewCreateFolderArg(folderPath))
	if err != nil && !strings.Contains(err.Error(), "conflict/") {
		return err
	}
	return nil
}
