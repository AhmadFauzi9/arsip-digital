---
sidebar_position: 1
title: Entry Point Aplikasi Backend Arsip Digital
sidebar_label: main.go
---

# 🚪 Entry Point Server Backend (Gin Framework)

<Highlight color="#1a846dff">**File Path:** `backend/main.go`</Highlight>

Dokumen ini menjelaskan **titik masuk utama (entry point)** aplikasi backend Arsip Digital berbasis **Go + Gin**.  
Seluruh alur sistem backend—mulai dari pemuatan konfigurasi, koneksi database, _seeding_ data awal, hingga pendaftaran _routing_—bermula dari file ini.

> **Analogi:**  
> File `main.go` adalah **gerbang utama gedung arsip**.  
> Semua pengunjung (_`request`_) wajib melewati gerbang ini sebelum diarahkan oleh satpam (_`middleware`_) ke ruangan yang tepat (_`controller`_).

---

## 1. Gambaran Umum Alur Startup Aplikasi

Saat aplikasi dijalankan (`go run main.go`), backend **tidak langsung menerima request**.  
Ia melalui serangkaian tahapan persiapan yang ketat untuk memastikan sistem siap beroperasi.

### Urutan besar alur:

1. Mode khusus **OAuth Dropbox** (jika dipanggil via CLI)
2. Memuat konfigurasi lingkungan (`.env`)
3. Validasi variabel krusial (JWT)
4. Koneksi Database & Redis
5. Pemeriksaan lingkungan Python (OCR Engine)
6. Migrasi struktur database
7. _`Seeding`_ data awal (Superuser & Setting)
8. Inisialisasi server Gin & routing
9. Server siap menerima request

---

## 2. Diagram Alur Startup (Mermaid)

```mermaid
flowchart TD
    A[Program Dijalankan] --> B{Argumen CLI?}
    B -- dropbox-oauth --> C[Proses OAuth Dropbox]
    C --> Z[Selesai]

    B -- Tidak --> D[Load .env]
    D --> E[Validasi JWT_SECRET]
    E --> F[Koneksi Database]
    F --> G[Koneksi Redis]
    G --> H[Check Python Package]
    H --> I[AutoMigrate Models]
    I --> J[Seed Superuser]
    J --> K[Seed Setting storage_type]
    K --> L[Init Gin + Middleware]
    L --> M[Register Routes]
    M --> N[Server Berjalan :8084]
```

### Mode Khusus: OAuth Dropbox (CLI Mode)

```go
if len(os.Args) > 1 && os.Args[1] == "dropbox-oauth" {
```

**Tujuan**

Mode ini bukan mode server, melainkan mode utilitas untuk:

- Menginisialisasi refresh token Dropbox
- Digunakan sekali saat setup awal

**Logika**

- Mengecek argumen CLI
- Mengambil `DROPBOX_APP_KEY` & `DROPBOX_APP_SECRET`
- Menjalankan proses `OAuth` melalui `helper`
- Aplikasi berhenti setelah proses selesai

> **Analogi:**
> Ini seperti loket khusus di luar jam operasional gedung, hanya untuk mengurus izin akses gudang Dropbox.

### Pemuatan Konfigurasi Lingkungan

```go
config.LoadEnv()
```

**Logika (Server)**

- Membaca file `.env`
- Menyediakan variabel lingkungan untuk seluruh aplikasi

**Validasi Kritis**

```go
if config.GetEnv("JWT_SECRET", "") == "" {
panic("JWT_SECRET environment variable is not set or is empty.")
}
```

> `JWT_SECRET` adalah kunci brankas.\
> Tanpanya, sistem menolak untuk berjalan.

### Koneksi Database & Redis

**Database (MySQL/PostgreSQL via GORM)**

```go
config.ConnectDB()
```

- Menyambungkan ORM ke database
- Jika gagal → aplikasi panic

### Redis (Caching / Queue)

```go
config.ConnectRedisClient()
```

- Digunakan untuk caching dan status batch
- Jika gagal → aplikasi tetap jalan, tapi memberi peringatan

> **Analogi:**\
> Database = Ruang Arsip Utama\
> Redis = Meja Kerja Cepat untuk data sementara

