---
sidebar_position: 11
title: Routing Autentikasi & Otorisasi API
sidebar_label: authRoutes.go
---

# 🔐 Routing Autentikasi & Otorisasi Backend

<Highlight>**File Path:** `backend/routes/authRoutes.go`</Highlight>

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

Secara hierarki, routing dibagi menjadi 5 zona keamanan:

```text
/api
├── LEVEL 0: PUBLIC (Tanpa Login)
├── LEVEL 1: LOGIN WAJIB (Semua Role)
├── LEVEL 2: ZONA SISWA & DIATASNYA (Future Proof)
├── LEVEL 3: ZONA GURU & STAFF (Guru, Admin, Superuser)
└── LEVEL 4: ZONA ADMIN (Superuser & Admin Only)
```

> **Analogi dunia nyata:**\
> Public → Lobi Gedung\
> Login Wajib → Ruang Penerima Tamu (perlu kartu identitas)\
> Zona Siswa → Ruang Baca Siswa (perlu kartu pelajar)\
> Zona Guru → Ruang Kerja Guru (perlu kartu pegawai)\
> Zona Admin → Ruang Arsip Rahasia (izin khusus)

---

### 1. Level 0: Public Routes (Tanpa Login)

**Tujuan**

Digunakan untuk akses awal sebelum pengguna memiliki token.

**Endpoint**
| Method | Endpoint | Controller | Keterangan |
| ------ | --------------- | ---------------------- | ------------------------ |
| POST | `/api/login` | `controllers.Login` | Login & penerbitan token |

**Potongan Kode**

```go
// LEVEL 0: PUBLIC ROUTES (Tanpa Login)
{
    api.POST("/login", controllers.Login)
}
```

**Catatan Keamanan:**

Endpoint register telah dipindahkan ke zona admin untuk keamanan, hanya admin yang dapat mendaftarkan pengguna baru.

---

### 2. Level 1: Login Wajib (Semua Role)

