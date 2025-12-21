---
sidebar_position: 8
title: "Middleware: Role Access Control"
sidebar_label: roleMiddleware.go
description: "Membatasi akses fitur berdasarkan peran pengguna (Siswa, Guru, Admin, Superuser)."
---

# Role Middleware (Akses Ruangan Khusus)

<Highlight color="#1a846dff">**Lokasi File:** `backend/middleware/roleMiddleware.go`</Highlight>

## 1. Pengantar Konsep: Analogi “Kunci Master vs Kunci Biasa”

Setelah identitas pengguna berhasil diverifikasi oleh **AuthMiddleware**, sistem masih perlu menjawab satu pertanyaan penting:

> **“Apakah pengguna ini berhak mengakses fitur atau ruangan ini?”**

Di sinilah **Role Middleware** berperan sebagai **penjaga akses ruangan khusus**.

Contoh sederhana:

- **Siswa** hanya boleh mengakses fitur _Lihat Data_.
- **Guru** boleh mengakses fitur _Input Nilai_.
- **Admin** dan **Superuser** memiliki akses lebih luas, termasuk manajemen data.

Middleware ini menggunakan konsep **kunci akses**:

- **Kunci biasa** → hanya membuka ruangan tertentu
- **Kunci master** → membuka beberapa ruangan sekaligus

Fungsi `RequireRoles` dirancang fleksibel, sehingga satu endpoint dapat diakses oleh **lebih dari satu role**.

Contoh:

```go
RequireRoles("admin", "superuser")
```

Artinya, fitur tersebut dapat diakses oleh **Admin maupun Superuser**, tetapi ditolak untuk role lainnya.

---

## 2. Visualisasi Alur Proses (Flowchart)

Diagram berikut menunjukkan bagaimana Role Middleware bekerja setelah AuthMiddleware.

```mermaid
flowchart TD
    A[Request Masuk] --> B[Auth Middleware Lolos];
    B --> C{Ambil Role dari Context};
    C --> D[Role Middleware];

    subgraph Pengecekan Hak Akses
        D --> E{Role Termasuk Daftar Izin?};
        E -- Ya --> F[Lanjut ke Controller];
        E -- Tidak --> G[Abort 403 Forbidden];
    end

    F --> H[Controller Eksekusi];
    G --> I[Respon Error JSON];
```

---

## 3. Pembahasan Kode: Langkah demi Langkah

### A. Parameter Variadic (`...string`)

Fungsi `RequireRoles` menggunakan **parameter variadic**, yang berarti dapat menerima **jumlah role berapa pun**.

Hal ini membuat middleware sangat fleksibel dan mudah digunakan pada berbagai route.

```go
func RequireRoles(allowedRoles ...string) gin.HandlerFunc {
    return func(c *gin.Context) {
        // logika middleware
    }
}
```

Contoh penerapan pada route:

```go
router.GET("/admin/data", RequireRoles("admin", "superuser"), handler)
```

---

### B. Mengambil Role dari Context

Role Middleware **tidak membaca token JWT lagi**.  
Sebaliknya, ia bergantung sepenuhnya pada **AuthMiddleware** yang sudah lebih dulu berjalan.

Role pengguna diambil dari `gin.Context`.

```go
userRole, exists := c.Get("role")
if !exists {
    // Safety check: AuthMiddleware belum dipasang
    c.AbortWithStatusJSON(
        http.StatusUnauthorized,
        gin.H{"error": "Role pengguna tidak terdeteksi."},
    )
    return
}
```

Langkah ini juga berfungsi sebagai **pengaman tambahan**, memastikan urutan middleware sudah benar.

---

### C. Proses Validasi Role

Logika inti middleware adalah **pencocokan role pengguna** dengan daftar role yang diizinkan.

Middleware akan melakukan perulangan (loop) terhadap `allowedRoles`.  
Jika salah satu role cocok, maka akses diberikan.

```go
isAllowed := false
roleStr := userRole.(string)

for _, allowed := range allowedRoles {
    if roleStr == allowed {
        isAllowed = true
        break
    }
}
```

Pendekatan ini sederhana, jelas, dan mudah diperluas.

---

### D. Penolakan Akses: HTTP 403 Forbidden

Jika role pengguna **tidak termasuk** dalam daftar yang diizinkan, middleware akan menghentikan proses dengan status **403 Forbidden**.

```go
if !isAllowed {
    c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
        "error":   "Akses ditolak",
        "message": fmt.Sprintf("Role '%s' tidak memiliki izin untuk mengakses fitur ini.", roleStr),
    })
    return
}
```

Perlu diperhatikan perbedaan penting berikut:

- **401 Unauthorized**  
  → _“Saya tidak tahu siapa Anda.”_ (Belum login atau token tidak valid)

- **403 Forbidden**  
  → _“Saya tahu siapa Anda, tetapi Anda tidak memiliki izin.”_ (Role tidak sesuai)

---

## Kesimpulan

Role Middleware berfungsi sebagai:

- **Penyaring hak akses fitur**
- **Pelindung endpoint sensitif**
- **Pelengkap AuthMiddleware**

Dengan memisahkan **autentikasi (siapa Anda)** dan **otorisasi (boleh ke mana)**, struktur keamanan sistem menjadi:

- Lebih jelas
- Lebih aman
- Lebih mudah dirawat

---

## 📝 Referensi Kode Lengkap

Salin dan gunakan kode berikut sebagai isi file `backend/middleware/roleMiddleware.go`.

```go title="backend/middleware/roleMiddleware.go"
package middleware

import (
	"fmt"
	"net/http"
	"github.com/gin-gonic/gin"
)

func RequireRoles(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		userRole, exists := c.Get("role")
		if !exists {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Role user tidak terdeteksi."})
			return
		}

		roleStr := userRole.(string)

		isAllowed := false
		for _, allowed := range allowedRoles {
			if roleStr == allowed {
				isAllowed = true
				break
			}
		}

		if !isAllowed {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error":   "Akses Ditolak: Anda tidak memiliki izin untuk fitur ini.",
				"message": fmt.Sprintf("Role Anda '%s' tidak diizinkan.", roleStr),
			})
			return
		}

		c.Next()
	}
}
```

---