### Pemeriksaan Lingkungan Python (OCR Engine)

```go
exec.Command("/home/jipau/arsip-digital/.venv/bin/python", "-m", "pip", "list")\
```

**Tujuan**

- Memastikan virtual environment Python aktif
- Memverifikasi dependensi OCR tersedia

**Catatan Penting**

- Tidak menghentikan aplikasi jika gagal
- Bersifat diagnostik

### Migrasi Struktur Database

```go
config.DB.AutoMigrate(allModels...)
```

**Fungsi**

- Membuat / memperbarui tabel sesuai models
- Menjamin skema database sinkron dengan kode
- Model yang Dimigrasikan

**Termasuk:**

- User
- Arsip Ijazah
- SKL
- Berkas Siswa
- Log perubahan & batch
- Master data (kelas, tahun, jabatan)
- Setting sistem

> **Analogi:**\
> Migrasi = menata ulang rak arsip sebelum gedung dibuka.

### Seed Superuser (Akun Darurat Admin)

```go
SeedSuperuser()
```

**Tujuan**

- Menjamin selalu ada akun superuser
- Hanya dibuat jika belum ada

**Data Default**

| Field Nilai | Nilai                 |
| ----------- | --------------------- |
| Username    | `superuser`           |
| Email       | `superuser@admin.com` |
| Role        | `superuser`           |

> **Analogi:**\
> Superuser adalah kepala arsip yang selalu punya kunci cadangan.

### Seed Setting Default (storage_type)

```go
storage_type = DROPBOX
```

**Logika**

- Dicek keberadaannya
- Jika belum ada → dibuat otomatis

**Fungsi**

Menentukan media penyimpanan utama file arsip:

- DROPBOX
- (opsi lain dapat ditambahkan di masa depan)

### Inisialisasi Server Gin & Routing

```go
r := gin.Default()
r.Use(middleware.CORS())
```

**Middleware Global**

- `CORS` → Mengatur izin komunikasi frontend-backend
- Routing

```go
routes.PublicRoutes(r)
routes.AuthRoutes(r)
```

| Jenis Route  | Fungsi                      |
| ------------ | --------------------------- |
| PublicRoutes | Login, register, akses awal |
| AuthRoutes   | Seluruh fitur terproteksi   |

> **Analogi:**\
> Routing = denah gedung\
> Middleware = satpam di setiap lorong

### Server Aktif

```go
r.Run(":8080")
```

**Server berjalan di:**

```arduino
http://localhost:8080
```

Pada titik ini:

- Backend siap menerima request dari frontend
- Seluruh alur fitur dimulai dari sini

### Posisi `main.go` dalam Arsitektur

| Layer       | Peran           |
| ----------- | --------------- |
| Entry Point | `main.go`       |
| Routing     | `routes/_`      |
| Middleware  | `middleware/_`  |
| Controller  | `controllers/_` |
| Logic       | `helper/_`      |
| Data        | `models/\*`     |

## Kesimpulan

- `main.go` adalah fondasi seluruh dokumentasi backend
- Semua file lain harus dibaca dalam konteks alur ini
- Tanpa memahami file ini, dokumentasi controller akan terputus narasinya

---

---

## 📝 Referensi Kode Lengkap

Salin dan gunakan kode berikut sebagai isi file `backend/main.go`.

