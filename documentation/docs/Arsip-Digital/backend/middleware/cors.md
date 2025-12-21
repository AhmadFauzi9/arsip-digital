---
sidebar_position: 6
title: "Middleware: CORS Handler"
sidebar_label: cors.go
description: "Mekanisme Cross-Origin Resource Sharing (CORS) untuk mengizinkan komunikasi antara Frontend (Next.js) dan Backend (Go)."
---

# Middleware CORS (Izin Lintas Origin)

<Highlight color="#1a846dff">**Lokasi File:** `backend/middleware/cors.go`</Highlight>

## 1. Pengantar Konsep: Analogi “Petugas Imigrasi”

Dalam pengembangan aplikasi web modern, **Frontend** (Next.js) umumnya berjalan pada port `3000`, sedangkan **Backend** (Go dengan Gin) berjalan pada port `8080`.  
Meskipun berada pada satu mesin yang sama, browser menganggap perbedaan port tersebut sebagai **origin yang berbeda**.

Secara bawaan, browser akan **memblokir komunikasi lintas origin** demi alasan keamanan. Akibatnya, permintaan (request) dari Frontend ke Backend akan ditolak.

Di sinilah **CORS Middleware** berperan sebagai **“Petugas Imigrasi”**.  
Middleware ini bertugas memberikan izin (melalui HTTP header tertentu) agar browser memperbolehkan permintaan dari Frontend untuk diproses oleh Backend.

Tanpa CORS middleware, browser biasanya akan menampilkan pesan kesalahan berikut:

> _Access to fetch has been blocked by CORS policy_

---

## 2. Visualisasi Alur Proses (Flowchart)

Diagram berikut menggambarkan alur kerja middleware dalam menangani:

- **Preflight Request** (`OPTIONS`)
- **Request utama** (`GET`, `POST`, `PUT`, dan lainnya)

```mermaid
flowchart TD
    A[Frontend Next.js] -->|Mengirim Request| B{Cek Method};
    B -- OPTIONS --> C[CORS Middleware];
    B -- GET/POST/PUT --> C;

    subgraph Logika Middleware
        C --> D{Header Origin Ada?};
        D -- Ya --> E[Set Access-Control-Allow-Origin sesuai Origin];
        D -- Tidak --> F[Set Access-Control-Allow-Origin = *];
        E --> G[Set Allow-Methods & Allow-Headers];
        F --> G;
        G --> H{Method == OPTIONS?};
        H -- Ya (Preflight) --> I[Hentikan Proses: 204 No Content];
        H -- Tidak --> J[Lanjut ke Controller];
    end

    I -->|Izin Diberikan| A;
    J -->|Proses Data| K[Logika Backend];
```

---

## 3. Pembahasan Kode: Langkah demi Langkah

### A. Menangani Header Origin

Potongan kode berikut digunakan untuk memeriksa **asal permintaan (Origin)**.

**Logika yang digunakan:**

- Jika header `Origin` tersedia (misalnya `http://localhost:3000`), maka origin tersebut diizinkan secara spesifik.
- Jika tidak ada header `Origin`, maka semua origin diizinkan (`*`).

Header `Vary: Origin` digunakan agar browser mengetahui bahwa respons dapat berbeda tergantung pada origin peminta.

```go
origin := c.Request.Header.Get("Origin")

if origin != "" {
    c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
    c.Writer.Header().Set("Vary", "Origin")
} else {
    c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
}
```

---

### B. Mengatur Metode dan Header yang Diizinkan

Pada bagian ini, middleware secara eksplisit memberitahu browser:

- **Metode HTTP** apa saja yang diperbolehkan
- **Header** apa saja yang boleh disertakan dalam request

Termasuk di dalamnya header `Authorization` yang umumnya digunakan untuk token autentikasi.

```go
c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
c.Writer.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
c.Writer.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-CSRF-Token, X-Requested-With")
```

---

### C. Menangani Preflight Request (OPTIONS)

Sebelum mengirim request utama seperti `POST` atau `PUT`, browser biasanya mengirim **preflight request** dengan metode `OPTIONS`.

Tujuan request ini adalah untuk menanyakan apakah server mengizinkan permintaan tersebut.

Middleware akan:

- Merespons dengan status `204 No Content`
- Menghentikan proses agar request tidak diteruskan ke controller

```go
if c.Request.Method == http.MethodOptions {
    c.AbortWithStatus(http.StatusNoContent)
    return
}

c.Next() // Lanjut ke proses berikutnya jika bukan OPTIONS
```

---

## 📝 Referensi Kode Lengkap

Salin dan gunakan kode berikut sebagai isi file `backend/middleware/cors.go`.

```go title="backend/middleware/cors.go"
package middleware

import (
	"net/http"
	"github.com/gin-gonic/gin"
)

func CORS() gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")

		if origin != "" {
			c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
			c.Writer.Header().Set("Vary", "Origin")
		} else {
			c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		}

		c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-CSRF-Token, X-Requested-With")

		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}

		c.Next()
	}
}
```

---
