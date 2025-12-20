---
sidebar_position: 2
title: Database Connection
sidebar_label: db.go
---

# 🔌 Koneksi Database

<Highlight color="#1a846dff">**File Path:** `backend/config/db.go`</Highlight>

Modul ini berfungsi sebagai jembatan utama antara aplikasi Backend (Go) dengan Server Database MySQL menggunakan library ORM **GORM**.

## 1. Variabel Global

Kita mendeklarasikan variabel `DB` di scope global agar koneksi ini bisa dipinjam oleh controller lain (seperti Auth atau Arsip) tanpa perlu melakukan koneksi ulang (Singleton pattern).

```go
package config

import (
	"fmt"
	"log"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

// Variabel pointer ke struct GORM untuk menyimpan state koneksi
var DB *gorm.DB
```

---

## 2. Mengambil Konfigurasi (`.env`)

Bagian ini bertugas membaca bahan baku konfigurasi yang telah kita definisikan di file `.env`, yaitu: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_NAME`, dan `DB_NAME`.

- Jika Anda ingin mengetahui detail fungsi setiap variabel tersebut atau cara mengisinya, silakan pelajari kembali modul **[Environment Setup - Konfigurasi Database](../../env#1-konfigurasi-database-mysql)**.

```go
func ConnectDB() {
	// Format: GetEnv("NAMA_KEY", "NILAI_DEFAULT_JIKA_KOSONG")
	dbUser := GetEnv("DB_USER", "root")
	dbPassword := GetEnv("DB_PASSWORD", "")
	// Default host localhost jika tidak diset
	dbHost := GetEnv("DB_HOST", "localhost")
	dbPort := GetEnv("DB_PORT", "3306")
	dbName := GetEnv("DB_NAME", "arsip-digital")
```

Fungsi `ConnectDB` dimulai dengan mengambil kredensial dari file `.env`. Di sini kita memanggil fungsi `GetEnv`. Perhatikan bahwa kita tidak perlu melakukan import khusus untuk fungsi ini.

:::info
Mengapa tidak ada import `GetEnv`? Fungsi `GetEnv` berasal dari file `backend/config/env.go`. Karena `db.go` dan `env.go` berada di dalam paket yang sama (yaitu `package config`), mereka seperti tetangga sebelah rumah. `db.go` bisa langsung memanggil `GetEnv` milik `env.go` tanpa perantara.
:::

---

## 3. Konstruksi DSN (Data Source Name)

DSN adalah string format khusus yang berisi alamat lengkap database target agar driver MySQL bisa menemukannya.

```go
	// Format DSN MySQL: user:pass@tcp(host:port)/dbname?setting=nilai
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		dbUser, dbPassword, dbHost, dbPort, dbName)
```

**Penjelasan Parameter URL:**

- `charset=utf8mb4`: Mendukung penyimpanan karakter Emoji dan Unicode penuh.
- `parseTime=True`: Mengubah otomatis kolom `DATETIME` MySQL menjadi struct `time.Time` di Golang.
- `loc=Local`: Menggunakan zona waktu server lokal (WIB/WIT/WITA) untuk penyimpanan waktu.

---

## 4. Eksekusi & Error Handling

Mencoba membuka koneksi. Jika gagal, aplikasi memilih untuk **Panic** (berhenti total) karena database adalah komponen krusial yang tanpanya aplikasi tidak bisa berjalan.

```go
	var err error
	DB, err = gorm.Open(mysql.Open(dsn), &gorm.Config{})

	// Logika Pengkondisian:
	// Jika error TIDAK nil (artinya ada masalah), maka Panic.
	if err != nil {
		panic("Gagal Koneksi Database: " + err.Error())
	}

	// Jika berhasil, catat log ke terminal
	log.Println("Koneksi Database Berhasil")
}
```

---

## 📝 Full Code Reference

Salin kode lengkap di bawah ini ke file `backend/config/db.go`.

```go title="backend/config/db.go"
package config

import (
	"fmt"
	"log"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

var DB *gorm.DB

func ConnectDB() {
	dbUser := GetEnv("DB_USER", "root")
	dbPassword := GetEnv("DB_PASSWORD", "")
	dbHost := GetEnv("DB_HOST", "localhost") // default
	dbPort := GetEnv("DB_PORT", "3306")
	dbName := GetEnv("DB_NAME", "arsip-digital")

	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		dbUser, dbPassword, dbHost, dbPort, dbName)

	var err error
	DB, err = gorm.Open(mysql.Open(dsn), &gorm.Config{})

	if err != nil {
		panic("Gagal Koneksi Database: " + err.Error())
	}
	log.Println("Koneksi Database Berhasil")
}
```

---
