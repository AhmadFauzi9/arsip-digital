---
sidebar_position: 16
title: "Controller Pengguna: Mengelola Akses Data Pengguna"
sidebar_label: usersController.go
---

# 🎮 Controller Pengguna: Mengelola Akses Data Pengguna

<Highlight>**File Path:** `backend/controllers/usersController.go`</Highlight>

Jika `models/users.go` adalah blangko KTP, maka file `usersController.go` ini adalah **petugas loket** yang memproses permintaan terkait data pengguna. Controller ini bertanggung jawab menerima _request_ dari _frontend_ (misalnya, permintaan untuk melihat profil pengguna yang sedang login), memproses logika bisnisnya, dan memberikan _response_ yang sesuai.

Controller ini berfungsi sebagai jembatan antara dunia luar (HTTP request) dan logika internal aplikasi (model dan database). Ia memastikan bahwa hanya data yang seharusnya diakses yang diberikan dan dalam format yang benar.

## ✨ Fitur Utama

- **Pengambilan Profil Pengguna:** Menyediakan endpoint untuk mengambil data profil pengguna yang sedang terautentikasi.
- **Integrasi dengan Middleware:** Mengandalkan `authMiddleware` untuk menyediakan data pengguna melalui _context_, sehingga tidak perlu lagi melakukan query ke database.
- **Penanganan Error yang Aman:** Memiliki mekanisme pengecekan untuk kasus di mana data pengguna tidak tersedia dalam _context_ atau tidak valid, mencegah server dari _crash_.
- **Response JSON yang Bersih:** Mengembalikan data pengguna dalam format JSON yang sudah disesuaikan, menyembunyikan field sensitif seperti password.

---

## 🔄 Alur Data: Permintaan Profil Pengguna

Untuk memahami bagaimana controller ini bekerja, mari kita ikuti alur data saat seorang pengguna yang sudah login meminta profilnya. Diagram berikut menggambarkan interaksi antar komponen:

```mermaid
sequenceDiagram
    participant Client as Frontend (Client)
    participant Middleware as authMiddleware
    participant Controller as usersController
    participant DB as Database

    Client->>Middleware: GET /api/dashboard/ (dengan Token JWT)
    Middleware->>DB: Validasi Token & Ambil data User
    DB-->>Middleware: Kembalikan data User
    Middleware->>Middleware: Set data User ke Gin Context (c.Set("user", userData))
    Middleware->>Controller: Lanjutkan request ke handler berikutnya
    Controller->>Controller: Ambil data dari Context (c.Get("user"))
    Controller->>Controller: Lakukan *type assertion* ke model.User
    Controller->>Client: Kembalikan response JSON (id, username, email, role)
```

---

## 📡 Spesifikasi API

Controller ini mendefinisikan satu endpoint utama untuk mengambil profil pengguna.

| Atribut                       | Deskripsi                                                                                               |
| :---------------------------- | :------------------------------------------------------------------------------------------------------ |
| **Endpoint**                  | `/api/dashboard/`                                                                                       |
| **Method**                    | `GET`                                                                                                   |
| **Authentication**            | Wajib (Header `Authorization: Bearer <token>`)                                                          |
| **Request Body**              | Tidak ada                                                                                               |
| **Success Response (200 OK)** | `json { "id": 1, "username": "Admin", "email": "admin@example.com", "role": "admin" } `                 |
| **Error Response (500)**      | `json { "error": "Data user tidak ditemukan" } ` atau `json { "error": "Tipe data user tidak valid" } ` |

---

## 🔍 Bedah Kode & Analisis Fungsi

Mari kita bedah satu-satunya fungsi dalam file ini untuk memahami cara kerjanya secara mendalam.

### 1. Fungsi `GetUserProfile`

Fungsi ini adalah _handler_ yang menangani permintaan untuk mendapatkan profil pengguna.

```go
func GetUserProfile(c *gin.Context) {
```

- `func GetUserProfile(c *gin.Context)`: Ini adalah deklarasi fungsi.
  - `GetUserProfile`: Nama fungsi yang menjelaskan tujuannya.
  - `c *gin.Context`: Parameter ini adalah kunci dari Gin Framework. `*gin.Context` adalah sebuah objek yang membawa semua informasi tentang _request_ yang sedang berlangsung, seperti parameter, header, body, dan juga tempat kita menyimpan data selama siklus hidup _request_.

