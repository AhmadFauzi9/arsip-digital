# Environment & Configuration Map

Audit Phase: **Batch 14 — Phase 13: Environment & Configuration Map**  
Repository Source: `D:\arsip-digital_gemini`  
Audit Status: **STRICT READ-ONLY AUDIT**  
Evidence Classification: `TERKONFIRMASI` | `TERINDIKASI` | `BELUM DAPAT DIPASTIKAN` | `TIDAK DITEMUKAN`

---

## 1. Executive Summary & Configuration Architecture

Sistem Arsip Digital mengadopsi model arsitektur terdistribusi dua lapis (*Next.js BFF frontend* dan *Go/Gin REST backend*), yang didukung oleh *MySQL* (relational database), *Redis* (caching & invalidasi), serta penyedia penyimpanan cloud (*Dropbox, Google Drive, IDCloudHost*).

Berdasarkan audit statis berbasis kode sumber:
1. **Pemuatan Konfigurasi:** Backend memuat variabel lingkungan menggunakan `github.com/joho/godotenv` pada [`backend/main.go:42`](file:///D:/arsip-digital_gemini/backend/main.go#L42) (`godotenv.Load()`). Frontend membaca variabel lingkungan via `process.env` di runtime Node.js Next.js.
2. **Ketiadaan Validasi Sentral:** Tidak ditemukan struktur sentral (*config struct validator*) di Go maupun TypeScript/Zod di Next.js untuk memvalidasi kelengkapan variabel environment saat *startup*. Kegagalan konfigurasi baru terdeteksi saat *runtime execution* (misalnya *nil pointer panic* atau *connection refused*).
3. **Ketiadaan Template Standar:** File `.env.example` **TIDAK DITEMUKAN** di seluruh repositori. Sebaliknya, repositori memuat `backend/env_copy` dan `frontend/env copy.local` yang berisi kredensial plaintext riil.
4. **Hardcoded Bindings:** Port HTTP backend Go/Gin (`:8084`) bersifat **hardcoded** dan tidak dapat diubah melalui variabel lingkungan.

```mermaid
flowchart TD
    subgraph Client ["Client Browser"]
        Browser["Web Browser"]
    end

    subgraph FrontendApp ["Frontend Application (Next.js :3000)"]
        EnvFE["frontend/env copy.local\n(INTERNAL_API_URL)"] --> NextServer["Next.js Server / BFF Proxy"]
        Browser -->|":3000"| NextServer
    end

    subgraph BackendApp ["Backend Application (Go/Gin :8084)"]
        EnvBE["backend/env_copy\n(godotenv.Load)"] --> GinApp["Gin Web Engine (Hardcoded :8084)"]
        NextServer -->|"HTTP /api/* (:8084)"| GinApp
    end

    subgraph DataAndStorage ["Data & External Services"]
        GinApp -->|"DB_PORT: 3306"| MySQL[("MySQL Server")]
        GinApp -->|"REDIS_ADDR: 6379"| Redis[("Redis Cache")]
        GinApp -->|"OCR_PYTHON_PATH"| PythonOCR["Python OCR Bridge"]
        GinApp -->|"OAuth / Service Account"| CloudStorage["Dropbox / Google Drive / IDCloudHost"]
    end
```

---

## 2. Complete Environment Variable Inventory & Reference Matrix

Berikut adalah inventaris komprehensif seluruh variabel lingkungan yang ditemukan dalam kode sumber Go backend, Next.js frontend, dan file template lingkungan repositori:

| No | Nama Variabel | Tipe / Format | Default Fallback (Kode) | Status Nilai di `env_copy` | File Pengakses Kode Sumber | Deskripsi Fungsional & Peran | Klasifikasi Bukti |
|:---:|---|---|---|---|---|---|:---:|
| 1 | `DB_HOST` | String | `localhost` | `localhost` | [`backend/config/db.go:15`](file:///D:/arsip-digital_gemini/backend/config/db.go#L15) | Hostname server MySQL | `TERKONFIRMASI` |
| 2 | `DB_PORT` | String / Integer | `3306` | `3306` | [`backend/config/db.go:21`](file:///D:/arsip-digital_gemini/backend/config/db.go#L21) | Port koneksi server MySQL | `TERKONFIRMASI` |
| 3 | `DB_USER` | String | `root` | `[EXPOSED_PLAINTEXT]` | [`backend/config/db.go:16`](file:///D:/arsip-digital_gemini/backend/config/db.go#L16) | Username autentikasi MySQL | `TERKONFIRMASI` |
| 4 | `DB_PASSWORD` | String | `""` (kosong) | `[EXPOSED_PLAINTEXT]` | [`backend/config/db.go:17`](file:///D:/arsip-digital_gemini/backend/config/db.go#L17) | Password autentikasi MySQL | `TERKONFIRMASI` |
| 5 | `DB_NAME` | String | `arsip-digital` (minus) | `arsip_digital` (underscore) | [`backend/config/db.go:18`](file:///D:/arsip-digital_gemini/backend/config/db.go#L18) | Nama database skema MySQL | `TERKONFIRMASI` |
| 6 | `REDIS_ADDR` | String (`host:port`) | `localhost:6379` | `localhost:6379` | [`backend/config/redis.go:15`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L15) | Alamat endpoint socket Redis | `TERKONFIRMASI` |
| 7 | `REDIS_PASSWORD` | String | `""` (kosong) | (dikomentari) | [`backend/config/redis.go:18`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L18) | Password otentikasi Redis AUTH | `TERKONFIRMASI` |
| 8 | `REDIS_DB` | Integer | `0` | (dikomentari) | [`backend/config/redis.go:21`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L21) | Indeks logical database Redis | `TERKONFIRMASI` |
| 9 | `REDIS_POOL_SIZE` | Integer | `10` | `10` | [`backend/config/redis.go:28`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L28) | Kapasitas maksimal pool koneksi Redis | `TERKONFIRMASI` |
| 10 | `DEFAULT_STORAGE_TYPE` | Enum String | `DROPBOX` | `DROPBOX` | [`backend/helper/storage_resolver.go:17`](file:///D:/arsip-digital_gemini/backend/helper/storage_resolver.go#L17) | Fallback tipe storage default jika DB kosong (`DROPBOX`, `GOOGLE_DRIVE`, `IDCLOUDHOST`) | `TERKONFIRMASI` |
| 11 | `DROPBOX_APP_KEY` | String | `""` | `[EXPOSED_PLAINTEXT]` | [`backend/helper/dropbox.go:27`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L27) | Kunci aplikasi Dropbox API | `TERKONFIRMASI` |
| 12 | `DROPBOX_APP_SECRET` | String | `""` | `[EXPOSED_PLAINTEXT]` | [`backend/helper/dropbox.go:28`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L28) | Kunci rahasia aplikasi Dropbox API | `TERKONFIRMASI` |
| 13 | `DROPBOX_REFRESH_TOKEN` | String | `""` | `[EXPOSED_PLAINTEXT]` | [`backend/helper/dropbox.go:29`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L29) | Token OAuth2 refresh jangka panjang Dropbox | `TERKONFIRMASI` |
| 14 | `DROPBOX_ACCESS_TOKEN` | String | `""` | (kosong) | [`backend/helper/dropbox.go:30`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L30) | Token akses jangka pendek (diperbarui otomatis oleh SDK) | `TERKONFIRMASI` |
| 15 | `DROPBOX_MAIN_FOLDER` | String (Path) | `/Arsip Ijazah` | `/Arsip Ijazah` | [`backend/helper/dropbox.go:34`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L34) | Root direktori Dropbox untuk file ijazah aktif | `TERKONFIRMASI` |
| 16 | `DROPBOX_TRASH_FOLDER` | String (Path) | `/Trash Arsip Ijazah` | `/Trash Arsip Ijazah` | [`backend/helper/dropbox.go:38`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L38) | Direktori Dropbox untuk soft-deleted ijazah | `TERKONFIRMASI` |
| 17 | `DROPBOX_SKL_FOLDER` | String (Path) | `/Arsip SKL` | `/Arsip SKL` | [`backend/helper/dropbox.go:42`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L42) | Root direktori Dropbox untuk file SKL aktif | `TERKONFIRMASI` |
| 18 | `DROPBOX_TRASH_SKL_FOLDER` | String (Path) | `/Trash Arsip SKL` | `/Trash Arsip SKL` | [`backend/helper/dropbox.go:46`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L46) | Direktori Dropbox untuk soft-deleted SKL | `TERKONFIRMASI` |
| 19 | `DROPBOX_MAIN_FOLDER_BERKAS` | String (Path) | `/Berkas Siswa` | `/Berkas Siswa` | [`backend/helper/dropbox.go:50`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L50) | Root direktori Dropbox berkas siswa aktif | `TERKONFIRMASI` |
| 20 | `DROPBOX_TRASH_FOLDER_BERKAS` | String (Path) | `/Trash Berkas Siswa` | `/Trash Berkas Siswa` | [`backend/helper/dropbox.go:54`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L54) | Direktori Dropbox soft-deleted berkas siswa | `TERKONFIRMASI` |
| 21 | `DROPBOX_MAIN_FOLDER_ARSIP_BERKAS` | String (Path) | `/Arsip Berkas Siswa` | `/Arsip Berkas Siswa` | [`backend/helper/dropbox.go:58`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L58) | Root direktori Dropbox berkas siswa yang telah lulus | `TERKONFIRMASI` |
| 22 | `DROPBOX_ARSIP_BERKAS_SUBFOLDER_FORMAT` | Format String | `Kelas %s TA %s` | `Kelas %s TA %s` | [`backend/helper/dropbox.go:62`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L62) | Template penamaan subfolder arsip berkas | `TERKONFIRMASI` |
| 23 | `DRIVE_IMPERSONATION_EMAIL` | String (Email) | `""` | `[EXPOSED_EMAIL]` | [`backend/helper/uploadToDrive.go:31`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L31) | Email admin Google Workspace untuk domain-wide delegation | `TERKONFIRMASI` |
| 24 | `DRIVE_TARGET_FOLDER_NAME` | String | `Arsip Ijazah` | `Arsip Ijazah` | [`backend/helper/uploadToDrive.go:34`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L34) | Nama folder Google Drive ijazah aktif (auto-create) | `TERKONFIRMASI` |
| 25 | `GOOGLE_DRIVE_TRASH_FOLDER_NAME` | String | `Trash Arsip Ijazah` | `Trash Arsip Ijazah` | [`backend/helper/uploadToDrive.go:37`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L37) | Nama folder Google Drive ijazah terhapus | `TERKONFIRMASI` |
| 26 | `DRIVE_TARGET_FOLDER_ID` | String | `""` | `[EXPOSED_ID]` | [`backend/helper/uploadToDrive.go:40`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L40) | ID Folder Google Drive permanen ijazah | `TERKONFIRMASI` |
| 27 | `GOOGLE_DRIVE_TRASH_FOLDER_ID` | String | `""` | `[EXPOSED_ID]` | [`backend/helper/uploadToDrive.go:43`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L43) | ID Folder Google Drive trash ijazah | `TERKONFIRMASI` |
| 28 | `DRIVE_SKL_FOLDER_NAME` | String | `Arsip SKL` | `Arsip SKL` | [`backend/helper/uploadToDrive.go:46`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L46) | Nama folder Google Drive SKL aktif | `TERKONFIRMASI` |
| 29 | `GOOGLE_DRIVE_TRASH_SKL_FOLDER_NAME` | String | `Trash Arsip SKL` | `Trash Arsip SKL` | [`backend/helper/uploadToDrive.go:49`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L49) | Nama folder Google Drive trash SKL | `TERKONFIRMASI` |
| 30 | `DRIVE_SKL_FOLDER_ID` | String | `""` | `[EXPOSED_ID]` | [`backend/helper/uploadToDrive.go:52`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L52) | ID Folder Google Drive SKL aktif | `TERKONFIRMASI` |
| 31 | `GOOGLE_DRIVE_TRASH_SKL_FOLDER_ID` | String | `""` | `[EXPOSED_ID]` | [`backend/helper/uploadToDrive.go:55`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L55) | ID Folder Google Drive trash SKL | `TERKONFIRMASI` |
| 32 | `GOOGLE_CREDENTIALS_JSON` | String (JSON) | `""` | `[EXPOSED_RSA_KEY]` | [`backend/helper/uploadToDrive.go:61`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L61) | Kredensial JSON Service Account Google Cloud lengkap | `TERKONFIRMASI` |
| 33 | `IDCLOUDHOST_MAIN_FOLDER` | String (Path) | `/Arsip Ijazah` | `/Arsip Ijazah` | [`backend/env_copy:110`](file:///D:/arsip-digital_gemini/backend/env_copy#L110) | Root direktori IDCloudHost ijazah | `TERKONFIRMASI` |
| 34 | `IDCLOUDHOST_TRASH_FOLDER` | String (Path) | `/Trash Arsip Ijazah` | `/Trash Arsip Ijazah` | [`backend/env_copy:111`](file:///D:/arsip-digital_gemini/backend/env_copy#L111) | Direktori trash IDCloudHost ijazah | `TERKONFIRMASI` |
| 35 | `IDCLOUDHOST_SKL_FOLDER` | String (Path) | `/Arsip SKL` | `/Arsip SKL` | [`backend/env_copy:117`](file:///D:/arsip-digital_gemini/backend/env_copy#L117) | Root direktori IDCloudHost SKL | `TERKONFIRMASI` |
| 36 | `IDCLOUDHOST_TRASH_SKL_FOLDER` | String (Path) | `/Trash Arsip SKL` | `/Trash Arsip SKL` | [`backend/env_copy:118`](file:///D:/arsip-digital_gemini/backend/env_copy#L118) | Direktori trash IDCloudHost SKL | `TERKONFIRMASI` |
| 37 | `JWT_SECRET` | String | `""` (error jika kosong) | `[EXPOSED_PLAINTEXT]` | [`backend/middleware/authMiddleware.go:21`](file:///D:/arsip-digital_gemini/backend/middleware/authMiddleware.go#L21), [`jwt.go:17`](file:///D:/arsip-digital_gemini/backend/helper/jwt.go#L17) | Secret key HMAC-SHA256 untuk signing & verifikasi token JWT | `TERKONFIRMASI` |
| 38 | `OCR_SCRIPT_PATH` | String (Path) | `""` | `/home/jipau/arsip-digital/...` | [`backend/controllers/arsip_skls/uploadBatchSKLController.go:37`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_skls/uploadBatchSKLController.go#L37) | Path absolut skrip Python OCR bridge | `TERKONFIRMASI` |
| 39 | `OCR_PYTHON_PATH` | String (Path) | `""` | `/home/jipau/arsip-digital/...` | [`backend/controllers/arsip_skls/uploadBatchSKLController.go:36`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_skls/uploadBatchSKLController.go#L36) | Path absolut binary Python virtualenv | `TERKONFIRMASI` |
| 40 | `MAX_UPLOAD_SIZE_MB_FILE_IJAZAH` | Integer (MB) | `2` | `2` | [`uploadSatuanIjazahController.go:128`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/uploadSatuanIjazahController.go#L128) | Batas maksimal upload file ijazah satuan | `TERKONFIRMASI` |
| 41 | `MAX_UPLOAD_SIZE_MB_FILE_SKL` | Integer (MB) | `1` | `1` | [`uploadSKLSatuanController.go:125`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_skls/uploadSKLSatuanController.go#L125) | Batas maksimal upload file SKL satuan | `TERKONFIRMASI` |
| 42 | `MAX_UPLOAD_SIZE_MB_BERKAS_SISWA` | Integer (MB) | `1` | `1` | [`uploadBerkasSiswaController.go:51`](file:///D:/arsip-digital_gemini/backend/controllers/berkas_siswa/uploadBerkasSiswaController.go#L51) | Batas maksimal upload berkas persyaratan siswa | `TERKONFIRMASI` |
| 43 | `NEXT_PUBLIC_API_URL` | String (URL) | `http://localhost:8084` | `http://localhost:8084` | Frontend environment (`env copy.local`) | URL publik backend Gin untuk akses sisi browser | `TERKONFIRMASI` |
| 44 | `INTERNAL_API_URL` | String (URL) | `http://localhost:8084` | `http://localhost:8084` | [`frontend/src/utils/config.js:1`](file:///D:/arsip-digital_gemini/frontend/src/utils/config.js#L1) | URL internal backend Gin untuk Next.js BFF SSR/Proxy | `TERKONFIRMASI` |

---

## 3. Network Topology & Port Binding Map

### Matriks Port & Runtime Binding

| Port | Komponen Layanan | Protokol | Bind Address | Mekanisme Konfigurasi | Fleksibilitas Lingkungan | Bukti Sumber Kode |
|---|---|---|---|---|---|---|
| `:3000` | Next.js Frontend | HTTP / 1.1 | `0.0.0.0` / `localhost` | Parameter CLI / `package.json` | Konfigurabel via `next dev -p <port>` | [`frontend/package.json:5-9`](file:///D:/arsip-digital_gemini/frontend/package.json#L5-L9) |
| `:8084` | Go / Gin Backend | HTTP / 1.1 | `:8084` (All interfaces) | **Hardcoded** | **TIDAK FLEKSIBEL** (Tidak membaca env `PORT`) | [`backend/main.go:153`](file:///D:/arsip-digital_gemini/backend/main.go#L153) |
| `:3306` | MySQL Database | TCP (MySQL) | Sesuai Server MySQL | Environment (`DB_HOST`, `DB_PORT`) | Fleksibel via `.env` | [`backend/config/db.go:21`](file:///D:/arsip-digital_gemini/backend/config/db.go#L21) |
| `:6379` | Redis Server | TCP (RESP) | Sesuai Server Redis | Environment (`REDIS_ADDR`) | Fleksibel via `.env` | [`backend/config/redis.go:15`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L15) |

### Analisis Binding Hardcoded `:8084`
Pada baris terakhir [`backend/main.go`](file:///D:/arsip-digital_gemini/backend/main.go#L153):
```go
r.Run(":8084")
```
Implementasi ini menyebabkan:
- Tidak dapat dialokasikan port dinamis oleh PaaS/Container orchestration (misalnya Heroku, Cloud Run, atau Kubernetes yang menginjeksi variabel `$PORT`).
- Mengakibatkan konflik binding jika port 8084 sedang digunakan oleh service lain pada host mesin yang sama.

---

## 4. CORS Architecture & Security Vulnerability Analysis

Implementasi middleware CORS terletak pada [`backend/middleware/cors.go:13-28`](file:///D:/arsip-digital_gemini/backend/middleware/cors.go#L13-L28).

```go
func CORSMiddleware() gin.HandlerFunc {
    return func(c *gin.Context) {
        origin := c.Request.Header.Get("Origin")
        if origin != "" {
            c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
        } else {
            c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
        }
        c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
        c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE")
        c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")

        if c.Request.Method == "OPTIONS" {
            c.AbortWithStatus(204)
            return
        }
        c.Next()
    }
}
```

### Evaluasi Kerentanan Keamanan (CORS Misconfiguration)
1. **Dynamic Origin Reflection (`TERKONFIRMASI`):**  
   Header `Access-Control-Allow-Origin` selalu memantulkan (*reflects*) nilai header `Origin` apa pun yang dikirimkan oleh browser klien tanpa validasi domain.
2. **Kombinasi Berbahaya dengan Credentials (`TERKONFIRMASI`):**  
   Header `Access-Control-Allow-Credentials: true` dipasang bersamaan dengan origin pantulan. Meskipun spesifikasi W3C melarang `Access-Control-Allow-Origin: *` bersamaan dengan `Allow-Credentials: true`, teknik *reflection* ini secara teknis lolos dari pemblokiran browser tetapi meruntuhkan seluruh batasan *Same-Origin Policy* (SOP).
3. **Ketiadaan Origin Whitelist (`TIDAK DITEMUKAN`):**  
   Tidak ada whitelist domain (misal: `http://localhost:3000`, `https://arsip.sekolah.sch.id`).
4. **Dampak Keamanan:**  
   Situs berbahaya pihak ketiga yang dikunjungi oleh admin/staf yang sedang login dapat mengeksekusi request cross-origin dengan kredensial aktif untuk mencuri dokumen rahasia ijazah/SKL atau melakukan aksi CRUD tanpa otorisasi sah.

---

## 5. Multipart & File Upload Configuration Matrix

Backend menetapkan batasan upload multipart secara desentralisasi pada level masing-masing controller:

| Fitur / Modul | Variabel Environment Terkait | Nilai Batas Default | Implementasi Logika | Penanganan Format Non-PDF | Klasifikasi Bukti |
|---|---|---|---|---|:---:|
| **Upload Satuan Ijazah** | `MAX_UPLOAD_SIZE_MB_FILE_IJAZAH` | 2 MB (`2 << 20`) | Dicek via `file.Size > int64(maxSizeMB*1024*1024)` | Wajib PDF (`application/pdf`) | `TERKONFIRMASI` |
| **Update Dokumen Ijazah** | `MAX_UPLOAD_SIZE_MB_FILE_IJAZAH` | 2 MB (`2 << 20`) | Dicek via `file.Size > int64(maxSizeMB*1024*1024)` | Wajib PDF (`application/pdf`) | `TERKONFIRMASI` |
| **Upload Satuan SKL** | `MAX_UPLOAD_SIZE_MB_FILE_SKL` | 1 MB (`1 << 20`) | Dicek via `file.Size > int64(maxSizeMB*1024*1024)` | Wajib PDF (`application/pdf`) | `TERKONFIRMASI` |
| **Upload Batch SKL (ZIP)** | N/A (Hardcoded di controller) | 1 MB per file hasil ekstraksi | `MaxFilesPerBatch = 50` file dalam ZIP; file diekstrak dan divalidasi per entri | Hanya memproses file berekstensi `.pdf` dalam ZIP | `TERKONFIRMASI` |
| **Upload Berkas Siswa** | `MAX_UPLOAD_SIZE_MB_BERKAS_SISWA` | 1 MB (`1 << 20`) | Dicek via `header.Size > int64(maxSizeMB*1024*1024)` | Mendukung PDF, JPG, JPEG, PNG. File gambar dikonversi otomatis menjadi PDF via helper [`backend/helper/pdf.go`](file:///D:/arsip-digital_gemini/backend/helper/pdf.go) | `TERKONFIRMASI` |

### Catatan Batasan Gin Engine
Gin engine tidak membatasi ukuran request body secara global pada `r.MaxMultipartMemory`. Default memori Gin adalah 32 MiB sebelum menulis file sementara ke disk.

---

## 6. Database Connection String (DSN) & Connection Pooling Analysis

Inisialisasi koneksi database MySQL dilakukan pada [`backend/config/db.go:13-33`](file:///D:/arsip-digital_gemini/backend/config/db.go#L13-L33):

```go
dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
    user, password, host, port, dbName)
```

### Analisis Parameter DSN
1. **`charset=utf8mb4` (`TERKONFIRMASI`):**  
   Mendukung *full unicode* 4-byte UTF-8, penting untuk penulisan karakter aksara, tanda kutip khusus nama siswa, dan emoji.
2. **`parseTime=True` (`TERKONFIRMASI`):**  
   Memerintahkan driver MySQL Go (`go-sql-driver/mysql`) untuk secara otomatis mengonversi tipe kolom `DATE`, `DATETIME`, dan `TIMESTAMP` menjadi `time.Time` pada struct model GORM.
3. **`loc=Local` (`TERKONFIRMASI`):**  
   Menyetel zona waktu sesi MySQL sesuai zona waktu sistem host lokal tempat backend dijalankan.
4. **Database Name Fallback Inconsistency (`TERKONFIRMASI`):**  
   - Fallback kode di `db.go:18`: `dbName = "arsip-digital"` (menggunakan hyphen/tanda hubung).
   - Konfigurasi di `backend/env_copy:8`: `DB_NAME=arsip_digital` (menggunakan underscore/garis bawah).
   - **Risiko:** Jika variabel `DB_NAME` tidak sengaja terhapus dari environment, Go backend akan gagal tersambung dengan error `Error 1049: Unknown database 'arsip-digital'`.

### Analisis Ketiadaan Connection Pooling (`sql.DB`)
Fungsi `ConnectDB()` mengembalikan `*gorm.DB` setelah memanggil `gorm.Open()`, namun **sama sekali tidak mengonfigurasi pool koneksi database** melalui `sql.DB`:
- `sqlDB.SetMaxOpenConns()`: **TIDAK DITEMUKAN** (Default: *unlimited*).
- `sqlDB.SetMaxIdleConns()`: **TIDAK DITEMUKAN** (Default: *2*).
- `sqlDB.SetConnMaxLifetime()`: **TIDAK DITEMUKAN** (Default: *koneksi tidak pernah kadaluwarsa*).
- `sqlDB.SetConnMaxIdleTime()`: **TIDAK DITEMUKAN** (Default: *tidak pernah kedaluwarsa saat idle*).

**Dampak Arsitektur:**  
Di bawah beban batch upload atau konkurensi goroutine tinggi, aplikasi dapat membuka puluhan koneksi baru secara masif hingga mencapai batas `max_connections` server MySQL, yang akan memicu error `Error 1040: Too many connections`.

---

## 7. Secret Exposure & Credential Leakage Audit

> [!CAUTION]
> **TEMUAN KEAMANAN TINGKAT KRITIS (SECRET EXPOSURE)**  
> Repositori mengandung kredensial produksi/live asli yang tersimpan dalam file teks biasa. Sesuai instruksi audit, nilai rahasia di bawah ini disanitasi (*redacted*) dalam laporan dokumentasi ini.

| Tipe Kredensial | File dan Baris Lokasi | Status Paparan | Deskripsi Risiko | Tindakan Audit yang Diperlukan (Rekomendasi) |
|---|---|---|---|---|
| **Google Cloud Service Account RSA Private Key** | [`backend/env_copy:93-105`](file:///D:/arsip-digital_gemini/backend/env_copy#L93-L105) | **TEREKSPOS LENGKAP** (2048-bit Private Key format PEM dalam JSON) | Akun layanan Google Cloud `arsip-drive-access@arsip-digital-465111.iam.gserviceaccount.com` dapat disalahgunakan oleh siapa pun yang membaca file ini untuk mengakses Google Drive tanpa batasan. | Kunci wajib di-revoke pada GCP Console, dibuat Service Account Key baru, dan disimpan di luar repositori git. |
| **Google Drive Directory IDs & Impersonation Email** | [`backend/env_copy:71, 78, 79, 89, 90`](file:///D:/arsip-digital_gemini/backend/env_copy#L71) | **TEREKSPOS** | ID folder publik Google Drive dan email impersonasi Google Workspace tercatat langsung. | Folder ID dipindahkan ke environment variable murni tanpa nilai hardcoded di repository. |
| **Dropbox OAuth2 Long-Lived Refresh Token** | [`backend/env_copy:39-41`](file:///D:/arsip-digital_gemini/backend/env_copy#L39-L41) | **TEREKSPOS LENGKAP** | `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, dan `DROPBOX_REFRESH_TOKEN` aktif. Memungkinkan pembacaan dan penghapusan seluruh isi Dropbox storage tanpa batas waktu. | Token wajib di-revoke pada Dropbox App Console dan dibuat token baru. |
| **JWT Secret Key** | [`backend/env_copy:125`](file:///D:/arsip-digital_gemini/backend/env_copy#L125) | **TEREKSPOS** | String secret statis plaintext. Penyerang dapat memalsukan token JWT untuk role apa pun (termasuk Admin/Superadmin) tanpa login. | Ubah secret JWT menjadi string acak kriptografis 64-karakter dan distribusikan via secret manager. |
| **Database Plaintext Password** | [`backend/env_copy:6-7`](file:///D:/arsip-digital_gemini/backend/env_copy#L6-L7) | **TEREKSPOS** | Password root/admin database lokal tercantum dalam format teks biasa. | Ubah password akun database dan batasi akses socket host. |
| **Runtime Credential Logging ke Stdout** | [`backend/helper/uploadToDrive.go:74-80`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L74-L80) | **TEREKSPOS DI LOG** | Kode menginstruksikan `fmt.Println` mencetak potongan kredensial JSON service account ke terminal saat backend melakukan upload. | Hapus logging kredensial dari kode Go. |

---

## 8. Multi-Environment Strategy & Readiness (Dev / Staging / Production)

| Parameter Evaluasi | Status Saat Ini | Kategori Bukti | Analisis Kesiapan |
|---|---|---|---|
| **Environment Profile Flags** | Tidak ada | `TIDAK DITEMUKAN` | Tidak ada variabel `APP_ENV`, `ENV`, atau `NODE_ENV` yang mengatur profil dev/staging/prod pada backend Go. |
| **Gin Framework Mode** | Default (`debug`) | `TERKONFIRMASI` | Fungsi `gin.SetMode(gin.ReleaseMode)` tidak pernah dipanggil di [`backend/main.go`](file:///D:/arsip-digital_gemini/backend/main.go). Semua rute internal dan debugging info tercetak ke console. |
| **Pemisahan Penyimpanan Cloud** | Folder bersama tunggal | `TERKONFIRMASI` | Seluruh lingkungan (lokal developer, staging, prod) menggunakan `DROPBOX_MAIN_FOLDER=/Arsip Ijazah` dan `DRIVE_TARGET_FOLDER_ID` yang sama. Berisiko menimpa berkas arsip resmi sekolah saat pengujian lokal. |
| **Host System Couplings** | Jalur direktori absolut Linux | `TERKONFIRMASI` | Variabel `OCR_SCRIPT_PATH` dan `OCR_PYTHON_PATH` pada `env_copy:128-129` merujuk ke direktori spesifik `/home/jipau/arsip-digital/...`. Gagal berjalan di lingkungan Windows atau container Docker tanpa konfigurasi manual. |

---

## 9. Standardized Sanitized Environment Specifications

Berikut adalah rekomendasi spesifikasi template environment yang aman dan tersanitasi untuk dijadikan file acuan pengembang:

### A. Rekomendasi Template: `.env.example` (Backend)
```bash
############################################################
# DATABASE CONFIGURATION (MySQL)
############################################################
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=arsip_user
DB_PASSWORD=your_secure_db_password
DB_NAME=arsip_digital

############################################################
# REDIS CONFIGURATION (Cache & Invalidation)
############################################################
REDIS_ADDR=127.0.0.1:6379
REDIS_PASSWORD=
REDIS_DB=0
REDIS_POOL_SIZE=10

############################################################
# APPLICATION RUNTIME & SECURITY
############################################################
# Pilihan: debug | release | test
GIN_MODE=debug
PORT=8084
JWT_SECRET=generate_random_64_character_secret_here

# Allowed origins for CORS (comma separated)
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

############################################################
# STORAGE CONFIGURATION
# Options: DROPBOX | GOOGLE_DRIVE | IDCLOUDHOST
############################################################
DEFAULT_STORAGE_TYPE=DROPBOX

# Dropbox Settings
DROPBOX_APP_KEY=your_dropbox_app_key
DROPBOX_APP_SECRET=your_dropbox_app_secret
DROPBOX_REFRESH_TOKEN=your_dropbox_refresh_token
DROPBOX_ACCESS_TOKEN=
DROPBOX_MAIN_FOLDER=/Arsip Ijazah
DROPBOX_TRASH_FOLDER=/Trash Arsip Ijazah
DROPBOX_SKL_FOLDER=/Arsip SKL
DROPBOX_TRASH_SKL_FOLDER=/Trash Arsip SKL
DROPBOX_MAIN_FOLDER_BERKAS=/Berkas Siswa
DROPBOX_TRASH_FOLDER_BERKAS=/Trash Berkas Siswa
DROPBOX_MAIN_FOLDER_ARSIP_BERKAS=/Arsip Berkas Siswa
DROPBOX_ARSIP_BERKAS_SUBFOLDER_FORMAT=Kelas %s TA %s

# Google Drive Settings
DRIVE_IMPERSONATION_EMAIL=admin@your-domain.sch.id
DRIVE_TARGET_FOLDER_NAME=Arsip Ijazah
GOOGLE_DRIVE_TRASH_FOLDER_NAME=Trash Arsip Ijazah
DRIVE_TARGET_FOLDER_ID=your_gdrive_folder_id
GOOGLE_DRIVE_TRASH_FOLDER_ID=your_gdrive_trash_id
DRIVE_SKL_FOLDER_NAME=Arsip SKL
GOOGLE_DRIVE_TRASH_SKL_FOLDER_NAME=Trash Arsip SKL
DRIVE_SKL_FOLDER_ID=your_gdrive_skl_folder_id
GOOGLE_DRIVE_TRASH_SKL_FOLDER_ID=your_gdrive_skl_trash_id
GOOGLE_CREDENTIALS_JSON={"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}

# IDCloudHost Settings
IDCLOUDHOST_MAIN_FOLDER=/Arsip Ijazah
IDCLOUDHOST_TRASH_FOLDER=/Trash Arsip Ijazah
IDCLOUDHOST_SKL_FOLDER=/Arsip SKL
IDCLOUDHOST_TRASH_SKL_FOLDER=/Trash Arsip SKL

############################################################
# OCR ENGINE BRIDGE (Python)
############################################################
OCR_SCRIPT_PATH=./backend/ocr_engine/main_controller.py
OCR_PYTHON_PATH=./.venv/bin/python

############################################################
# MULTIPART UPLOAD SIZE LIMITS (in Megabytes)
############################################################
MAX_UPLOAD_SIZE_MB_FILE_IJAZAH=2
MAX_UPLOAD_SIZE_MB_FILE_SKL=1
MAX_UPLOAD_SIZE_MB_BERKAS_SISWA=1
```

### B. Rekomendasi Template: `.env.local.example` (Frontend Next.js)
```bash
# Public URL accessed by client-side browser
NEXT_PUBLIC_API_URL=http://localhost:8084

# Internal URL accessed by Next.js BFF server-side proxy
INTERNAL_API_URL=http://localhost:8084
```

---

## 10. Audit Recommendations for Future Engineering (Strictly Advisory)

> [!NOTE]
> Selaras dengan aturan **STRICT READ-ONLY AUDIT**, poin-poin di bawah ini dicatat semata-mata sebagai rekomendasi rekayasa masa depan dan **tidak diimplementasikan** pada audit ini:

1. **Immediate Credential Revocation:** Segera lakukan *revoke & rotate* untuk Google Service Account Key, Dropbox App Refresh Token, dan JWT Secret yang saat ini ter-commit pada `backend/env_copy`.
2. **Gitignore Rectification:** Tambahkan aturan `*env_copy*`, `*.local`, dan `*credentials*.json` ke dalam `.gitignore` root dan subfolder.
3. **CORS Hardening:** Hapus *dynamic origin reflection* pada `cors.go` dan gantikan dengan pemeriksaan daftar putih eksplisit (*explicit origin whitelist*) yang dapat dibaca melalui variabel lingkungan `CORS_ALLOWED_ORIGINS`.
4. **Parameterize Backend Port:** Ubah `r.Run(":8084")` di `main.go` agar membaca variabel lingkungan `PORT` dengan fallback `8084`.
5. **Database Connection Pooling:** Tambahkan konfigurasi `sqlDB.SetMaxOpenConns(25)`, `sqlDB.SetMaxIdleConns(10)`, dan `sqlDB.SetConnMaxLifetime(5 * time.Minute)` pada `backend/config/db.go`.
6. **Remove Sensitive Stdout Logging:** Hapus perintah `fmt.Println` yang mencetak kredensial Google pada `backend/helper/uploadToDrive.go`.
7. **Database Name Synchronization:** Samakan fallback nama database di `db.go:18` menjadi `"arsip_digital"` (underscore) sesuai nama database aktual di MySQL.
