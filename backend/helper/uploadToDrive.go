// helper/uploadToDrive.go
package helper

import (
	"arsip-digital/backend/config"
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"

	"golang.org/x/oauth2/google" // Tetap diimpor untuk tipe jwt.Config
	"google.golang.org/api/drive/v3"
	"google.golang.org/api/option"
)

func ParseUint(s string) uint {
	u, _ := strconv.ParseUint(s, 10, 64)
	return uint(u)
}

// UploadToDrive mengunggah file ke Google Drive.
func UploadToDrive(file io.Reader, fileName string) (string, string, error) {
	ctx := context.Background()

	credJSON := os.Getenv("GOOGLE_CREDENTIALS_JSON")
	if credJSON == "" {
		return "", "", fmt.Errorf("GOOGLE_CREDENTIALS_JSON environment variable not found. Please ensure your service account key content is set.")
	}

	impersonationEmail := os.Getenv("DRIVE_IMPERSONATION_EMAIL")
	if impersonationEmail == "" {
		return "", "", fmt.Errorf("DRIVE_IMPERSONATION_EMAIL environment variable not set. This is required for Google Workspace domain-wide delegation.")
	}

	// Tentukan folder Drive berdasarkan jenis file
	var targetFolderID string
	if strings.Contains(strings.ToLower(fileName), "skl") {
		targetFolderID = os.Getenv("DRIVE_SKL_FOLDER_ID")
		if targetFolderID == "" {
			folderName := os.Getenv("DRIVE_SKL_FOLDER_NAME")
			if folderName == "" {
				folderName = "Arsip SKL"
			}
			log.Printf("[Drive Upload] Folder SKL belum diset, buat otomatis: %s", folderName)
			var errFolder error
			targetFolderID, errFolder = PastikanFolderGoogleDrive(folderName)
			if errFolder != nil {
				return "", "", fmt.Errorf("gagal memastikan folder SKL di Drive: %v", errFolder)
			}
		}
	} else {
		targetFolderID = os.Getenv("DRIVE_TARGET_FOLDER_ID")
		if targetFolderID == "" {
			folderName := os.Getenv("DRIVE_TARGET_FOLDER_NAME")
			if folderName == "" {
				folderName = "Arsip Ijazah"
			}
			log.Printf("[Drive Upload] Folder Ijazah belum diset, buat otomatis: %s", folderName)
			var errFolder error
			targetFolderID, errFolder = PastikanFolderGoogleDrive(folderName)
			if errFolder != nil {
				return "", "", fmt.Errorf("gagal memastikan folder Ijazah di Drive: %v", errFolder)
			}
		}
	}

	// --- TAMBAHKAN BARIS DEBUG INI ---
	fmt.Println("DEBUG: GOOGLE_CREDENTIALS_JSON content length:", len(credJSON))
	if len(credJSON) > 200 { // Cetak sebagian saja agar tidak terlalu panjang di console
		fmt.Println("DEBUG: GOOGLE_CREDENTIALS_JSON start:", credJSON[:100])
		fmt.Println("DEBUG: GOOGLE_CREDENTIALS_JSON end:", credJSON[len(credJSON)-100:])
	} else {
		fmt.Println("DEBUG: GOOGLE_CREDENTIALS_JSON full content:", credJSON)
	}
	// --- AKHIR BARIS DEBUG ---

	fileBuffer := new(bytes.Buffer)
	if _, err := io.Copy(fileBuffer, file); err != nil {
		return "", "", fmt.Errorf("failed to read file content into buffer: %v", err)
	}

	detectedMimeType := http.DetectContentType(fileBuffer.Bytes())
	if detectedMimeType != "application/pdf" {
		return "", "", fmt.Errorf("invalid file type detected: expected 'application/pdf', got '%s'", detectedMimeType)
	}

	fileReaderForDrive := bytes.NewReader(fileBuffer.Bytes())

	jwtConfig, err := google.JWTConfigFromJSON([]byte(credJSON), drive.DriveScope)
	if err != nil {
		return "", "", fmt.Errorf("failed to create JWT config from JSON: %w", err)
	}

	jwtConfig.Subject = impersonationEmail

	tokenSource := jwtConfig.TokenSource(ctx)

	srv, err := drive.NewService(ctx, option.WithTokenSource(tokenSource))
	if err != nil {
		return "", "", fmt.Errorf("failed to create Google Drive service: %v", err)
	}

	fileMetadata := &drive.File{
		Name:     fileName,
		Parents:  []string{targetFolderID},
		MimeType: "application/pdf",
	}

	uploadedFile, err := srv.Files.Create(fileMetadata).Media(fileReaderForDrive).Do()
	if err != nil {
		return "", "", fmt.Errorf("failed to upload file: %v", err)
	}

	link := fmt.Sprintf("https://drive.google.com/file/d/%s/view", uploadedFile.Id)
	return link, uploadedFile.Id, nil
}

// Ini adalah format URL yang paling umum untuk mengunduh file.
func GetDownloadURLFromDrive(fileID string) (string, error) {
	if fileID == "" {
		return "", fmt.Errorf("fileID tidak boleh kosong")
	}
	// URL ini memungkinkan pengunduhan langsung tanpa memerlukan izin pengguna
	return fmt.Sprintf("https://drive.google.com/uc?id=%s&export=download", fileID), nil
}

