---
sidebar_position: 15
title: Auth Controller
sidebar_label: authController.go
---

# 🛡️ Auth Controller

<Highlight>**File Path:** `backend/controllers/authController.go`</Highlight>

## Pengantar: Gerbang Utama Sistem

**Auth Controller** adalah "Pos Penjagaan" utama dalam aplikasi Arsip Digital. Sebelum pengguna bisa mengakses, mengunggah, atau melihat arsip, mereka harus melewati pemeriksaan di sini.

File ini memiliki dua tanggung jawab krusial:

1.  **Registrasi (Pencatatan Sipil):** Mendaftarkan pengguna baru. Proses ini tidak sesederhana "simpan data", melainkan sebuah **Transaksi Database**. Kita harus memastikan Akun Utama (User) dan Profil Detail (Guru/Siswa) tersimpan bersamaan atau tidak sama sekali.
2.  **Login (Pemeriksaan Identitas):** Memvalidasi kredensial (Username & Password) dan memberikan "Tiket Masuk" digital berupa **JWT (JSON Web Token)** jika valid.

---

## Logika & Alur Data (Flowchart)

Berikut adalah visualisasi bagaimana logika bisnis bekerja di balik layar untuk proses Registrasi dan Login.

### 1. Alur Registrasi

Sistem menggunakan `DB Transaction` untuk menjamin integritas data. Jika pembuatan Akun User berhasil tapi pembuatan Profil Guru gagal, maka seluruh proses dibatalkan (_Rollback_).

```mermaid
flowchart TD
    A[Client Request] -->|JSON Data| B(Register Handler)
    B --> C{Validasi Input?}
    C -- Tidak --> D[Return 400 Bad Request]
    C -- Ya --> E[Hash Password]

    E --> F[🔴 MULAI TRANSAKSI DB]
    F --> G[Create Table: Users]
    G --> H{Sukses?}
    H -- Gagal --> I[Rollback & Return Error]
    H -- Sukses --> J{Cek Role}

    J -- Role: Guru --> K[Ambil Jabatan IDs]
    K --> L[Create Table: Gurus + Relasi Jabatan]
    J -- Role: Siswa --> M[Create Table: Siswas]

    L --> N{Simpan Profil Sukses?}
    M --> N

    N -- Gagal --> I
    N -- Sukses --> O[🟢 COMMIT TRANSAKSI]
    O --> P[Return 201 Created]
```

### 2. Alur Login

```text title="Cuplikan kode"
sequenceDiagram
    participant User
    participant System
    participant Database

    User->>System: Kirim Username & Password
    System->>Database: Cari User berdasarkan Username
    Database-->>System: Return Data User (Hash Password)

    alt User Tidak Ditemukan
        System-->>User: 401 Unauthorized
    else User Ditemukan
        System->>System: Bandingkan Password (Bcrypt)
        alt Password Salah
            System-->>User: 401 Unauthorized
        else Password Benar
            System->>System: Generate JWT (Exp: 24h)
            System-->>User: 200 OK (Token + User Info)
        end
    end
```

## Spesifikasi API

### 1. Register User Baru

Endpoint ini bersifat dinamis, menerima data profil yang berbeda tergantung role yang dipilih.

| Method | Endpoint        | Deskripsi                                      |
| ------ | --------------- | ---------------------------------------------- |
| `POST` | `/api/register` | Mendaftarkan akun baru beserta data profilnya. |

**Format Request Body (JSON)**:

| Field        | Tipe   | Wajib | Keterangan                       |
| ------------ | ------ | ----- | -------------------------------- |
| name         | String | Ya    | Username unik untuk login        |
| email        | String | Tidak | Alamat email pengguna            |
| password     | String | Ya    | Password (akan di-hash)          |
| role         | String | Ya    | Pilihan: `"guru"` atau `"siswa"` |
| nama_lengkap | String | Ya    | Nama asli pengguna               |

**Khusus Guru**