```go title="backend/main.go"
package main

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/helper"
	"arsip-digital/backend/middleware"
	"arsip-digital/backend/models"
	"arsip-digital/backend/routes"
	"fmt"
	"log"
	"os"
	"os/exec"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

func SeedSuperuser() {
	var user models.User

	// Tapi cek spesifik: Apakah user dengan nama "superuser" sudah ada?
	err := config.DB.Where("name = ?", "superuser").First(&user).Error

	// Jika terjadi error (biasanya karena record tidak ditemukan), maka buat akun baru
	if err != nil {
		// Data Superuser Default
		password := "jipau123" // Password default
		hashedPassword, _ := bcrypt.GenerateFromPassword([]byte(password), 14)

		superuser := models.User{
			Name:     "superuser",
			Email:    "superuser@admin.com",
			Password: string(hashedPassword),
			Role:     "superuser",
		}

		if createErr := config.DB.Create(&superuser).Error; createErr != nil {
			log.Printf("[INIT] Gagal membuat Superuser: %v", createErr)
		} else {
			log.Println("==============================================")
			log.Println("[INIT] AKUN SUPERUSER BERHASIL DIBUAT")
			log.Println("[INIT] Username : superuser")
			log.Println("[INIT] Email    : superuser@admin.com")
			log.Println("[INIT] Password : " + password)
			log.Println("==============================================")
		}
	} else {
		// Opsional: Beri tahu di log bahwa superuser sudah ada
		log.Println("[INIT] Akun superuser sudah tersedia. Skip seeding.")
	}
}

func main() {
	// Mode khusus: OAuth Dropbox untuk setup awal refresh token
	if len(os.Args) > 1 && os.Args[1] == "dropbox-oauth" {
		appKey := os.Getenv("DROPBOX_APP_KEY")
		appSecret := os.Getenv("DROPBOX_APP_SECRET")
		if appKey == "" || appSecret == "" {
			fmt.Println("Harap set DROPBOX_APP_KEY dan DROPBOX_APP_SECRET di .env terlebih dahulu.")
			return
		}
		if err := helper.StartDropboxOAuth(appKey, appSecret); err != nil {
			fmt.Println("Error:", err)
		}
		return
	}

	config.LoadEnv()

	// Pastikan JWT_SECRET diatur
	if config.GetEnv("JWT_SECRET", "") == "" {
		panic("JWT_SECRET environment variable is not set or is empty.")
	}

	// Koneksi database
	config.ConnectDB()
	if config.DB == nil {
		panic("Database connection failed!")
	}

	// Koneksi ke Redis untuk caching
	config.ConnectRedisClient()
	if config.RedisClient == nil {
		log.Println("Peringatan: Koneksi ke Redis gagal. Aplikasi akan berhenti.")
	}

	// === CHECK PACKAGE PYTHON ===
	cmd := exec.Command("/home/jipau/arsip-digital/.venv/bin/python", "-m", "pip", "list")
	output, err := cmd.CombinedOutput()
	if err != nil {
		fmt.Println("Error Python Check:", err)
	}
	fmt.Println("=== Package Python Terinstall ===")
	fmt.Println(string(output))

	// Migrasi model
	allModels := []any{
		&models.User{},
		&models.Guru{},
		&models.Siswa{},
		&models.MasterJabatan{},
		&models.ArsipIjazah{},
		&models.LogPerubahanIjazah{},
		&models.LogGagalUploadFileIjazah{},
		&models.LogUploadBatchIjazah{},
		&models.MasterKelas{},
		&models.MasterTahun{},
		&models.SKL{},
		&models.Setting{},
		&models.LogGagalUploadFileSKL{},
		&models.LogUploadBatchSKL{},
		&models.BerkasSiswa{},
		&models.WaliKelas{},
	}

	if err := config.DB.AutoMigrate(allModels...); err != nil {
		log.Fatalf("Migrasi gagal: %v", err)
	} else {
		log.Println("Migrasi berhasil.")
	}

	// 🔹 SEED SUPERUSER (Jalankan setelah migrasi)
	SeedSuperuser()

	// 🔹 Pastikan setting storage_type sudah ada
	var settingCount int64
	if err := config.DB.Model(&models.Setting{}).
		Where("setting_key = ?", "storage_type").
		Count(&settingCount).Error; err == nil && settingCount == 0 {
		setting := models.Setting{Key: "storage_type", Value: "DROPBOX"}
		if err := config.DB.Create(&setting).Error; err != nil {
			log.Printf("[WARN] Gagal membuat default storage_type: %v\n", err)
		} else {
			log.Println("[INIT] storage_type default diset ke DROPBOX")
		}
	}

	// Routing backend & frontend
	r := gin.Default()
	r.Use(middleware.CORS())

	routes.PublicRoutes(r)
	routes.AuthRoutes(r)

	// Jalankan server
	log.Printf("Server berjalan di http://localhost:8080")
	r.Run(":8080")
}

```

---
