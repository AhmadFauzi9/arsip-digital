// helper/dropbox.go
package helper

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/dropbox/dropbox-sdk-go-unofficial/v6/dropbox"
	"github.com/dropbox/dropbox-sdk-go-unofficial/v6/dropbox/files"
)

type DropboxUploadResponse struct {
	Name string `json:"name"`
	Path string `json:"path_display"`
	ID   string `json:"id"`
}

// Struktur untuk simpan token di memori
var (
	dropboxAccessToken  string
	dropboxTokenExpires time.Time
)

// GetDropboxAccessToken memastikan access token valid, dan refresh jika perlu
func GetDropboxAccessToken() (string, error) {
	// Jika token masih valid di memori
	if dropboxAccessToken != "" && time.Now().Before(dropboxTokenExpires) {
		return dropboxAccessToken, nil
	}

	// Ambil dari env
	token := os.Getenv("DROPBOX_ACCESS_TOKEN")
	refreshToken := os.Getenv("DROPBOX_REFRESH_TOKEN")
	appKey := os.Getenv("DROPBOX_APP_KEY")
	appSecret := os.Getenv("DROPBOX_APP_SECRET")

	if token != "" && dropboxTokenExpires.IsZero() {
		// Pertama kali ambil dari env
		dropboxAccessToken = token
		// Dropbox default short-lived token: 4 jam
		dropboxTokenExpires = time.Now().Add(3*time.Hour + 50*time.Minute)
		return dropboxAccessToken, nil
	}

	if refreshToken == "" || appKey == "" || appSecret == "" {
		return "", errors.New("dropbox refresh token / app key / app secret belum diset di env")
	}

	// Refresh token
	form := fmt.Sprintf(
		"grant_type=refresh_token&refresh_token=%s&client_id=%s&client_secret=%s",
		refreshToken, appKey, appSecret,
	)
	req, err := http.NewRequest("POST", "https://api.dropboxapi.com/oauth2/token", bytes.NewBufferString(form))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("gagal refresh Dropbox token: %s", body)
	}

	var tokenResp struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
		TokenType   string `json:"token_type"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&tokenResp); err != nil {
		return "", err
	}

	dropboxAccessToken = tokenResp.AccessToken
	dropboxTokenExpires = time.Now().Add(time.Duration(tokenResp.ExpiresIn) * time.Second)

	// Simpan token baru di env (opsional, bisa juga simpan ke file config/db)
	_ = os.Setenv("DROPBOX_ACCESS_TOKEN", dropboxAccessToken)

	return dropboxAccessToken, nil
}

func GetDropboxConfig() (dropbox.Config, error) {
	token, err := GetDropboxAccessToken()
	if err != nil {
		return dropbox.Config{}, err
	}
	return dropbox.Config{
		Token:    token,
		LogLevel: dropbox.LogInfo,
	}, nil
}

// ------------------------------------------------
// PERBAIKAN: Tambahkan parameter targetFolder string
// ------------------------------------------------
func UploadToDropbox(file io.Reader, fileName string, targetFolder string) (string, string, error) {
	dropboxToken, err := GetDropboxAccessToken()
	if err != nil {
		return "", "", err
	}

	// --- Tentukan folder utama berdasarkan targetFolder dari Controller ---
	var mainFolder string

	// Prioritas 1: Gunakan targetFolder yang dikirim eksplisit dari controller (berisi path lengkap: /Arsip Berkas Siswa/Berkas Siswa X-Y ...)
	if targetFolder != "" {
		mainFolder = targetFolder
	} else {
		// Logika Fallback lama (Jika controller lupa mengirim targetFolder)
		// Note: Penggunaan os.Getenv("DROPBOX_BERKAS_FOLDER_CURRENT") yang bermasalah di kode lama DIHAPUS.
		if strings.Contains(strings.ToLower(fileName), "skl") {
			mainFolder = os.Getenv("DROPBOX_SKL_FOLDER")
			if mainFolder == "" {
				mainFolder = "/Arsip SKL"
			}
		} else {
			// Fallback ke folder utama yang lama (untuk kompatibilitas)
			mainFolder = os.Getenv("DROPBOX_MAIN_FOLDER")
			if mainFolder == "" {
				mainFolder = "/Arsip Ijazah" // Fallback terburuk yang menyebabkan masalah
			}
		}
	}

	// Pastikan folder utama ada (abaikan error kalau sudah ada).
	// mainFolder sekarang berisi path lengkap, e.g., /Arsip Berkas Siswa/Berkas Siswa 7-A 2024-2025
	_ = PastikanFolderDropbox(mainFolder)

	// --- Siapkan file untuk upload ---
	buf := new(bytes.Buffer)
	if _, err := io.Copy(buf, file); err != nil {
		return "", "", fmt.Errorf("failed to read file: %v", err)
	}

	// Gabungkan folder path dan nama file
	// strings.TrimRight(mainFolder, "/") memastikan tidak ada double slash jika mainFolder sudah diakhiri /
	dropboxPath := fmt.Sprintf("%s/%s", strings.TrimRight(mainFolder, "/"), fileName)

	// Normalisasi final untuk menghindari double slash
	dropboxPath = strings.ReplaceAll(dropboxPath, "//", "/")

	req, err := http.NewRequest("POST", "https://content.dropboxapi.com/2/files/upload", buf)
	if err != nil {
		return "", "", fmt.Errorf("failed to create request: %v", err)
	}

	req.Header.Set("Authorization", "Bearer "+dropboxToken)
	req.Header.Set("Content-Type", "application/octet-stream")
	// "autorename": true akan otomatis mengubah nama file jika terjadi konflik
	req.Header.Set("Dropbox-API-Arg", fmt.Sprintf(`{"path": "%s","mode": "add","autorename": true,"mute": false}`, dropboxPath))

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", "", fmt.Errorf("upload to Dropbox failed: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return "", "", fmt.Errorf("dropbox upload failed: %s", string(body))
	}

	var result DropboxUploadResponse
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", "", fmt.Errorf("failed to parse Dropbox response: %v", err)
	}

	// Link mengarah ke folder di Dropbox home, menggunakan nama file hasil autorename (result.Name)
	link := fmt.Sprintf("https://www.dropbox.com/home%s?preview=%s", strings.TrimRight(mainFolder, "/"), result.Name)

	// result.Path adalah path absolut file di Dropbox, yang kita gunakan sebagai DriveFileID di DB
	return link, result.Path, nil
}

func GetDownloadURLFromDropbox(fileID string) (string, error) {
	if fileID == "" {
		return "", fmt.Errorf("fileID tidak boleh kosong")
	}
	return fmt.Sprintf("https://www.dropbox.com/scl/fi/%s?dl=1", fileID), nil
}

func DeleteFileFromDropbox(filePath string) error {
	cfg, err := GetDropboxConfig()
	if err != nil {
		return err
	}
	filesClient := files.New(cfg)
	_, err = filesClient.DeleteV2(files.NewDeleteArg(filePath))
	return err
}

func DownloadFileFromDropbox(fileID string) (io.ReadCloser, string, error) {
	token, err := GetDropboxAccessToken()
	if err != nil {
		return nil, "", err
	}

	// Normalisasi agar Dropbox pasti paham:
	// - Jika bukan path ("/...") dan bukan "id:...", asumsikan ini ID murni -> tambahkan "id:"
	// - Kecuali terlihat seperti nama file (ada ekstensi) -> fallback ke path folder "/Arsip Ijazah/"
	if !strings.HasPrefix(fileID, "/") && !strings.HasPrefix(fileID, "id:") {
		if len(fileID) > 10 && !strings.Contains(fileID, ".") {
			fileID = "id:" + fileID
		} else {
			fileID = "/Arsip Ijazah/" + fileID
		}
	}

	url := "https://content.dropboxapi.com/2/files/download"
	req, err := http.NewRequest("POST", url, nil)
	if err != nil {
		return nil, "", err
	}

	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Dropbox-API-Arg", fmt.Sprintf(`{"path": "%s"}`, fileID))

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, "", err
	}

	if resp.StatusCode != http.StatusOK {
		defer resp.Body.Close()
		body, _ := io.ReadAll(resp.Body)
		return nil, "", fmt.Errorf("dropbox download error: %s - %s", resp.Status, string(body))
	}

	// Ambil nama file asli dari metadata header
	fileName := "file.pdf"
	if meta := resp.Header.Get("Dropbox-API-Result"); meta != "" {
		var metaData struct {
			Name string `json:"name"`
		}
		if err := json.Unmarshal([]byte(meta), &metaData); err == nil && metaData.Name != "" {
			fileName = metaData.Name
		}
	}

	return resp.Body, fileName, nil
}

// MoveFileInDropbox memindahkan file (atau sekaligus me-rename) di Dropbox.
// fileID bisa berupa:
// - id:xxxxxx    (recommended, dari upload response)
// - /path/to/file.pdf
// newPath harus berupa path lengkap di Dropbox, contoh: "/Arsip Ijazah/nama_file.pdf"
func MoveFileInDropbox(fromPath, toPath string) error {
	accessToken, err := GetDropboxAccessToken()
	if err != nil {
		return fmt.Errorf("gagal mendapatkan access token: %v", err)
	}

	apiURL := "https://api.dropboxapi.com/2/files/move_v2"

	// Pastikan path tidak ganda
	fromPath = strings.ReplaceAll(fromPath, "//", "/")
	toPath = strings.ReplaceAll(toPath, "//", "/")

	// Jika path sama, skip (hindari duplicated_or_nested_paths)
	if fromPath == toPath {
		return nil
	}

	body := fmt.Sprintf(`{"from_path": "%s", "to_path": "%s", "autorename": true}`, fromPath, toPath)

	req, _ := http.NewRequest("POST", apiURL, strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+accessToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("dropbox move error: %s - %s", resp.Status, string(b))
	}

	return nil
}

// RenameFileInDropbox - lakukan rename dengan memanggil Move ke path target yang berisi nama baru.
// Jika folder utama /Arsip Ijazah dipakai, kita gunakan path tersebut.
func RenameFileInDropbox(fileID, newName string) error {
	// default folder tujuan (bisa override di controller jika diperlukan)
	folder := "/Arsip Ijazah"
	newPath := folder
	if !strings.HasSuffix(newPath, "/") {
		newPath = newPath + "/"
	}
	newPath = newPath + newName
	return MoveFileInDropbox(fileID, newPath)
}