---

### 2. Mengambil Data Pengguna dari Context

```go
	userData, exists := c.Get("user")
	if !exists {
		log.Printf("Error: Data user tidak ditemukan")
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Data user tidak ditemukan"})
		return
	}
```

- **Logika:** Kode ini mencoba mengambil data yang telah disimpan oleh `authMiddleware` ke dalam _context_ dengan kunci `"user"`.
- `userData, exists := c.Get("user")`: `c.Get` mengembalikan dua nilai: data itu sendiri (`userData`) dan sebuah boolean (`exists`) yang menunjukkan apakah kunci `"user"` benar-benar ada di dalam _context_.
- `if !exists`: Ini adalah pengecekan kesalahan. Jika `exists` bernilai `false`, berarti ada sesuatu yang salah; mungkin middleware tidak berjalan atau gagal menyimpan data. Kita akan mengirimkan _response_ error `500 Internal Server Error` dan menghentikan eksekusi fungsi dengan `return`.

---

### 3. Melakukan _Type Assertion_

```go
	user, ok := userData.(models.User)
	if !ok {
		log.Printf("Error: Tipe data user tidak valid")
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Tipe data user tidak valid"})
		return
	}
```

- **Logika:** Data yang diambil dari `c.Get` bertipe `interface{}`, yang artinya bisa berupa tipe apa saja. Kita perlu memastikan bahwa data ini benar-benar bertipe `models.User` sebelum kita bisa mengakses field-fieldnya seperti `user.ID` atau `user.Name`. Proses ini disebut _type assertion_.
- `user, ok := userData.(models.User)`: Ini adalah sintaks _type assertion_ yang aman di Go.
  - `userData.(models.User)`: mencoba mengkonversi `userData` ke tipe `models.User`.
  - Jika berhasil, nilainya akan disimpan di variabel `user` dan `ok` akan bernilai `true`.
  - Jika gagal (misalnya, `userData` ternyata bertipe `string`), maka `ok` akan bernilai `false`.
- `if !ok`: Jika konversi gagal, kita kirimkan _response_ error `500` dan hentikan fungsi. Ini mencegah _panic_ atau _crash_ jika terjadi ketidakcocokan tipe data yang tidak terduga.

---

### 4. Mengirimkan Response

```go
	c.JSON(http.StatusOK, gin.H{
		"id":       user.ID,
		"username": user.Name,
		"email":    user.Email,
		"role":     user.Role,
	})
}
```

- **Logika:** Jika semua pengecekan berhasil, kita siap mengirimkan data profil pengguna kembali ke _frontend_.
- `c.JSON(http.StatusOK, ...)`: Fungsi ini dari Gin akan membuat sebuah _response HTTP_ dengan status `200 OK` dan body berupa JSON.
- `gin.H{ ... }`: Ini adalah cara singkat untuk membuat sebuah _map_ (seperti dictionary atau object) di Gin. Kita memilih field-field spesifik dari objek `user` yang ingin kita kirimkan (ID, Name, Email, Role) dan menyembunyikan yang lain seperti `Password`. Ini adalah praktik keamanan yang sangat penting.

---

## 📄 Kode Lengkap (Full Code)

Berikut adalah kode sumber lengkap dari file `backend/controllers/usersController.go`.

```go
package controllers

import (
	"arsip-digital/backend/models"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetUserProfile menangani endpoint /api/dashboard/
// Mengambil user_id dan role dari konteks Gin yang disetel oleh AuthMiddleware
func GetUserProfile(c *gin.Context) {
	userData, exists := c.Get("user")
	if !exists {
		log.Printf("Error: Data user tidak ditemukan")
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Data user tidak ditemukan"})
		return
	}

	user, ok := userData.(models.User)
	if !ok {
		log.Printf("Error: Tipe data user tidak valid")
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Tipe data user tidak valid"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"id":       user.ID,
		"username": user.Name,
		"email":    user.Email,
		"role":     user.Role,
	})
}
```

---
