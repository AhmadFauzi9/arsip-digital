---
sidebar_position: 7
title: "Middleware: Authentication"
sidebar_label: authMiddleware.go
description: "Sistem keamanan utama: Validasi JWT Token dan verifikasi pengguna aktif melalui Database."
---

# Authentication Middleware (Satpam Identitas)

<Highlight color="#1a846dff">**Lokasi File:** `backend/middleware/authMiddleware.go`</Highlight>

## 1. Pengantar Konsep: Analogi “Pos Pemeriksaan Identitas”

Authentication Middleware merupakan **lapisan keamanan utama** dalam sistem Arsip Digital.  
Setiap request yang masuk **wajib melewati pos pemeriksaan ini** sebelum diizinkan mengakses controller.

Middleware ini menjalankan tiga pemeriksaan utama:

1. **Pemeriksaan Identitas**  
   Apakah pengguna membawa **kartu identitas** berupa JWT Token?

2. **Keaslian Identitas**  
   Apakah token tersebut benar-benar dikeluarkan oleh server ini?  
   (Validasi signature dan masa berlaku token)

3. **Verifikasi Data Nyata**  
   Apakah pemilik token tersebut **masih terdaftar dan aktif di database**?

Dengan pendekatan ini, middleware bertindak layaknya **satpam gedung berlapis**:  
tidak hanya memeriksa kartu, tetapi juga mencocokkannya langsung dengan data pusat.

### Fleksibilitas Akses (Fitur Penting)

Middleware ini mendukung **dua sumber token**:

- **Header Authorization** → standar utama aplikasi web
- **Query Parameter (`?auth=`)** → cadangan, sangat berguna untuk:
  - Download file langsung
  - Membuka PDF di tab baru browser
  - Akses dari viewer yang tidak mendukung custom header

---

## 2. Visualisasi Alur Proses (Sequence Diagram)

Diagram berikut menunjukkan alur autentikasi dari awal request hingga controller.

```mermaid
sequenceDiagram
    participant Client as Client / Browser
    participant Auth as Auth Middleware
    participant DB as Database
    participant Ctrl as Controller

    Client->>Auth: Request API (Header / Query Param)

    Note over Auth: 1. Pemeriksaan Token
    alt Token Tidak Ada
        Auth-->>Client: 401 Unauthorized
    end

    Note over Auth: 2. Validasi JWT
    Auth->>Auth: Parse Token & Validasi Signature
    alt Token Tidak Valid / Expired
        Auth-->>Client: 401 Unauthorized
    end

    Note over Auth: 3. Verifikasi Database
    Auth->>DB: Cari User (db.First)
    alt User Tidak Ditemukan
        Auth-->>Client: 401 Unauthorized
    else User Valid
        DB-->>Auth: Data User
    end

    Note over Auth: 4. Set Context
    Auth->>Ctrl: c.Next()
```

---

## 3. Pembahasan Kode: Langkah demi Langkah

### A. Strategi Pengambilan Token

Middleware ini dirancang **adaptif** dengan mencari token dari dua sumber.

#### 1. Authorization Header (Utama)

Digunakan pada hampir semua request API standar.

```go
authHeader := c.GetHeader("Authorization")
```

#### 2. Query Parameter (Cadangan)

Jika header kosong, middleware akan mencari token dari query parameter `auth`.

Contoh penggunaan:

```
/api/download/ijazah?id=123&auth=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

```go
if authHeader == "" {
    tokenQuery := c.Query("auth")
    if tokenQuery != "" {
        authHeader = "Bearer " + tokenQuery
    }
}
```

Pendekatan ini memungkinkan sistem tetap aman **tanpa mengorbankan usability**.

---

### B. Validasi Token dan Parsing User ID

Token JWT divalidasi menggunakan:

- **JWT_SECRET**
- **Metode HMAC**
- **Pemeriksaan masa berlaku (expiry)**

Setelah token dinyatakan valid, middleware mengambil `user_id` dari dalam claims.

Parsing dilakukan secara **defensif** untuk mengantisipasi berbagai tipe data angka dari JSON.

```go
var parsedUserID uint = 0
userIDClaim := claims["user_id"]

