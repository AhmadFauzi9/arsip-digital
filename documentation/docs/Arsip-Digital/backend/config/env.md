---
sidebar_position: 4
title: Environment Helper
sidebar_label: env.go
---

# 🛠️ Environment Helper

<Highlight color="#1a846dff">**File Path:** `backend/config/env.go`</Highlight>

Modul ini adalah "Asisten Pribadi" yang bertugas membaca buku resep konfigurasi (`.env`). Ia memastikan bahwa setiap komponen aplikasi (seperti Database atau Dropbox) mendapatkan kredensial yang tepat tanpa harus menebak-nebak.

Tanpa file ini, aplikasi tidak akan tahu siapa dirinya, di mana databasenya, dan apa password-nya.

## 1. Memuat File Konfigurasi (`LoadEnv`)

Fungsi ini adalah hal pertama yang harus dipanggil saat aplikasi bangun tidur (startup). Ia bertugas mencari file bernama `.env` di akar proyek dan memuat semua isinya ke memori komputer (Environment Variables).

Kita menggunakan library eksternal `godotenv` untuk melakukan pekerjaan berat ini.

```go
package config

import (
	"log"
	"os"

	"[github.com/joho/godotenv](https://github.com/joho/godotenv)"
)

func LoadEnv() {
	// Mencoba membaca file .env
	err := godotenv.Load()

	// Logika "Soft Fail":
	// Jika file .env tidak ditemukan, kita TIDAK mematikan aplikasi (Panic).
	// Mengapa? Karena di lingkungan produksi (seperti Docker/Kubernetes),
	// variabel seringkali disuntikkan langsung dari sistem, bukan dari file fisik.
	if err != nil {
		log.Println("WARNING: .env file not found, assuming env variables are set externally.")
	}
}
```

---

## 2. Pengambil Nilai Aman (`GetEnv`)

Ini adalah fungsi favorit semua modul lain. Bayangkan Anda meminta kunci inggris.

**Skenario A:** Kunci inggris ada (Nilai ditemukan). -> "Ini kuncinya."\
**Skenario B:** Kunci inggris hilang (Nilai kosong). -> "Ini kunci cadangan standar."

Fungsi GetEnv mencegah aplikasi crash hanya karena satu konfigurasi lupa diisi, dengan cara menyediakan nilai fallback (cadangan).

```go
// GetEnv mengambil value dari key tertentu.
// Jika kosong, ia mengembalikan 'fallback' (nilai default).
func GetEnv(key, fallback string) string {
	value := os.Getenv(key)

	// Jika kuncinya tidak ada atau isinya kosong ("")
	if value == "" {
		// Gunakan rencana cadangan
		return fallback
	}

	// Jika ada, kembalikan nilai aslinya
	return value
}
```

:::tip
**Contoh Penggunaan Nyata** Di file `backend/config/db.go`, kita menggunakannya seperti ini:
`dbHost := GetEnv("DB_HOST", "localhost")`\
Artinya: "Coba cari `DB_HOST`. Jika tidak ketemu, anggap saja alamatnya `localhost`."
:::

---

## 📝 Full Code Reference

Salin kode lengkap di bawah ini ke file `backend/config/env.go`.

```go title="backend/config/env.go"
package config

import (
	"log"
	"os"

	"github.com/joho/godotenv"
)

func LoadEnv() {
	err := godotenv.Load()
	if err != nil {
		log.Println("WARNING: .env file not found, assuming env variables are set externally.")
	}
}

func GetEnv(key, fallback string) string {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	return value
}

```

---
