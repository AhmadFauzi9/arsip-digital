---
sidebar_position: 2
title: Routing Autentikasi & Otorisasi API
sidebar_label: authRoutes.go
---

# 🔐 Routing Autentikasi & Otorisasi Backend

<Highlight color="#1a846dff">**File Path:** `backend/routes/authRoutes.go`</Highlight>

## Gambaran Umum

File `authRoutes.go` berperan sebagai **pos satpam utama** dalam sistem Arsip Digital.  
Seluruh permintaan (_request_) dari pengguna **masuk melalui pintu ini** sebelum diarahkan ke _controller_ yang sesuai.

Secara konseptual, file ini **tidak memproses data**, melainkan:

- Menentukan **siapa boleh masuk**
- Menentukan **jalur mana yang boleh dilewati**
- Menentukan **izin akses berdasarkan peran (role)**

---

## Alur Besar Perjalanan Request

1. Pengguna melakukan aksi dari **Frontend (Next.js)**
2. Request dikirim ke endpoint `/api/...`
3. **Router (`authRoutes.go`) memeriksa:**
   - Apakah route bersifat publik?
   - Apakah membutuhkan login?
   - Apakah membutuhkan peran tertentu?
4. Jika lolos, request diteruskan ke **Controller**
5. Controller memproses logika & database

---

## Diagram Alur (Sequence)

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant FE as Frontend (Next.js)
    participant R as Router (authRoutes.go)
    participant M as Middleware
    participant C as Controller

    U->>FE: Klik / Submit Form
    FE->>R: HTTP Request (/api/...)
    R->>M: AuthMiddleware (cek token)
    M-->>R: Token valid
    R->>M: RequireRoles (cek role)
    M-->>R: Role valid
    R->>C: Panggil Controller
    C-->>FE: JSON Response
