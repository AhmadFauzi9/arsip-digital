// backend/helper/dropbox_oauth.go
package helper

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
)

// StartDropboxOAuth menjalankan proses OAuth untuk mendapatkan refresh_token
func StartDropboxOAuth(appKey, appSecret string) error {
	// 1. Tampilkan URL authorization
	authURL := fmt.Sprintf(
		"https://www.dropbox.com/oauth2/authorize?client_id=%s&token_access_type=offline&response_type=code",
		appKey,
	)
	fmt.Println("==== Dropbox OAuth ====")
	fmt.Println("1. Buka URL berikut di browser Anda:")
	fmt.Println(authURL)
	fmt.Println("2. Login dan izinkan aplikasi.")
	fmt.Println("3. Salin kode authorization yang ditampilkan Dropbox, lalu paste di sini.")

	// 2. Baca authorization code dari terminal
	reader := bufio.NewReader(os.Stdin)
	fmt.Print("Masukkan Authorization Code: ")
	code, _ := reader.ReadString('\n')
	code = strings.TrimSpace(code)

	// 3. Tukar authorization code dengan refresh token
	form := url.Values{}
	form.Set("code", code)
	form.Set("grant_type", "authorization_code")
	form.Set("client_id", appKey)
	form.Set("client_secret", appSecret)

	resp, err := http.Post(
		"https://api.dropboxapi.com/oauth2/token",
		"application/x-www-form-urlencoded",
		strings.NewReader(form.Encode()),
	)
	if err != nil {
		return fmt.Errorf("gagal request token: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("gagal mendapatkan token, status %d: %s", resp.StatusCode, string(body))
	}

	var tokenResp map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&tokenResp); err != nil {
		return fmt.Errorf("gagal decode response: %w", err)
	}

	fmt.Println("\n=== Token Diterima ===")
	for k, v := range tokenResp {
		fmt.Printf("%s: %v\n", k, v)
	}

	// 4. Simpan refresh_token ke .env
	refreshToken, ok := tokenResp["refresh_token"].(string)
	if ok && refreshToken != "" {
		appendEnv("DROPBOX_REFRESH_TOKEN", refreshToken)
		fmt.Println("\nRefresh token disimpan ke .env sebagai DROPBOX_REFRESH_TOKEN")
	} else {
		fmt.Println("\nTidak ada refresh_token di respons.")
	}

	return nil
}

// appendEnv menambahkan atau memperbarui variabel di file .env
func appendEnv(key, value string) {
	envFile := ".env"
	lines := []string{}
	found := false

	if data, err := os.ReadFile(envFile); err == nil {
		for _, line := range strings.Split(string(data), "\n") {
			if strings.HasPrefix(line, key+"=") {
				lines = append(lines, fmt.Sprintf("%s=%s", key, value))
				found = true
			} else if line != "" {
				lines = append(lines, line)
			}
		}
	}

	if !found {
		lines = append(lines, fmt.Sprintf("%s=%s", key, value))
	}

	_ = os.WriteFile(envFile, []byte(strings.Join(lines, "\n")), 0644)
}