if idFloat, ok := userIDClaim.(float64); ok {
    parsedUserID = uint(idFloat)
}
// Penanganan tipe data lain dilakukan secara berlapis
```

Pendekatan ini mencegah error runtime akibat perbedaan tipe data.

---

### C. Verifikasi Pengguna ke Database (Real-time)

Middleware **tidak sepenuhnya mempercayai token**.  
Sebagai langkah keamanan tambahan, sistem akan melakukan pengecekan langsung ke database.

```go
var user models.User
if err := db.First(&user, parsedUserID).Error; err != nil {
    c.AbortWithStatusJSON(
        http.StatusUnauthorized,
        gin.H{"error": "User tidak ditemukan di database."},
    )
    return
}
```

#### Alasan Keamanan Penting

- Jika user **dihapus** oleh admin
- Jika role user **diubah**
- Jika akun **dinonaktifkan**

Maka akses akan **langsung ditolak**, meskipun token belum kedaluwarsa.

---

### D. Penyimpanan Data ke Context

Setelah semua validasi berhasil, data user disimpan ke dalam `gin.Context`.

Hal ini memudahkan controller berikutnya karena:

- Tidak perlu query database ulang
- Data user siap pakai

```go
c.Set("user_id", parsedUserID)
c.Set("user", user)
c.Set("role", user.Role)
c.Next()
```

Controller selanjutnya cukup menggunakan:

```go
user := c.MustGet("user").(models.User)
```

---

## Kesimpulan

Authentication Middleware berfungsi sebagai:

- **Gerbang keamanan utama**
- **Validator identitas pengguna**
- **Penjaga konsistensi data akses**

Dengan kombinasi **JWT + verifikasi database real-time**, sistem menjadi:

- Lebih aman
- Lebih fleksibel
- Lebih mudah dirawat

---

## 📝 Referensi Kode Lengkap

Salin dan gunakan kode berikut sebagai isi file `backend/middleware/authMiddleware.go`.

```go title="backend/middleware/authMiddleware.go"
package middleware

import (
	"fmt"
	"net/http"
	"strings"
	"arsip-digital/backend/config"
	"arsip-digital/backend/models"
	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		jwtSecret := config.GetEnv("JWT_SECRET", "")
		if jwtSecret == "" {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Konfigurasi JWT_SECRET tidak ditemukan."})
			return
		}

		db := config.DB
		authHeader := c.GetHeader("Authorization")

		if authHeader == "" {
			tokenQuery := c.Query("auth")
			if tokenQuery != "" {
				authHeader = "Bearer " + tokenQuery
			}
		}

		if authHeader == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Token otorisasi tidak ditemukan."})
			return
		}

		if !strings.HasPrefix(authHeader, "Bearer ") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Format token salah. Gunakan 'Bearer <token>'."})
			return
		}

		tokenString := strings.TrimPrefix(authHeader, "Bearer ")

		token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
			if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, fmt.Errorf("metode signing tidak valid: %v", token.Header["alg"])
			}
			return []byte(jwtSecret), nil
		})

		if err != nil || !token.Valid {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Token tidak valid atau kadaluarsa."})
			return
		}

		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Klaim token rusak."})
			return
		}

		var parsedUserID uint = 0
		userIDClaim := claims["user_id"]

		if idFloat, ok := userIDClaim.(float64); ok {
			parsedUserID = uint(idFloat)
		} else if idInt, ok := userIDClaim.(int); ok {
			parsedUserID = uint(idInt)
		} else if idInt64, ok := userIDClaim.(int64); ok {
			parsedUserID = uint(idInt64)
		}

		var user models.User
		if err := db.First(&user, parsedUserID).Error; err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "User tidak ditemukan di database."})
			return
		}

		c.Set("user_id", parsedUserID)
		c.Set("user", user)
		c.Set("role", user.Role)

		c.Next()
	}
}

```

---