```

---

## Struktur Besar Routing

Secara hierarki, routing dibagi menjadi 3 zona keamanan:

```text
/api
├── PUBLIC (Tanpa Login)
├── PROTECTED (Login Wajib)
└── ADMIN ZONE (Admin & Superuser)
```

> **Analogi dunia nyata:**\
> Public → Lobi Gedung\
> Protected → Ruang Pegawai (perlu kartu akses)\
> Admin Zone → Ruang Arsip Rahasia (izin khusus)

---

### 1. Public Routes (Tanpa Login)

**Tujuan**

Digunakan untuk akses awal sebelum pengguna memiliki token.

**Endpoint**
| Method | Endpoint | Controller | Keterangan |
| ------ | --------------- | ---------------------- | ------------------------ |
| POST | `/api/register` | `controllers.Register` | Registrasi pengguna |
| POST | `/api/login` | `controllers.Login` | Login & penerbitan token |

**Potongan Kode**

```go
api.POST("/register", controllers.Register)
api.POST("/login", controllers.Login)
```

**Catatan Keamanan:**

Komentar di kode menandakan bahwa endpoint register idealnya dibatasi jika aplikasi bersifat internal.

---

### 2. Protected Routes (Login Wajib)

Mekanisme

Semua route di zona ini wajib melewati AuthMiddleware.

> **Analogi**:\
> Seperti satpam yang mengecek kartu identitas (JWT Token) di pintu masuk.

**Middleware yang Digunakan**

- AuthMiddleware → Validasi token & identitas pengguna

**Endpoint**
| Method | Endpoint | Controller | Fungsi |
| ------ | ---------------- | ---------------- | ----------------------- |
| GET | `/api/dashboard` | `GetUserProfile` | Profil pengguna sendiri |
**Potongan Kode**

```go
protected := api.Group("/")
protected.Use(middleware.AuthMiddleware())
protected.GET("/dashboard", controllers.GetUserProfile)
```

Endpoint ini krusial agar pengguna tidak logout otomatis setelah login.

---

### 3. Admin & Superuser Zone

**Mekanisme Keamanan Berlapis**

1. AuthMiddleware → Token valid
2. RequireRoles → Role = admin atau superuser

> **Analogi**:\
> Tidak cukup punya kartu pegawai, tetapi juga surat izin khusus.

**Middleware**

```go
adminZone.Use(middleware.RequireRoles("superuser", "admin"))
```

### 4. Kelompok Fungsional di Admin Zone

**A. Settings Sistem**
| Method | Endpoint | Fungsi |
| ------ | --------------- | ------------------ |
| GET | `/api/settings` | Ambil konfigurasi |
| POST | `/api/settings` | Update konfigurasi |

---

**B. Backup & Restore Database**
| Method | Endpoint | Fungsi |
| ------ | ---------------------------- | ---------------- |
| GET | `/dashboard/backup/download` | Unduh backup |
| POST | `/dashboard/backup/restore` | Restore database |

---

**C. Master Data (Kelas & Tahun)**

Digunakan sebagai data referensi utama.

Contoh:

```text
/api/master/kelas
/api/master/tahun
```

Operasi yang tersedia:

- `GET` (List)
- `POST` (Create)
- `PUT` (Update)
- `DELETE` (Delete)

---

**D. Arsip SKL & Ijazah**

Zona ini menangani:

- Upload satuan & batch
- Download file & ZIP
- Soft Delete (Trash)
- Permanent Delete
- Restore arsip

Contoh endpoint:

```text
/api/ijazah/upload
/api/ijazah/trash
/api/ijazah/restore/:id
```

Soft Delete menandakan arsip masih bisa dipulihkan.

---

**E. Berkas Siswa**

Mengelola dokumen tambahan siswa seperti:

- Upload batch / satuan
- Download per kelas
- Restore
- Delete permanen

---

**F. Log & Audit Trail**

Digunakan untuk:

- Audit unggahan
- Riwayat perubahan
- Investigasi kesalahan

Endpoint log tidak memodifikasi arsip utama, hanya metadata.

---

**Inti Peran File `authRoutes.go`**
| Aspek | Peran |
| --------------- | ------------------------- |
| Keamanan | Gerbang utama backend |
| Arsitektur | Memisahkan hak akses |
| Maintainability | Controller tetap bersih |
| Skalabilitas | Mudah menambah role/fitur |

---

## Penutup

`authRoutes.go` adalah tulang punggung keamanan sistem Arsip Digital.\
Kesalahan kecil di file ini dapat membuka akses ilegal ke seluruh sistem.

---

## 📝 Referensi Kode Lengkap

Salin dan gunakan kode berikut sebagai isi file `routes/authRoutes.go`.

```go title="routes/authRoutes.go"
package routes

import (
	"arsip-digital/backend/controllers"
	"arsip-digital/backend/controllers/arsip_ijazahs"
	"arsip-digital/backend/controllers/arsip_skls"
	"arsip-digital/backend/controllers/berkas_siswa"
	"arsip-digital/backend/controllers/logs"
	"arsip-digital/backend/middleware"

	"github.com/gin-gonic/gin"
)