// Download file dari Google Drive (streaming)
func DownloadFileFromDrive(fileID string) (io.ReadCloser, string, error) {
	token := config.GetEnv("GOOGLE_DRIVE_ACCESS_TOKEN", "")
	if token == "" {
		return nil, "", errors.New("access token Google Drive tidak ditemukan")
	}

	url := fmt.Sprintf("https://www.googleapis.com/drive/v3/files/%s?alt=media", fileID)
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, "", err
	}
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, "", err
	}

	if resp.StatusCode != http.StatusOK {
		defer resp.Body.Close()
		return nil, "", fmt.Errorf("download Google Drive error: %s", resp.Status)
	}

	// Ambil nama file (kalau mau lebih rapi, bisa request metadata dulu)
	fileName := fileID + ".pdf"

	return resp.Body, fileName, nil
}

// Contoh untuk DeleteFileFromDrive (perbarui juga)
func DeleteFileFromDrive(fileId string) error {
	ctx := context.Background()

	credJSON := os.Getenv("GOOGLE_CREDENTIALS_JSON")
	if credJSON == "" {
		return fmt.Errorf("GOOGLE_CREDENTIALS_JSON environment variable not found.")
	}

	impersonationEmail := os.Getenv("DRIVE_IMPERSONATION_EMAIL")
	if impersonationEmail == "" {
		return fmt.Errorf("DRIVE_IMPERSONATION_EMAIL environment variable not set.")
	}

	// Buat JWT Config dari kredensial JSON
	jwtConfig, err := google.JWTConfigFromJSON([]byte(credJSON), drive.DriveScope)
	if err != nil {
		return fmt.Errorf("failed to parse service account key for delete: %w", err)
	}

	// Set email pengguna yang akan di-impersonate dan scopes
	jwtConfig.Subject = impersonationEmail
	// jwtConfig.Scopes = []string{drive.DriveScope} // <-- Baris ini redundant

	// Buat TokenSource
	tokenSource := jwtConfig.TokenSource(ctx)

	// Buat service Drive dengan TokenSource
	srv, err := drive.NewService(ctx, option.WithTokenSource(tokenSource))
	if err != nil {
		return fmt.Errorf("failed to create Google Drive service for deletion: %v", err)
	}

	err = srv.Files.Delete(fileId).Do()
	if err != nil {
		return fmt.Errorf("failed to delete file %s from Google Drive: %v", fileId, err)
	}
	return nil
}

// getDriveService menginisialisasi koneksi ke Google Drive API
func GetDriveService() (*drive.Service, error) {
	ctx := context.Background()

	credJSON := os.Getenv("GOOGLE_CREDENTIALS_JSON")
	if credJSON == "" {
		log.Println("[ERROR] GOOGLE_CREDENTIALS_JSON tidak ditemukan di .env")
		return nil, fmt.Errorf("GOOGLE_CREDENTIALS_JSON tidak tersedia")
	}

	impersonationEmail := os.Getenv("DRIVE_IMPERSONATION_EMAIL")
	if impersonationEmail == "" {
		log.Println("[ERROR] DRIVE_IMPERSONATION_EMAIL tidak ditemukan di .env")
		return nil, fmt.Errorf("DRIVE_IMPERSONATION_EMAIL tidak tersedia")
	}

	jwtConfig, err := google.JWTConfigFromJSON([]byte(credJSON), drive.DriveScope)
	if err != nil {
		log.Printf("[ERROR] Gagal parse JSON kredensial: %v", err)
		return nil, err
	}

	jwtConfig.Subject = impersonationEmail

	// Buat layanan Drive
	srv, err := drive.NewService(ctx, option.WithHTTPClient(jwtConfig.Client(ctx)))
	if err != nil {
		log.Printf("[ERROR] Gagal inisialisasi layanan Google Drive: %v", err)
		return nil, err
	}

	return srv, nil
}

// RenameFileInDrive mengganti nama file lama di Google Drive
func RenameFileInDrive(fileID string, newName string) error {
	srv, err := GetDriveService()
	if err != nil {
		return err
	}

	file := &drive.File{
		Name: newName,
	}
	log.Println("Renaming file", fileID, "to", newName)

	_, err = srv.Files.Update(fileID, file).Do()
	return err
}

// MoveFileInDrive memindahkan file ke folder target di Google Drive
func MoveFileInDrive(fileID string, targetFolderID string) error {
	srv, err := GetDriveService()
	if err != nil {
		return err
	}

	// Ambil parent lama
	file, err := srv.Files.Get(fileID).Fields("parents").Do()
	if err != nil {
		log.Printf("GAGAL GET FILE PARENT: fileID = %s, error = %v\n", fileID, err)
		return err
	}

	var previousParents string
	if len(file.Parents) > 0 {
		previousParents = strings.Join(file.Parents, ",")
	} else {
		log.Printf("Peringatan: file tidak punya parent folder sebelumnya: fileID = %s\n", fileID)
	}

	// Pindahkan file
	_, err = srv.Files.Update(fileID, nil).
		AddParents(targetFolderID).
		RemoveParents(previousParents).
		Do()

	if err != nil {
		log.Printf("GAGAL UPDATE (MOVE): fileID = %s, targetFolder = %s, err = %v\n", fileID, targetFolderID, err)
	}

	return err
}
