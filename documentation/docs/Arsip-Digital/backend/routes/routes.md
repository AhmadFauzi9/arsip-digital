---
sidebar_position: 10
title: Routing Publik & Gerbang Awal Backend
sidebar_label: routes.go
slug: Arsip-Digital/backend/routes/routes
---

# 🧭 Routing Publik & Gerbang Awal Backend

<Highlight>**File Path:** `backend/routes/routes.go`</Highlight>

## Gambaran Umum

File `routes.go` adalah **lapisan routing paling awal** yang diakses setelah server Gin aktif.  
Seluruh request **pertama kali disaring di sini** sebelum diarahkan ke routing yang lebih spesifik seperti `authRoutes.go`.

> **Analogi:**  
> Jika `main.go` adalah **gerbang gedung**,  
> maka `routes.go` adalah **meja informasi di lobi**:
>
> - Pengunjung boleh mengambil brosur (aset statis)
> - Pengunjung bisa mengecek apakah gedung benar-benar buka
> - Tidak ada pemeriksaan identitas atau izin masuk

---

## Tanggung Jawab Utama `routes.go`

File ini **sengaja dibuat sangat minimal** dan **tidak boleh berkembang menjadi kompleks**.

Perannya dibatasi hanya untuk:

- Menyajikan **aset statis**
- Menyediakan **endpoint health check**
- Menjadi **gerbang awal request publik**

File ini **tidak boleh**:

- Menangani autentikasi
- Memanggil controller bisnis
- Mengatur role atau izin
- Mengandung logika aplikasi

---

## Posisi dalam Alur Backend

Urutan eksekusi saat backend menerima request:

1. `main.go` membuat instance Gin
2. Middleware global (misalnya CORS) dipasang
3. **`PublicRoutes(r)` dipanggil**
4. Gin mencocokkan request dengan route publik
5. Jika tidak cocok → dilanjutkan ke `AuthRoutes`

---

## Diagram Alur Routing Publik

```mermaid
flowchart LR
    A[Client / Browser] --> B[Gin Engine]
    B --> C{PublicRoutes?}
    C -- Ya --> D[Aset Statis / Health Check]
    C -- Tidak --> E[AuthRoutes]
    D --> F[Response ke Client]
```

---

## Penyajian Aset Statis

### Potongan Kode

```go
r.Static("/js", "../frontend/js")
r.Static("/css", "../frontend/css")
r.Static("/assets", "../frontend/assets")
r.Static("/templates", "../frontend/templates")
```

### Fungsi Teknis

Gin berperan sebagai **file server ringan** untuk path tertentu, sehingga:

- Browser dapat mengakses file `.js`
- Browser dapat memuat file `.css`
- Ikon, gambar, dan aset visual tersedia tanpa login
- Template HTML (jika masih ada) tetap dapat diakses

### Visual (Pengguna)

Pengguna **tidak melihat API**, melainkan:

- Tampilan halaman yang rapi
- Style CSS termuat normal
- Ikon dan gambar muncul

### Logika (Server)

- Gin langsung mengambil file dari filesystem
- Tidak ada middleware autentikasi
- Tidak ada interaksi database

> **Analogi:**
> Rak brosur di lobi — siapa pun boleh mengambil tanpa bertanya ke petugas.

### Catatan Arsitektural Penting

Dalam arsitektur modern berbasis **Next.js**:

- Static asset **idealnya disajikan oleh frontend**
- Backend sebaiknya fokus sebagai **API Provider**

Keberadaan `r.Static` di sini menandakan:

- Dukungan aset lama
- Kebutuhan debugging
- Transisi arsitektur yang bertahap (bukan kesalahan)

---

## Endpoint Root (`/`) – Health Check

### Potongan Kode

```go
r.GET("/", func(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Backend API aktif"})
})
```

### Tujuan

Endpoint ini **bukan halaman aplikasi**, melainkan:

- Penanda bahwa backend hidup
- Digunakan untuk:

  - Health check
  - Monitoring server
  - Validasi koneksi frontend ↔ backend

### Response

```json
{
  "message": "Backend API aktif"
}
```

> **Analogi:**
> Lampu indikator hijau di pintu gedung:
> “Gedung buka dan siap melayani.”

---

## Batas Tanggung Jawab `routes.go`

| Aspek                | Status   |
| -------------------- | -------- |
| Autentikasi          | ❌ Tidak |
| Validasi Role        | ❌ Tidak |
| Logika Bisnis        | ❌ Tidak |
| Aset Statis          | ✅ Ya    |
| Health Check         | ✅ Ya    |
| Gerbang Awal Request | ✅ Ya    |

---

## Hubungan dengan File Lain

- Dipanggil oleh: `backend/main.go`
- Dilanjutkan oleh: `backend/routes/authRoutes.go`
- Tidak bergantung pada controller apa pun

> Artinya, `routes.go` adalah **lapisan transisi**, bukan tujuan akhir request.

---

## Kesimpulan

- `routes.go` adalah **filter pertama request publik**
- Menjaga backend tetap terstruktur dan bersih
- Mencegah pencampuran:

  - aset statis
  - autentikasi
  - logika bisnis

Tanpa file ini:

- Health check hilang
- Aset statis tidak terlayani
- Alur routing menjadi kabur

---

## 📝 Referensi Kode Lengkap

Salin dan gunakan kode berikut sebagai isi file `backend/routes/routes.go`

```go title="backend/routes/routes.go"
package routes

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// PublicRoutes mengatur semua route publik dan statis
func PublicRoutes(r *gin.Engine) {

	// Static untuk JS, CSS, dan asset
	r.Static("/js", "../frontend/js")
	r.Static("/css", "../frontend/css")
	r.Static("/assets", "../frontend/assets")
	r.Static("/templates", "../frontend/templates")

	// Health check backend
	r.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "Backend API aktif"})
	})
}
```

---