func AuthRoutes(r *gin.Engine) {
	api := r.Group("/api")

	// ==========================================
	// 1. PUBLIC ROUTES (Tanpa Login)
	// ==========================================
	{
		api.POST("/register", controllers.Register)
		api.POST("/login", controllers.Login)
	}

	// ==========================================
	// 2. PROTECTED ROUTES (Login Wajib: Siswa, Guru, Admin, Superuser)
	// ==========================================
	// Semua user yang punya Token valid bisa akses rute di bawah ini.
	protected := api.Group("/")
	protected.Use(middleware.AuthMiddleware())
	{
		// Dashboard User (Profil diri sendiri)
		// Penting: Agar siswa/guru tidak ditendang saat login
		protected.GET("/dashboard", controllers.GetUserProfile)
	}

	// ==========================================
	// 3. ADMIN & SUPERUSER ONLY ROUTES
	// ==========================================
	// Rute di bawah ini HANYA untuk Admin dan Superuser.
	// Guru dan Siswa akan ditolak (403 Forbidden) jika mencoba akses.
	adminZone := protected.Group("/")
	adminZone.Use(middleware.RequireRoles("superuser", "admin"))
	{
		// --- Settings ---
		settings := adminZone.Group("/settings")
		settings.GET("/", controllers.GetSettings)
		settings.POST("/", controllers.UpdateSetting)

		// --- System Dashboard (Backup/Restore) ---
		dashboard := adminZone.Group("/dashboard")
		dashboard.GET("/backup/download", controllers.BackupDatabase)
		dashboard.POST("/backup/restore", controllers.RestoreDatabase)

		// --- Master Data ---
		master := adminZone.Group("/master")
		master.GET("/kelas", controllers.GetAllMasterKelas)
		master.POST("/kelas", controllers.CreateMasterKelas)
		master.PUT("/kelas/:id", controllers.UpdateMasterKelas)
		master.DELETE("/kelas/:id", controllers.DeleteMasterKelas)

		master.GET("/tahun", controllers.GetAllMasterTahun)
		master.POST("/tahun", controllers.CreateMasterTahun)
		master.PUT("/tahun/:id", controllers.UpdateMasterTahun)
		master.DELETE("/tahun/:id", controllers.DeleteMasterTahun)

		// --- Manajemen SKL ---
		skl := adminZone.Group("/skl")
		skl.POST("/upload", arsip_skls.UploadSKL)
		skl.POST("/upload_batch", arsip_skls.UploadBatchSKL)
		skl.POST("/download/batch-zip", arsip_skls.DownloadSKLBatchZip)
		skl.GET("/download/:id", arsip_skls.DownloadSKL)
		skl.GET("/view/:id/:filename", controllers.ViewSKL)
		skl.GET("/list", arsip_skls.GetListSKL)
		skl.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)
		skl.PUT("/update/:id", arsip_skls.UpdateSKL)
		skl.PUT("/update_batch", arsip_skls.UpdateBatchSKL)
		skl.DELETE("/delete/:id", arsip_skls.DeleteSKL)
		skl.DELETE("/permanent/delete/:id", arsip_skls.DeleteSKL)
		skl.POST("/delete/batch", arsip_skls.DeleteSKLBatch)

		// --- Manajemen Ijazah ---
		ijazah := adminZone.Group("/ijazah")
		ijazah.POST("/upload", arsip_ijazahs.UploadSatuanIjazah)
		ijazah.POST("/upload_batch", arsip_ijazahs.UploadIjazahBatch)
		ijazah.POST("/download/batch-zip", arsip_ijazahs.DownloadIjazahBatchZip)
		ijazah.GET("/download/:id", arsip_ijazahs.DownloadIjazah)
		ijazah.GET("/trash", arsip_ijazahs.ListTrashIjazah)
		ijazah.GET("/view/:id/:filename", controllers.ViewIjazah)
		ijazah.PUT("/update/:id", arsip_ijazahs.EditIjazahByAdmin)
		ijazah.PUT("/update/batch", arsip_ijazahs.UpdateBatchIjazah)
		ijazah.GET("/list", arsip_ijazahs.GetListIjazah)
		ijazah.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)
		ijazah.DELETE("/delete/:id", arsip_ijazahs.SoftDeleteIjazah)
		ijazah.POST("/delete/batch", arsip_ijazahs.SoftDeleteBatchIjazah)
		ijazah.DELETE("/delete/permanent/:id", arsip_ijazahs.PermanentDeleteIjazah)
		ijazah.DELETE("/delete/permanent/batch", arsip_ijazahs.PermanentDeleteIjazahBatch)
		ijazah.PUT("/restore/:id", arsip_ijazahs.RestoreIjazah)
		ijazah.PUT("/restore/batch", arsip_ijazahs.RestoreIjazahBatch)

		// --- Manajemen Berkas Siswa ---
		berkas := adminZone.Group("/berkas_siswa")
		berkas.POST("/upload_batch", berkas_siswa.UploadBatchBerkasSiswa)
		berkas.POST("/upload_satuan", berkas_siswa.UploadSatuanBerkasSiswa)
		berkas.POST("/upload_satuan/:id", berkas_siswa.UploadSatuanBerkasSiswa)
		berkas.POST("/download/zip-by-class", berkas_siswa.DownloadBerkasSiswaByClass)
		berkas.GET("/list", berkas_siswa.GetListBerkasSiswa)
		berkas.GET("/trash", berkas_siswa.ListTrashBerkasSiswa)
		berkas.GET("/download/:id/:type", berkas_siswa.ViewBerkasSiswa)
		berkas.GET("/download/:id/:type/:filename", berkas_siswa.ViewBerkasSiswa)
		berkas.GET("/view/:id/:type", berkas_siswa.ViewBerkasSiswa)
		berkas.GET("/view/:id/:type/:filename", berkas_siswa.ViewBerkasSiswa)
		berkas.PUT("/update/:id", berkas_siswa.UpdateBerkasSiswa)
		berkas.PUT("/restore/:id", berkas_siswa.RestoreBerkasSiswa)
		berkas.DELETE("/delete/:id/:file_type", berkas_siswa.SoftDeleteSingleFileBerkasSiswa)
		berkas.DELETE("/permanent-delete/:id/:file_type", berkas_siswa.PermanentDeleteSingleFileBerkasSiswa)
		berkas.DELETE("/delete/:id", berkas_siswa.SoftDeleteBerkasSiswa)
		berkas.DELETE("/permanent-delete/:id", berkas_siswa.PermanentDeleteBerkasSiswa)
		berkas.DELETE("/delete-by-class", berkas_siswa.SoftDeleteBerkasSiswaByClass)
		berkas.DELETE("/delete-permanent-by-class", berkas_siswa.DeletePermanentBerkasSiswaByClass)
		berkas.GET("/status/:job_id", controllers.GetUploadStatus)

		// --- Logs ---
		logUpload := adminZone.Group("/log_uploaded")
		logUpload.GET("/log_ijazahs/list", logs.GetListLogUploadedIjazah)
		logUpload.GET("/log_skls/list", logs.GetListLogUploadedSKL)
		logUpload.DELETE("/log_ijazahs/delete/:id", logs.DeleteLogUploadedIjazah)
		logUpload.DELETE("/log_skls/delete/:id", logs.DeleteLogUploadedSKL)
		logUpload.POST("/log_ijazahs/delete/batch", logs.DeleteLogUploadedBatchFileIjazah)
		logUpload.POST("/log_skls/delete/batch", logs.DeleteLogUploadedBatchFileSKL)
		logUpload.GET("/log_batch_ijazahs/list", logs.GetLogUploadedBatchIjazah)
		logUpload.GET("/log_batch_skls/list", logs.GetLogUploadedBatchSKL)
		logUpload.DELETE("/log_batch_ijazahs/delete/:id", logs.DeleteLogUploadedBatchIjazah)
		logUpload.DELETE("/log_batch_skls/delete/:id", logs.DeleteLogUploadedBatchSKL)
		logUpload.POST("/log_batch_ijazahs/delete/batch", logs.BatchDeleteLogUploadedBatchIjazah)
		logUpload.POST("/log_batch_skls/delete/batch", logs.BatchDeleteLogUploadedBatchSKL)

		logPerubahanIjazah := adminZone.Group("/log_perubahan_ijazah")
		logPerubahanIjazah.GET("/list", logs.GetLogPerubahanIjazah)
		logPerubahanIjazah.POST("/delete/batch", logs.BatchDeleteLogPerubahanIjazah)
	}
}
```

---