| Field       | Tipe         | Wajib | Keterangan                         |
| ----------- | ------------ | ----- | ---------------------------------- |
| jabatan_ids | Array`<Int>` | Tidak | List ID Jabatan (contoh: `[1, 2]`) |
| nip_niy     | String       | Tidak | Nomor Induk Pegawai / Yayasan      |

**Khusus Siswa**

| Field | Tipe   | Wajib | Keterangan                 |
| ----- | ------ | ----- | -------------------------- |
| nisn  | String | Tidak | Nomor Induk Siswa Nasional |
| induk | String | Tidak | Nomor Induk Sekolah        |

### 2. Login User

Endpoint untuk mendapatkan token akses.

| Method | Endpoint     | Deskripsi                            |
| ------ | ------------ | ------------------------------------ |
| `POST` | `/api/login` | Menukar kredensial dengan JWT Token. |

---

## Bedah Kode (Deep Dive)

Berikut adalah penjelasan mendalam tentang potongan kode penting dalam `authController.go`.

### A. Struktur Input Fleksibel

Kita tidak memisahkan endpoint register guru dan siswa. Sebaliknya, kita menggunakan satu Struct besar yang bisa menampung keduanya. Field yang tidak relevan akan diabaikan oleh Go (bernilai kosong).

```go
type RegisterInput struct {
    // Data Akun Dasar (Tabel Users)
    Name     string `json:"name" binding:"required"`
// ... field lainnya

    // Data Khusus Guru (Tabel Gurus)
    JabatanIDs []uint `json:"jabatan_ids"` // Array untuk menampung banyak jabatan sekaligus

    // Data Khusus Siswa (Tabel Siswas)
    NISN  string `json:"nisn"`
    // ... field lainnya

}

```

### B. Magic Transaction (Register)

Ini adalah jantung keamanan data registrasi. Perhatikan penggunaan `tx` (transaction) alih-alih `config.DB` langsung.

```go
// 1. Mulai Transaksi
tx := config.DB.Begin()

// 2. Simpan User Dasar dulu
user := models.User{...}
if err := tx.Create(&user).Error; err != nil {
    tx.Rollback() // Batalkan jika gagal
    return
}

// 3. Logika Percabangan Role
switch input.Role {
case "guru":
    // Ambil data jabatan berdasarkan ID yang dikirim
    var jabatans []models.MasterJabatan
    if len(input.JabatanIDs) > 0 {
        tx.Where("id IN ?", input.JabatanIDs).Find(&jabatans)
    }

    // Simpan profil Guru dengan relasi jabatan
    guru := models.Guru{
        UserID:   user.ID, // Hubungkan dengan ID User yang baru dibuat
        Jabatans: jabatans, // GORM otomatis mengisi tabel pivot
        // ... data lain
    }
    // Cek error simpan profil...
}

// 4. Jika semua langkah di atas sukses, simpan permanen
tx.Commit()
```

### C. Mekanisme Login (Login)

Fungsi ini mengubah identitas pengguna menjadi token digital yang aman.

```go
// Verifikasi Password menggunakan Bcrypt
// Membandingkan hash di DB dengan input user
if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(input.Password)); err != nil {
    c.JSON(http.StatusUnauthorized, gin.H{"error": "Password salah"})
    return
}

// Membuat "Klaim" (Isi Token)
claims := jwt.MapClaims{
    "user_id": user.ID,
    "role":    user.Role,
    "exp":     time.Now().Add(time.Hour * 24).Unix(), // Token berlaku 24 jam
}
```

---

## 📝 Referensi Kode Lengkap

Salin dan gunakan kode berikut sebagai isi file `backend/controllers/authController.go`.

