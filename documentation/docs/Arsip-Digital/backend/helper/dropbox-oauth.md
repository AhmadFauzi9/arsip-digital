---
sidebar_position: 3
title: Dropbox OAuth Helper
sidebar_label: dropbox_oauth.go
---

# 🔐 Dropbox OAuth Helper

<Highlight color="#1a846dff">**File Path:** `backend/helper/dropbox_oauth.go`</Highlight>

Modul ini adalah "Asisten Khusus" yang bertugas mengurus izin akses ke Dropbox. Karena kita membutuhkan akses jangka panjang (agar server bisa upload file kapan saja tanpa login ulang), kita tidak bisa hanya menggunakan username/password biasa. Kita membutuhkan **Refresh Token**.

File ini bekerja sama dengan `main.go` untuk memandu Anda mendapatkan token tersebut melalui terminal.

## Alur Cerita & Bedah Kode

Berikut adalah langkah demi langkah apa yang terjadi di layar terminal dan di balik layar server saat Anda menjalankan perintah `go run main.go dropbox-oauth`.

### 1. Merakit Surat Permohonan (Generate Link)

Pertama, fungsi `StartDropboxOAuth` bertindak sebagai pemohon. Ia akan merakit sebuah URL panjang yang berisi `App Key` Anda.

```go
func StartDropboxOAuth(appKey, appSecret string) error {
	// 1. Tampilkan URL authorization
	authURL := fmt.Sprintf(
		"[https://www.dropbox.com/oauth2/authorize?client_id=%s&token_access_type=offline&response_type=code](https://www.dropbox.com/oauth2/authorize?client_id=%s&token_access_type=offline&response_type=code)",
		appKey,
	)
	fmt.Println("==== Dropbox OAuth ====")
	fmt.Println("1. Buka URL berikut di browser Anda:")
	fmt.Println(authURL)
	fmt.Println("2. Login dan izinkan aplikasi.")
	fmt.Println("3. Salin kode authorization yang ditampilkan Dropbox, lalu paste di sini.")
```

**Apa yang terjadi?** Di layar terminal (Command Prompt), akan muncul sebuah link website yang panjang.

- **Di Balik Layar:** Kode `token_access_type=offline` adalah kunci rahasianya. Ini adalah cara aplikasi berbisik ke Dropbox: "Halo Dropbox, saya minta izin akses offline (selamanya) dong, bukan akses tamu biasa."
- **Tugas Anda:** Salin link tersebut dan buka di browser.

---

### 2. Menunggu Stempel Persetujuan (User Input)

Setelah menampilkan link, aplikasi tidak langsung lanjut. Ia akan "tertidur" (pause) sejenak, menunggu Anda pulang membawa kode oleh-oleh dari Dropbox.

```go
// 2. Baca authorization code dari terminal
	reader := bufio.NewReader(os.Stdin)
	fmt.Print("Masukkan Authorization Code: ")

    // Program BERHENTI di sini sampai Anda tekan ENTER
	code, _ := reader.ReadString('\n')
	code = strings.TrimSpace(code)
```

**Apa yang terjadi?** Terminal akan menampilkan tulisan Masukkan `Authorization Code:` dan kursor akan berkedip menunggu.

- **Di Browser:** Setelah Anda klik `Allow`/`Izinkan`, Dropbox akan memberikan kode acak pendek.
- **Tugas Anda:** Salin kode dari browser, lalu Paste di terminal dan tekan Enter.
- **Logika Kode:** `strings.TrimSpace(code)` bertugas membersihkan spasi atau karakter "Enter" yang tidak sengaja terbawa saat Anda paste, agar kodenya bersih.

---

### 3. Pertukaran Kunci (Token Exchange)

Ini adalah momen "Jabat Tangan" rahasia. Aplikasi lari kembali ke server Dropbox membawa Kode dari Anda dan `App Secret` (Password aplikasi).

```go
// 3. Tukar authorization code dengan refresh token
	form := url.Values{}
	form.Set("code", code)
	form.Set("grant_type", "authorization_code")
	form.Set("client_id", appKey)
	form.Set("client_secret", appSecret)

	resp, err := http.Post(
		"[https://api.dropboxapi.com/oauth2/token](https://api.dropboxapi.com/oauth2/token)",
		"application/x-www-form-urlencoded",
		strings.NewReader(form.Encode()),
	)
    // ... (Error handling code) ...
```

**Apa yang terjadi?** Langkah ini tidak terlihat di layar (terjadi di background).

- **Logika Cerita:** Aplikasi berkata ke server Dropbox: "Nih, Bos saya sudah setuju (bawa Kode Otorisasi). Ini kartu identitas asli saya (`App Secret`). Sekarang, mana Kunci Master (`Refresh Token`) yang dijanjikan?"

- **Penting:** `grant_type="authorization_code"` adalah protokol standar `OAuth` yang menandakan kita sedang menukar kode sementara dengan token akses.

---

### 4. Membuka Paket Balasan

Dropbox membalas permintaan kita. Kita harus membuka paketnya (JSON Decode) untuk melihat isinya.

```go
var tokenResp map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&tokenResp); err != nil {
		return fmt.Errorf("gagal decode response: %w", err)
	}

	fmt.Println("\n=== Token Diterima ===")
	for k, v := range tokenResp {
		fmt.Printf("%s: %v\n", k, v)
	}
```

**Apa yang terjadi?** Di terminal, Anda akan melihat deretan teks aneh seperti `access_token: sl.Bbz...`, `uid: ...`, dan yang paling penting: `refresh_token`.

---

### 5. Penyimpanan Otomatis (The Robot Hand)

Terakhir, aplikasi tidak membiarkan Anda mengetik manual. Ia memiliki fitur "Tangan Robot" (`appendEnv`) yang akan menuliskan token tersebut langsung ke file konfigurasi Anda.

```go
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
```

**Apa yang terjadi?**

- **Logika:** Kode memeriksa apakah di dalam paket balasan ada benda bernama `refresh_token`.
- **Aksi:** Jika ada, fungsi `appendEnv` dipanggil. Ia membuka file `.env`, mencari baris `DROPBOX_REFRESH_TOKEN`, dan - menempelkan token baru di sana.
- **Hasil:** Anda tidak perlu copy-paste token manual ke file `.env`. Cukup restart aplikasi, dan akses Dropbox sudah permanen.

---

## 📝 Referensi Kode Lengkap

Salin kode lengkap di bawah ini ke file `backend/helper/dropbox_oauth.go`

```go title="backend/helper/dropbox_oauth.go"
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

// StartDropboxOAuth menjalankan proses interaktif untuk mendapatkan Refresh Token
func StartDropboxOAuth(appKey, appSecret string) error {
	// 1. Tampilkan URL authorization
	authURL := fmt.Sprintf(
		"[https://www.dropbox.com/oauth2/authorize?client_id=%s&token_access_type=offline&response_type=code](https://www.dropbox.com/oauth2/authorize?client_id=%s&token_access_type=offline&response_type=code)",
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
		"[https://api.dropboxapi.com/oauth2/token](https://api.dropboxapi.com/oauth2/token)",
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

// appendEnv helper untuk menulis ke file .env tanpa menghapus isi lain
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
```

---