**Mekanisme**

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
// LEVEL 1: LOGIN WAJIB (Semua Role)
// Middleware AuthMiddleware memastikan token valid.
protected := api.Group("/")
protected.Use(middleware.AuthMiddleware())
{
    // Penting: Rute ini ditaruh di sini agar Siswa/Guru tidak error saat login.
    protected.GET("/dashboard", controllers.GetUserProfile)
}
```

Endpoint ini krusial agar pengguna tidak logout otomatis setelah login.

---

### 3. Level 2: Zona Siswa & Diatasnya (Future Proof)

**Mekanisme Keamanan**

Area ini disiapkan untuk fitur masa depan yang membutuhkan akses minimal sebagai siswa.

> **Analogi**:\
> Seperti ruang baca yang hanya bisa diakses oleh siswa dan di atasnya.

**Catatan Implementasi:**

Saat ini zona ini masih dikomentari dan belum diimplementasikan penuh, namun disiapkan untuk pengembangan fitur di masa depan.

---

### 4. Level 3: Zona Guru & Staff (Guru, Admin, Superuser)

**Mekanisme Keamanan Berlapis**

1. AuthMiddleware → Token valid
2. RequireRoles → Role = guru, admin, atau superuser

> **Analogi**:\
> Seperti ruang kerja guru yang hanya bisa diakses oleh tenaga pendidik dan staf administrasi.

**Middleware yang Digunakan**

```go
guruZone.Use(middleware.RequireRoles("superuser", "admin", "guru"))
```

### 5. Kelompok Fungsional di Zona Guru

**A. Berkas Siswa**

Guru diberi akses terbatas: LIHAT, DOWNLOAD, UPLOAD, EDIT.

| Method | Endpoint                                  | Fungsi                 |
| ------ | ----------------------------------------- | ---------------------- |
| GET    | `/api/berkas_siswa/list`                  | Daftar berkas siswa    |
| GET    | `/api/berkas_siswa/view/:id/:type`        | Lihat berkas siswa     |
| GET    | `/api/berkas_siswa/download/:id/:type`    | Unduh berkas siswa     |
| POST   | `/api/berkas_siswa/upload_satuan`         | Upload berkas tunggal  |
| POST   | `/api/berkas_siswa/upload_batch`          | Upload berkas batch    |
| POST   | `/api/berkas_siswa/download/zip-by-class` | Unduh berkas per kelas |
| PUT    | `/api/berkas_siswa/update/:id`            | Update data berkas     |
| GET    | `/api/berkas_siswa/status/:job_id`        | Cek status upload      |

**B. Manajemen SKL (View & Download Only)**

Guru hanya bisa melihat dan mengunduh SKL, tanpa akses modifikasi.

| Method | Endpoint                      | Fungsi            |
| ------ | ----------------------------- | ----------------- |
| POST   | `/api/skl/download/batch-zip` | Unduh SKL batch   |
| GET    | `/api/skl/download/:id`       | Unduh SKL tunggal |
| GET    | `/api/skl/view/:id/:filename` | Lihat SKL         |
| GET    | `/api/skl/list`               | Daftar SKL        |

---

### 6. Level 4: Zona Admin (Superuser & Admin Only)

**Mekanisme Keamanan Berlapis**

1. AuthMiddleware → Token valid
2. RequireRoles → Role = admin atau superuser

> **Analogi**:\
> Seperti ruang server utama yang hanya bisa diakses oleh administrator sistem.

**Middleware yang Digunakan**

```go
adminZone.Use(middleware.RequireRoles("superuser", "admin"))
```

### 7. Kelompok Fungsional di Zona Admin

**A. User Management**

| Method | Endpoint            | Fungsi                   |
| ------ | ------------------- | ------------------------ |
| POST   | `/api/api/register` | Registrasi pengguna baru |

**B. Settings Sistem**
| Method | Endpoint | Fungsi |
| ------ | --------------- | ------------------ |
| GET | `/api/settings` | Ambil konfigurasi |
| POST | `/api/settings` | Update konfigurasi |

**C. Backup & Restore Database**
| Method | Endpoint | Fungsi |
| ------ | ---------------------------- | ---------------- |
| GET | `/api/dashboard/backup/download` | Unduh backup |
| POST | `/api/dashboard/backup/restore` | Restore database |

**D. Master Data (Kelas & Tahun)**

Digunakan sebagai data referensi utama.

| Method | Endpoint                | Fungsi       |
| ------ | ----------------------- | ------------ |
| GET    | `/api/master/kelas`     | Daftar kelas |
| POST   | `/api/master/kelas`     | Tambah kelas |
| PUT    | `/api/master/kelas/:id` | Update kelas |
| DELETE | `/api/master/kelas/:id` | Hapus kelas  |
| GET    | `/api/master/tahun`     | Daftar tahun |
| POST   | `/api/master/tahun`     | Tambah tahun |
| PUT    | `/api/master/tahun/:id` | Update tahun |
| DELETE | `/api/master/tahun/:id` | Hapus tahun  |

**E. Manajemen Berkas Siswa (Fitur Berbahaya/Hapus)**

Area khusus untuk fungsi hapus yang tidak bisa diakses oleh guru.

| Method | Endpoint                                            | Fungsi                    |
| ------ | --------------------------------------------------- | ------------------------- |
| GET    | `/api/berkas_siswa/trash`                           | Lihat sampah              |
| PUT    | `/api/berkas_siswa/restore/:id`                     | Pulihkan berkas           |
| DELETE | `/api/berkas_siswa/delete/:id/:file_type`           | Hapus berkas tunggal      |
| DELETE | `/api/berkas_siswa/permanent-delete/:id/:file_type` | Hapus permanen berkas     |
| DELETE | `/api/berkas_siswa/delete/:id`                      | Hapus data siswa          |
| DELETE | `/api/berkas_siswa/permanent-delete/:id`            | Hapus permanen data siswa |
| DELETE | `/api/berkas_siswa/delete-by-class`                 | Hapus per kelas           |
| DELETE | `/api/berkas_siswa/delete-permanent-by-class`       | Hapus permanen per kelas  |

**F. Manajemen SKL (Admin Full Control)**

| Method | Endpoint                          | Fungsi             |
| ------ | --------------------------------- | ------------------ |
| POST   | `/api/skl/upload`                 | Upload SKL tunggal |
| POST   | `/api/skl/upload_batch`           | Upload SKL batch   |
| GET    | `/api/skl/batch_status/:batch_id` | Cek status batch   |
| PUT    | `/api/skl/update/:id`             | Update SKL         |
| PUT    | `/api/skl/update_batch`           | Update batch SKL   |
| DELETE | `/api/skl/delete/:id`             | Hapus SKL          |
| DELETE | `/api/skl/permanent/delete/:id`   | Hapus permanen SKL |
| POST   | `/api/skl/delete/batch`           | Hapus batch SKL    |

**G. Manajemen Ijazah (Admin Full Control)**

| Method | Endpoint                             | Fungsi                      |
| ------ | ------------------------------------ | --------------------------- |
| POST   | `/api/ijazah/upload`                 | Upload ijazah tunggal       |
| POST   | `/api/ijazah/upload_batch`           | Upload ijazah batch         |
| POST   | `/api/ijazah/download/batch-zip`     | Unduh batch ijazah          |
| GET    | `/api/ijazah/download/:id`           | Unduh ijazah tunggal        |
| GET    | `/api/ijazah/trash`                  | Lihat sampah ijazah         |
| GET    | `/api/ijazah/view/:id/:filename`     | Lihat ijazah                |
| GET    | `/api/ijazah/list`                   | Daftar ijazah               |
| GET    | `/api/ijazah/batch_status/:batch_id` | Cek status batch            |
| PUT    | `/api/ijazah/update/:id`             | Update ijazah               |
| PUT    | `/api/ijazah/update/batch`           | Update batch ijazah         |
| PUT    | `/api/ijazah/restore/:id`            | Pulihkan ijazah             |
| PUT    | `/api/ijazah/restore/batch`          | Pulihkan batch ijazah       |
| DELETE | `/api/ijazah/delete/:id`             | Hapus ijazah                |
| POST   | `/api/ijazah/delete/batch`           | Hapus batch ijazah          |
| DELETE | `/api/ijazah/delete/permanent/:id`   | Hapus permanen ijazah       |
| DELETE | `/api/ijazah/delete/permanent/batch` | Hapus permanen batch ijazah |

**H. Log & Audit Trail**

Digunakan untuk monitoring dan investigasi.

| Method | Endpoint                                           | Fungsi                           |
| ------ | -------------------------------------------------- | -------------------------------- |
| GET    | `/api/log_uploaded/log_ijazahs/list`               | Daftar log upload ijazah         |
| GET    | `/api/log_uploaded/log_skls/list`                  | Daftar log upload SKL            |
| DELETE | `/api/log_uploaded/log_ijazahs/delete/:id`         | Hapus log ijazah                 |
| DELETE | `/api/log_uploaded/log_skls/delete/:id`            | Hapus log SKL                    |
| POST   | `/api/log_uploaded/log_ijazahs/delete/batch`       | Hapus batch log ijazah           |
| POST   | `/api/log_uploaded/log_skls/delete/batch`          | Hapus batch log SKL              |
| GET    | `/api/log_uploaded/log_batch_ijazahs/list`         | Daftar log batch ijazah          |
| GET    | `/api/log_uploaded/log_batch_skls/list`            | Daftar log batch SKL             |
| DELETE | `/api/log_uploaded/log_batch_ijazahs/delete/:id`   | Hapus log batch ijazah           |
| DELETE | `/api/log_uploaded/log_batch_skls/delete/:id`      | Hapus log batch SKL              |
| POST   | `/api/log_uploaded/log_batch_ijazahs/delete/batch` | Hapus batch log batch ijazah     |
| POST   | `/api/log_uploaded/log_batch_skls/delete/batch`    | Hapus batch log batch SKL        |
| GET    | `/api/log_perubahan_ijazah/list`                   | Daftar log perubahan ijazah      |
| POST   | `/api/log_perubahan_ijazah/delete/batch`           | Hapus batch log perubahan ijazah |

---

## Inti Peran File `authRoutes.go`

| Aspek           | Peran                                                       |
| --------------- | ----------------------------------------------------------- |
| Keamanan        | Gerbang utama backend dengan multi-level access control     |
| Arsitektur      | Memisahkan hak akses berdasarkan peran yang lebih granular  |
| Maintainability | Controller tetap bersih dengan logika otorisasi terpusat    |
| Skalabilitas    | Mudah menambah role/fitur dengan struktur yang terorganisir |

---

## Penutup

`authRoutes.go` adalah tulang punggung keamanan sistem Arsip Digital dengan pendekatan multi-level access control.  
Struktur ini memungkinkan pemisahan tugas yang jelas antara guru (hak akses terbatas) dan admin (hak akses penuh), meningkatkan keamanan dan integritas data.

---

## 📝 Referensi Kode Lengkap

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
	// Prefix global untuk semua API
	api := r.Group("/api")

	// LEVEL 0: PUBLIC ROUTES (Tanpa Login)
	{
		api.POST("/login", controllers.Login)
	}

	// LEVEL 1: LOGIN WAJIB (Semua Role)
	// Middleware AuthMiddleware memastikan token valid.
	protected := api.Group("/")
	protected.Use(middleware.AuthMiddleware())
	{
		// Penting: Rute ini ditaruh di sini agar Siswa/Guru tidak error saat login.
		protected.GET("/dashboard", controllers.GetUserProfile)
	}

	// LEVEL 2: ZONA SISWA & DIATASNYA (Future Proof)
	// siswaZone := protected.Group("/")
	// siswaZone.Use(middleware.RequireRoles("superuser", "admin", "guru", "siswa"))
	// {
	//    siswaZone.GET("/my-files", ...)
	// }

	// LEVEL 3: ZONA GURU & STAFF (Guru, Admin, Superuser)
	// Area kerja harian. Guru boleh Upload & Lihat, tapi TIDAK BOLEH Hapus Permanen.
	guruZone := protected.Group("/")
	guruZone.Use(middleware.RequireRoles("superuser", "admin", "guru"))

	{
		// Guru hanya diberi akses: LIHAT, DOWNLOAD, UPLOAD, EDIT.
		berkasSiswa := guruZone.Group("/berkas_siswa")
		{
			// BERKAS_SISWA
			berkasSiswa.GET("/list", berkas_siswa.GetListBerkasSiswa)
			berkasSiswa.GET("/view/:id/:type", berkas_siswa.ViewBerkasSiswa)
			berkasSiswa.GET("/view/:id/:type/:filename", berkas_siswa.ViewBerkasSiswa)
			berkasSiswa.GET("/download/:id/:type", berkas_siswa.ViewBerkasSiswa)

			// Upload
			berkasSiswa.POST("/upload_satuan", berkas_siswa.UploadSatuanBerkasSiswa)
			berkasSiswa.POST("/upload_satuan/:id", berkas_siswa.UploadSatuanBerkasSiswa)
			berkasSiswa.POST("/upload_batch", berkas_siswa.UploadBatchBerkasSiswa)
			berkasSiswa.POST("/download/zip-by-class", berkas_siswa.DownloadBerkasSiswaByClass)

			// Edit data (Update meta data masih wajar untuk guru)
			berkasSiswa.PUT("/update/:id", berkas_siswa.UpdateBerkasSiswa)

			// Cek Status Upload Background Job
			berkasSiswa.GET("/status/:job_id", controllers.GetUploadStatus)
		}
		skl := guruZone.Group("/skl")
		{
			// SKL
			skl.POST("/download/batch-zip", arsip_skls.DownloadSKLBatchZip)
			skl.GET("/download/:id", arsip_skls.DownloadSKL)
			skl.GET("/view/:id/:filename", controllers.ViewSKL)
			skl.GET("/list", arsip_skls.GetListSKL)
		}
	}

	// LEVEL 4: ZONA ADMIN (Superuser & Admin Only)
	// Area sensitif. Guru dan Siswa akan ditolak (403 Forbidden).
	adminZone := protected.Group("/")
	adminZone.Use(middleware.RequireRoles("superuser", "admin"))

	{
		// --- User Management ---
		apiAdmin := adminZone.Group("/api")
		apiAdmin.POST("/register", controllers.Register)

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
		{
			master.GET("/kelas", controllers.GetAllMasterKelas)
			master.POST("/kelas", controllers.CreateMasterKelas)
			master.PUT("/kelas/:id", controllers.UpdateMasterKelas)
			master.DELETE("/kelas/:id", controllers.DeleteMasterKelas)

			master.GET("/tahun", controllers.GetAllMasterTahun)
			master.POST("/tahun", controllers.CreateMasterTahun)
			master.PUT("/tahun/:id", controllers.UpdateMasterTahun)
			master.DELETE("/tahun/:id", controllers.DeleteMasterTahun)
		}

		// --- Manajemen Berkas Siswa (Fitur Berbahaya/Hapus) ---
		// INI BAGIAN PENTING: Fitur delete dipisah ke sini agar Guru tidak bisa akses.
		berkasRestricted := adminZone.Group("/berkas_siswa")
		{
			berkasRestricted.GET("/trash", berkas_siswa.ListTrashBerkasSiswa)
			berkasRestricted.PUT("/restore/:id", berkas_siswa.RestoreBerkasSiswa)

			// Delete Satuan
			berkasRestricted.DELETE("/delete/:id/:file_type", berkas_siswa.SoftDeleteSingleFileBerkasSiswa)
			berkasRestricted.DELETE("/permanent-delete/:id/:file_type", berkas_siswa.PermanentDeleteSingleFileBerkasSiswa)

			// Delete Siswa Full
			berkasRestricted.DELETE("/delete/:id", berkas_siswa.SoftDeleteBerkasSiswa)
			berkasRestricted.DELETE("/permanent-delete/:id", berkas_siswa.PermanentDeleteBerkasSiswa)

			// Delete Batch Kelas
			berkasRestricted.DELETE("/delete-by-class", berkas_siswa.SoftDeleteBerkasSiswaByClass)
			berkasRestricted.DELETE("/delete-permanent-by-class", berkas_siswa.DeletePermanentBerkasSiswaByClass)
		}

		// --- Manajemen SKL (Admin Full Control) ---
		// Guru tidak mengurus SKL, hanya Admin/TU.
		skl := adminZone.Group("/skl")
		{
			skl.POST("/upload", arsip_skls.UploadSKL)
			skl.POST("/upload_batch", arsip_skls.UploadBatchSKL)
			skl.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)
			skl.PUT("/update/:id", arsip_skls.UpdateSKL)
			skl.PUT("/update_batch", arsip_skls.UpdateBatchSKL)

			// Delete Actions
			skl.DELETE("/delete/:id", arsip_skls.DeleteSKL)
			skl.DELETE("/permanent/delete/:id", arsip_skls.DeleteSKL)
			skl.POST("/delete/batch", arsip_skls.DeleteSKLBatch)
		}

		// --- Manajemen Ijazah (Admin Full Control) ---
		ijazah := adminZone.Group("/ijazah")
		{
			ijazah.POST("/upload", arsip_ijazahs.UploadSatuanIjazah)
			ijazah.POST("/upload_batch", arsip_ijazahs.UploadIjazahBatch)
			ijazah.POST("/download/batch-zip", arsip_ijazahs.DownloadIjazahBatchZip)
			ijazah.GET("/download/:id", arsip_ijazahs.DownloadIjazah)
			ijazah.GET("/trash", arsip_ijazahs.ListTrashIjazah)
			ijazah.GET("/view/:id/:filename", controllers.ViewIjazah)
			ijazah.GET("/list", arsip_ijazahs.GetListIjazah)
			ijazah.GET("/batch_status/:batch_id", controllers.CheckBatchStatus)

			// Update
			ijazah.PUT("/update/:id", arsip_ijazahs.EditIjazahByAdmin)
			ijazah.PUT("/update/batch", arsip_ijazahs.UpdateBatchIjazah)

			// Restore & Delete
			ijazah.PUT("/restore/:id", arsip_ijazahs.RestoreIjazah)
			ijazah.PUT("/restore/batch", arsip_ijazahs.RestoreIjazahBatch)
			ijazah.DELETE("/delete/:id", arsip_ijazahs.SoftDeleteIjazah)
			ijazah.POST("/delete/batch", arsip_ijazahs.SoftDeleteBatchIjazah)
			ijazah.DELETE("/delete/permanent/:id", arsip_ijazahs.PermanentDeleteIjazah)
			ijazah.DELETE("/delete/permanent/batch", arsip_ijazahs.PermanentDeleteIjazahBatch)
		}

		// --- Logs (Monitoring) ---
		// Hanya admin yang perlu tahu siapa menghapus apa
		logUpload := adminZone.Group("/log_uploaded")
		{
			logUpload.GET("/log_ijazahs/list", logs.GetListLogUploadedIjazah)
			logUpload.GET("/log_skls/list", logs.GetListLogUploadedSKL)
			logUpload.DELETE("/log_ijazahs/delete/:id", logs.DeleteLogUploadedIjazah)
			logUpload.DELETE("/log_skls/delete/:id", logs.DeleteLogUploadedSKL)
			logUpload.POST("/log_ijazahs/delete/batch", logs.DeleteLogUploadedBatchFileIjazah)
			logUpload.POST("/log_skls/delete/batch", logs.DeleteLogUploadedBatchFileSKL)

			// Log Batch
			logUpload.GET("/log_batch_ijazahs/list", logs.GetLogUploadedBatchIjazah)
			logUpload.GET("/log_batch_skls/list", logs.GetLogUploadedBatchSKL)
			logUpload.DELETE("/log_batch_ijazahs/delete/:id", logs.DeleteLogUploadedBatchIjazah)
			logUpload.DELETE("/log_batch_skls/delete/:id", logs.DeleteLogUploadedBatchSKL)
			logUpload.POST("/log_batch_ijazahs/delete/batch", logs.BatchDeleteLogUploadedBatchIjazah)
			logUpload.POST("/log_batch_skls/delete/batch", logs.BatchDeleteLogUploadedBatchSKL)
		}

		logPerubahanIjazah := adminZone.Group("/log_perubahan_ijazah")
		{
			logPerubahanIjazah.GET("/list", logs.GetLogPerubahanIjazah)
			logPerubahanIjazah.POST("/delete/batch", logs.BatchDeleteLogPerubahanIjazah)
		}
	}
}
```

---