```go title="backend/controllers/authController.go"
package controllers

import (
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

// Struct Input diperbarui untuk mendukung Multi-Jabatan & Data Personal Guru
type RegisterInput struct {
	// Data Akun Dasar (User)
	Name     string `json:"name" binding:"required"`
	Email    string `json:"email"`
	Password string `json:"password" binding:"required"`
	Role     string `json:"role" binding:"required"`

	// Data Profil Umum (Guru & Siswa)
	NamaLengkap  string `json:"nama_lengkap"`
	TempatLahir  string `json:"tempat_lahir"`
	TanggalLahir string `json:"tanggal_lahir"`
	JenisKelamin string `json:"jenis_kelamin"`

	// Data Khusus Guru
	JabatanIDs []uint `json:"jabatan_ids"` // Menerima array ID, contoh: [1, 2]
	NoHp       string `json:"no_hp"`
	NipNiy     string `json:"nip_niy"`

	// Data Khusus Siswa
	NISN  string `json:"nisn"`
	Induk string `json:"induk"`
}

// Register: Logic Transaksional untuk membuat User + Profil (Guru/Siswa)
func Register(c *gin.Context) {
	var input RegisterInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data input tidak valid: " + err.Error()})
		return
	}

	// 1. Hash Password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(input.Password), 14)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses password"})
		return
	}

	// 2. Mulai Transaksi Database
	tx := config.DB.Begin()

	// 3. Buat Data User Dasar
	user := models.User{
		Name:     input.Name, // Username
		Email:    input.Email,
		Password: string(hashedPassword),
		Role:     input.Role,
	}

	if err := tx.Create(&user).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat akun user: " + err.Error()})
		return
	}

	// 4. Cek Role dan Simpan Profil Tambahan
	switch input.Role {
	case "guru":
		// Logic Multi-Jabatan: Ambil data jabatan dari tabel master
		var jabatans []models.MasterJabatan
		if len(input.JabatanIDs) > 0 {
			if err := tx.Where("id IN ?", input.JabatanIDs).Find(&jabatans).Error; err != nil {
				tx.Rollback()
				c.JSON(http.StatusBadRequest, gin.H{"error": "ID Jabatan tidak valid"})
				return
			}
		}

		guru := models.Guru{
			UserID:       user.ID,
			NamaLengkap:  input.NamaLengkap,
			TempatLahir:  input.TempatLahir,
			TanggalLahir: input.TanggalLahir,
			JenisKelamin: input.JenisKelamin,
			NoHp:         input.NoHp,
			NipNiy:       input.NipNiy,
			Jabatans:     jabatans,
		}
		if err := tx.Create(&guru).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data guru: " + err.Error()})
			return
		}

	case "siswa":
		siswa := models.Siswa{
			UserID:       user.ID,
			NISN:         input.NISN,
			Induk:        input.Induk,
			NamaLengkap:  input.NamaLengkap,
			TempatLahir:  input.TempatLahir,
			TanggalLahir: input.TanggalLahir,
			JenisKelamin: input.JenisKelamin,
		}
		if err := tx.Create(&siswa).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan data siswa: " + err.Error()})
			return
		}
	}

	// 5. Commit Transaksi
	tx.Commit()

	c.JSON(http.StatusCreated, gin.H{
		"message": "User berhasil didaftarkan!",
		"user_id": user.ID,
		"role":    user.Role,
	})
}

type LoginInput struct {
	Name     string `json:"name" binding:"required"`
	Password string `json:"password" binding:"required"`
}

// Verifikasi email & password lalu buat JWT token
func Login(c *gin.Context) {
	var input LoginInput
	var user models.User

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := config.DB.Where("LOWER(name) = ?", input.Name).First(&user).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Username atau password salah"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(input.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Password salah"})
		return
	}

	jwtSecret := config.GetEnv("JWT_SECRET", "")
	if jwtSecret == "" {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "JWT_SECRET tidak dikonfigurasi."})
		return
	}

	claims := jwt.MapClaims{
		"user_id": user.ID,
		"role":    user.Role,
		"exp":     time.Now().Add(time.Hour * 24).Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(jwtSecret))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat token: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token": tokenString,
		"user": gin.H{
			"id":    user.ID,
			"name":  user.Name,
			"email": user.Email,
			"role":  user.Role,
		},
	})
}
```

---
