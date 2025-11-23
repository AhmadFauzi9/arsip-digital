# 📄 File: `config/env.go`

---

## Deskripsi Singkat

File ini berfungsi untuk memuat dan membaca variabel environment dari file `.env` atau dari environment sistem secara langsung. Variabel environment digunakan di seluruh aplikasi untuk menyimpan konfigurasi seperti database, API key, dan lainnya — sehingga konfigurasi bisa diubah tanpa mengubah kode program.

---

## Struktur & Fungsi Utama

#### 1. Package Declaration

`package config` Bagian dari package config yang menyimpan semua pengaturan proyek.

---

#### 2. Import

```
import (
    "log"
    "os"
    "github.com/joho/godotenv"
)
```

- `log` – untuk mencetak pesan peringatan jika file .env tidak ditemukan.
- `os` – untuk membaca variabel environment dari sistem.
- `github.com/joho/godotenv` – library untuk memuat file .env secara otomatis ke environment Go.

---

#### 3. Fungsi LoadEnv()

```
func LoadEnv() {
    err := godotenv.Load()
    if err != nil {
        log.Println("WARNING: .env file not found, assuming env variables are set externally.")
    }
}
```

##### Alur Kerja:

1. Memanggil `godotenv.Load()` untuk membaca file `.env` di root project.
2. Jika file `.env` tidak ditemukan:
   Tidak menghentikan aplikasi, hanya menampilkan peringatan lewat `log.Println`.
   Asumsi: environment variables sudah diatur secara manual di server (misalnya via Docker, CI/CD, atau OS).

---

#### 4. Fungsi GetEnv()

```
func GetEnv(key, fallback string) string {
    value := os.Getenv(key)
    if value == "" {
        return fallback
    }
    return value
}
```

##### Alur Kerja:

1. Mencoba membaca nilai variabel environment berdasarkan key (contoh: `"DB_HOST"`).
2. Jika nilainya kosong `("")`, maka mengembalikan fallback (nilai default yang disediakan di parameter).
3. Jika ada nilainya, langsung mengembalikan nilai tersebut.

---

##### Keterkaitan Dengan File/Fungsi Lain

- `config/db.go` → menggunakan `GetEnv()` untuk mengambil konfigurasi koneksi database `(DB_USER, DB_PASSWORD, dll.)`.

- `main.go` → biasanya `LoadEnv()` dipanggil di awal program agar semua environment variables tersedia sebelum digunakan.

- Semua bagian aplikasi yang butuh konfigurasi dinamis bisa menggunakan `GetEnv()`.

---

##### Contoh Pemanggilan

Di `main.go`:

```
package main

import "arsip-digital/config"

func main() {
    config.LoadEnv()   // Memuat .env
    config.ConnectDB() // Menghubungkan ke DB menggunakan nilai dari .env
}
```

##### Di file lain:

```
apiKey := config.GetEnv("DROPBOX_API_KEY", "")
```

---

##### Contoh File `.env`

```
DB_USER=root
DB_PASSWORD=
DB_HOST=localhost
DB_PORT=3306
DB_NAME=arsip-digital

DROPBOX_API_KEY=your-api-key
```

---

##### Catatan Teknis

Pastikan file `.env` tidak di-commit ke GitHub untuk menghindari kebocoran data sensitif.

Pada server production, biasanya variabel environment diatur langsung di sistem, bukan lewat `.env`.

Fungsi `GetEnv()` sangat berguna untuk membuat aplikasi fleksibel, karena bisa berjalan walau environment variable tertentu tidak ada, selama ada nilai fallback.

---
