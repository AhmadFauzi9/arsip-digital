# Integration Points & Cross-Service Map

Audit Checkpoint: **Batch 13 Completed (Phase 11 — Integration Points & Cross-Service Map)**  
Repository Source: `D:\arsip-digital_gemini`  
Status: **READ-ONLY AUDIT — TERVERIFIKASI KODE SUMBER**

---

## 1. Topologi Arsitektur & Batas Layanan (Cross-Service Boundaries)

Aplikasi Arsip Digital dibangun dengan model arsitektur *decoupled* multi-layanan yang menghubungkan frontend modern Next.js, backend RESTful Go Gin, worker OCR berbasis Python, in-memory cache Redis, basis data relasional MySQL, serta penyedia penyimpanan *multi-cloud*.

```mermaid
flowchart TD
    subgraph ClientZone ["Zona Pengguna (Browser Client)"]
        Browser["Web Browser (React 19 / Client Components)"]
    end

    subgraph BFFZone ["BFF Layer (Next.js 15.5.2 - Node.js Runtime)"]
        NextMW["Next.js Route Middleware (middleware.js)"]
        BFF["BFF API Proxy Handlers (/api/*)"]
        CookieStore["Cookie Jar (HttpOnly JWT, role, last_seen)"]
    end

    subgraph BackendZone ["Core Service (Go 1.24 Gin Engine - Port 8084)"]
        GinRouter["Gin HTTP Router & Role Middleware"]
        Controllers["Feature Controllers (CRUD, Batch, Logs)"]
        AsyncGoroutine["Goroutine Background Worker (processBatchSKLAsync)"]
        StorageDispatcher["Storage Dispatcher (helper.storageHandler)"]
    end

    subgraph AuxServices ["Layanan Pembantu & Eksekusi"]
        PyOCR["Python 3.10+ OCR Engine (ocr_engine/main_controller.py)"]
        RedisServer[("Redis Server 6379 (batch_progress cache)")]
        MySQLDB[("MySQL Database 3306 (arsip-digital / arsip_digital)")]
    end

    subgraph CloudStorage ["Penyedia Cloud Storage Eksternal"]
        Dropbox["Dropbox API v2 (OAuth2 Refresh Token)"]
        GDrive["Google Drive API v3 (Service Account JSON)"]
        IDCloud["IDCloudHost Storage (Simulasi / Local Mock)"]
    end

    Browser <-->|HTTP / JSON / FormData / Blob| BFF
    Browser <-->|HttpOnly Cookies| NextMW
    BFF <-->|HTTP REST / Authorization Bearer| GinRouter
    GinRouter --> Controllers
    Controllers --> AsyncGoroutine
    Controllers <-->|SQL Queries & AutoMigrate| MySQLDB
    Controllers <-->|Ping / Get Key / Status Poll| RedisServer
    AsyncGoroutine -->|os/exec Subprocess CLI| PyOCR
    AsyncGoroutine <-->|Set Key / Update Progress| RedisServer
    Controllers --> StorageDispatcher
    AsyncGoroutine --> StorageDispatcher
    StorageDispatcher <-->|HTTPS API Streaming| Dropbox
    StorageDispatcher <-->|HTTPS Google Client Library| GDrive
    StorageDispatcher <-->|Local Disk File Write /tmp| IDCloud
```

---

## 2. Spesifikasi Titik Integrasi Antarlayanan

### IP-01: Browser Client $\leftrightarrow$ Next.js 15 BFF Proxy
- **Protokol:** HTTP/1.1 dan HTTP/2 via browser `fetch` / `XMLHttpRequest`.
- **Mekanisme Autentikasi:** Cookie HttpOnly (`token`, `role`, `session_start`, `last_seen`) yang diatur oleh BFF saat login berhasil.
- **Proteksi CSRF (TERKONFIRMASI):**
  - Diimplementasikan pada [`frontend/src/utils/serverAuth.js:49-68`](file:///D:/arsip-digital_gemini/frontend/src/utils/serverAuth.js#L49-L68) dan [`frontend/src/middleware.js:45-63`](file:///D:/arsip-digital_gemini/frontend/src/middleware.js#L45-L63).
  - Metode mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) divalidasi menggunakan header `Sec-Fetch-Site` (`same-origin` atau `same-site`). Jika tidak ada, header `Origin` dicocokkan dengan origin request. Jika tidak cocok, request diblokir dengan HTTP 403.
- **Kontrak Payload Data:**
  - Standard JSON untuk seluruh pembacaan tabel dan mutasi data.
  - `multipart/form-data` untuk upload single dan batch (Ijazah, SKL, Berkas Siswa).
  - Binary `blob` untuk preview PDF dan download file arsip ZIP.
- **Paginasi & Sorting Sisi Klien:**
  - Sebagian besar halaman arsip (Ijazah, SKL, Logs) mengambil seluruh data dari server sekaligus via endpoint `/list`, kemudian paginasi, pencarian, dan penyortiran dilakukan sepenuhnya di memori browser pengguna melalui [`filterAndSort.js`](file:///D:/arsip-digital_gemini/frontend/src/utils/filterAndSort.js).

---

### IP-02: Next.js BFF Proxy $\leftrightarrow$ Go Gin Backend
- **Protokol:** HTTP/1.1 via internal server-to-server fetch (`http://localhost:8084`).
- **Mekanisme Autentikasi (TERKONFIRMASI):**
  - BFF proxy mengekstrak nilai cookie `token`, lalu menyuntikkannya ke header permintaan backend:
    `Authorization: Bearer <jwt_token>`.
  - Backend Gin [`backend/middleware/authMiddleware.go`](file:///D:/arsip-digital_gemini/backend/middleware/authMiddleware.go) memverifikasi tanda tangan HMAC-SHA256 token menggunakan `JWT_SECRET`, mengekstrak `user_id` dan `role`, lalu memuat record pengguna dari database.
- **Penerusan Multipart/Form-Data (TERKONFIRMASI):**
  - Pada request upload (misal: [`api/skl/upload_batch/route.js:18-38`](file:///D:/arsip-digital_gemini/frontend/src/app/api/skl/upload_batch/route.js#L18-L38)), BFF merekonstruksi form data baru menggunakan `new FormData()`, memetakan seluruh field (`data_excel`, `zip_file`), dan meneruskannya ke backend Go tanpa mendefinisikan boundary header secara manual (dikelola oleh runtime Node.js).
- **Streaming Binary Respon (TERKONFIRMASI):**
  - Pada peninjauan file (misal: [`api/ijazah/view/[id]/[filename]/route.js:51-56`](file:///D:/arsip-digital_gemini/frontend/src/app/api/ijazah/view/%5Bid%5D/%5Bfilename%5D/route.js#L51-L56)), BFF membaca buffer byte respon Go backend via `backendResponse.arrayBuffer()`, lalu mengalirkannya ke browser dengan header `Content-Type: application/pdf` dan `Content-Disposition: inline`.
- **Kesenjangan Kontrak Rute & Path Mismatch (TERKONFIRMASI):**
  - **Register User (Double Prefix):** Next.js BFF memanggil `${BACKEND_URL}/api/register`. Backend Gin [`authRoutes.go:88-90`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L88-L90) mendaftarkannya dalam grup bertingkat `adminZone.Group("/api")`, sehingga endpoint aktif backend adalah `/api/api/register`. Panggilan via BFF menghasilkan **HTTP 404**.
  - **Hapus Permanen SKL (Segmen Terbalik):** Next.js BFF memanggil `${BACKEND_URL}/api/skl/delete/permanent/:id`. Backend Gin [`authRoutes.go:162`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L162) meregistrasikan `/api/skl/permanent/delete/:id`. Panggilan via UI menghasilkan **HTTP 404**.
  - **Missing Proxies (TIDAK DITEMUKAN):** Tidak ada berkas proxy Next.js untuk `/api/settings` dan `/api/master/kelas`, serta tidak ada handler `POST/PUT/DELETE` untuk `/api/master/tahun`.

---

### IP-03: Go Gin Backend $\leftrightarrow$ Python 3 OCR Engine
- **Protokol:** Inter-Process Communication (IPC) via `os/exec.Command` Subprocess.
- **Lokasi Kode Eksekutor:** [`backend/helper/scanOCR.go:40`](file:///D:/arsip-digital_gemini/backend/helper/scanOCR.go#L40).
- **Kontrak Pemanggilan:**
  ```go
  cmd := exec.Command(pythonPath, ocrScriptPath, filePath)
  ```
  - `pythonPath`: Dikonfigurasi dari `OCR_PYTHON_PATH` (default: `"python3"`).
  - `ocrScriptPath`: Dikonfigurasi dari `OCR_SCRIPT_PATH` (default: `GetRootDir()/ocr_engine/main_controller.py`).
  - `filePath`: Path absolut berkas PDF lokal yang diekstrak di disk.
- **Kontrak Komunikasi Antar-Bahasa:**
  - **Logging & Tracing:** Script Python [`main_controller.py:18-20`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py#L18-L20) menulis log ke `sys.stderr` dengan prefiks `[PYTHON]`. Go menangkap `stderr` buffer dan mencetaknya ke konsol terminal backend untuk keperluan debugging.
  - **Data Hasil Ekstraksi:** Script Python mencetak tepat satu objek JSON ke `sys.stdout` ([`main_controller.py:133`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py#L133)).
  - **Sanitasi Output di Go (TERKONFIRMASI):** Go melakukan pemotongan string di luar kurung kurawal pertama `{` dan kurung kurawal terakhir `}` untuk mengeliminasi pesan peringatan MuPDF/Poppler, lalu melakukan `json.Unmarshal` ke struct [`models.OCRResult`](file:///D:/arsip-digital_gemini/backend/models/ocr_result.go).
- **Kerapuhan Portabilitas Lingkungan (TERKONFIRMASI):**
  - File template lingkungan [`backend/env_copy:128-129`](file:///D:/arsip-digital_gemini/backend/env_copy#L128-L129) dan baris diagnostik bootstrap [`backend/main.go:91`](file:///D:/arsip-digital_gemini/backend/main.go#L91) secara eksplisit mendefinisikan path Linux:
    `/home/jipau/arsip-digital/.venv/bin/python`.
    Path ini dipastikan gagal jika dijalankan pada host Windows saat ini tanpa penyesuaian nilai environment variable.

---

### IP-04: Go Gin Backend $\leftrightarrow$ Redis Service
- **Protokol:** Redis Protocol (RESP) via `github.com/go-redis/redis/v8` (default: `localhost:6379`).
- **Lokasi Inisialisasi:** [`backend/config/redis.go:18-63`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L18-L63).
- **Ketergantungan Fatal Saat Bootstrap (CRITICAL FLAW — TERKONFIRMASI):**
  - Pada [`backend/config/redis.go:56-60`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L56-L60):
    ```go
    pong, err := RedisClient.Ping(ctx).Result()
    if err != nil {
        log.Fatalf("GAGAL: Tidak dapat terhubung ke Redis di %s. Error: %v", redisAddr, err)
    }
    ```
  - **`log.Fatalf` langsung mengeksekusi `os.Exit(1)`**. Jika service Redis tidak berjalan saat backend dinyalakan, backend Go **langsung berhenti seketika** sebelum server HTTP Gin dimulai.
- **Kontrak Key-Value & Polling Status:**
  - Key: `batch_progress:<batch_id>` (String).
  - Value: JSON object berisi `{ "status": "processing"|"completed", "percentage": int, "files_sukses": int, "files_gagal": int, "total_files": int }`.
  - Akses Status: Controller [`statusBatchController.go:15-40`](file:///D:/arsip-digital_gemini/backend/controllers/statusBatchController.go#L15-L40) membaca key ini. Jika Redis nil, mengembalikan HTTP 404; jika ada error internal Redis, mengembalikan HTTP 500.

---

### IP-05: Go Gin Backend $\leftrightarrow$ MySQL Database (GORM)
- **Protokol:** MySQL Native Protocol via `gorm.io/driver/mysql` (default port: `3306`).
- **Lokasi Inisialisasi:** [`backend/config/db.go:13-30`](file:///D:/arsip-digital_gemini/backend/config/db.go#L13-L30).
- **Format DSN:**
  `%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local`
- **Konfigurasi Pool Koneksi Tidak Diatur (TERKONFIRMASI):**
  - Parameter `sql.DB` pool (`SetMaxOpenConns`, `SetMaxIdleConns`, `SetConnMaxLifetime`) sama sekali **tidak dikonfigurasi**. Sistem memakai nilai bawaan database/sql Go (koneksi open tak terbatas, idle maks 2). Kondisi ini berisiko mengalami *Too many connections* ketika frontend melakukan *client-side batch looping*.
- **AutoMigrate Otomatis (TERKONFIRMASI):**
  - Pada [`backend/main.go:101-126`](file:///D:/arsip-digital_gemini/backend/main.go#L101-L126), GORM mengeksekusi `AutoMigrate` pada 18 struct model saat startup. Jika koneksi database gagal, inisialisasi menghasilkan `panic`.
- **Inkonsistensi Nama Database Default (TERKONFIRMASI):**
  - Nilai fallback di [`config/db.go:18`](file:///D:/arsip-digital_gemini/backend/config/db.go#L18) adalah `"arsip-digital"` (tanda hubung strip).
  - Nilai di [`backend/env_copy:8`](file:///D:/arsip-digital_gemini/backend/env_copy#L8) adalah `"arsip_digital"` (tanda garis bawah underscore).
  - Jika file `.env` tidak ada dan fallback terpicu, koneksi database gagal karena nama database tidak cocok.

---

### IP-06: Go Gin Backend $\leftrightarrow$ Cloud Storage Providers
Pengiriman berkas ditangani oleh dispatcher terpusat pada [`backend/helper/storageHandler.go:22-39`](file:///D:/arsip-digital_gemini/backend/helper/storageHandler.go#L22-L39):

| Storage Provider | Driver / Library Go | Protokol & Mekanisme Autentikasi | Lokasi Konfigurasi & Status Operasional | Klasifikasi Bukti |
|---|---|---|---|---|
| **Dropbox** | `github.com/dropbox/dropbox-sdk-go-unofficial/v6` + Raw HTTP Client | HTTPS REST API (`content.dropboxapi.com`). Menggunakan `DROPBOX_REFRESH_TOKEN` dengan mekanisme auto-refresh token in-memory jika access token kedaluwarsa (berlaku 4 jam). | [`backend/helper/dropbox.go`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go). **Provider operasional utama (default).** | **TERKONFIRMASI** |
| **Google Drive v3** | `google.golang.org/api/drive/v3` | HTTPS REST API Google Cloud. Menggunakan JSON Service Account (`GOOGLE_CREDENTIALS_JSON`) dan delegasi otoritas domain-wide (`DRIVE_IMPERSONATION_EMAIL`). | [`backend/helper/uploadToDrive.go`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go). Kredensial service account tersimpan di `env_copy`. | **TERKONFIRMASI** |
| **IDCloudHost** | Standar Go `os`, `io`, `net/http` | **Simulasi / Mock Lokal (Bukan S3 Aktif).** Fungsi `UploadToIdCloudHost` menulis berkas ke disk lokal `/tmp/upload_idcloudhost/...` dan mengembalikan tautan statis dummy. | [`backend/helper/idCloudHost.go:18-54`](file:///D:/arsip-digital_gemini/backend/helper/idCloudHost.go#L18-L54). Tidak ada integrasi aktif ke S3 API IDCloudHost. | **TERKONFIRMASI** |

---

## 3. Ketidaksesuaian Kontrak Data & Serialisasi (Data Casing Mismatches)

Perbedaan konvensi penamaan field JSON antara model-model entitas Go backend memaksa komponen frontend menggunakan pola defensif:

| Modul Data | Struct Go Backend | Tagging JSON di Struct Go | Format JSON yang Dikirim ke Frontend | Akses Properti di Frontend |
|---|---|---|---|---|
| **Arsip Ijazah** | [`models.ArsipIjazah`](file:///D:/arsip-digital_gemini/backend/models/arsip_ijazahs.go#L10) | **Tidak ada tag json** (kecuali `storage_type`) | **PascalCase** (`NamaSiswa`, `NISN`, `TempatLahir`, `NoIjazah`) | `item.NamaSiswa`, `item.NISN`, `item.Kelas` |
| **Arsip SKL** | [`models.SKL`](file:///D:/arsip-digital_gemini/backend/models/skl.go#L9) | **Tidak ada tag json** (kecuali `storage_type`) | **PascalCase** (`NamaSiswa`, `NISN`, `TempatLahir`, `TahunLulus`) | `item.NamaSiswa`, `item.NISN`, `item.Kelas` |
| **Berkas Siswa** | [`models.BerkasSiswa`](file:///D:/arsip-digital_gemini/backend/models/berkas_siswa.go#L10) | **Ada tag `json:"..."` lengkap** | **snake_case** (`id`, `nama_siswa`, `has_ijazah_depan`, `has_kk`) | `item.nama_siswa`, `item.has_ijazah_depan` |
| **Log Upload** | [`models.LogUploadFileSKL`](file:///D:/arsip-digital_gemini/backend/models/log_upload_file_skl.go) | **Tidak ada tag json** | **PascalCase** (`BatchID`, `NamaFile`, `Keterangan`, `StartTime`) | Menggunakan helper [`safeGet(item, 'NamaFile', 'nama_file')`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/log_upload_skl/page.jsx#L18-L26) |

---

## 4. Matriks Silang Variabel Lingkungan (.env Cross-Reference Matrix)

Berdasarkan pembacaan seluruh kode backend dan frontend, berikut daftar lengkap 32 variabel lingkungan, komponen pengguna, nilai fallback kode, dan keberadaannya pada template konfigurasi:

| Nama Variabel Lingkungan | Komponen Konsumen | Nilai Default Fallback Kode | Keberadaan di `backend/env_copy` | Tingkat Risiko Operasional / Keamanan | Klasifikasi Bukti |
|---|---|---|---|---|---|
| `JWT_SECRET` | Backend (`main.go`, `authMiddleware.go`) | Tidak ada (Panic jika kosong) | Ada (Plaintext hardcoded secret) | **KRITIS:** Kunci rahasia tersimpan di repositori. | **TERKONFIRMASI** |
| `DB_HOST` | Backend (`config/db.go`) | `"localhost"` | Ada (`localhost`) | Normal | **TERKONFIRMASI** |
| `DB_PORT` | Backend (`config/db.go`) | `"3306"` | Ada (`3306`) | Normal | **TERKONFIRMASI** |
| `DB_USER` | Backend (`config/db.go`) | `"root"` | Ada (`jipau`) | Perbedaan konfigurasi dengan default | **TERKONFIRMASI** |
| `DB_PASSWORD` | Backend (`config/db.go`) | `""` | Ada (`J1pauG!ft123`) | **TINGGI:** Password basis data terbuka di repositori. | **TERKONFIRMASI** |
| `DB_NAME` | Backend (`config/db.go`) | `"arsip-digital"` (strip) | Ada (`arsip_digital` - underscore) | **TINGGI:** Ketidakcocokan nama database default vs env. | **TERKONFIRMASI** |
| `REDIS_ADDR` | Backend (`config/redis.go`) | `"localhost:6379"` | Ada (`localhost:6379`) | **KRITIS:** Kegagalan koneksi membuat server crash saat boot. | **TERKONFIRMASI** |
| `REDIS_PASSWORD` | Backend (`config/redis.go`) | `""` | Dikomentari | Normal | **TERKONFIRMASI** |
| `REDIS_DB` | Backend (`config/redis.go`) | `0` | Dikomentari (0) | Normal | **TERKONFIRMASI** |
| `REDIS_POOL_SIZE` | Backend (`config/redis.go`) | `10` | Ada (`10`) | Normal | **TERKONFIRMASI** |
| `DEFAULT_STORAGE_TYPE` | Backend (`main.go`, `storageTypeGetter.go`) | `"DROPBOX"` | Ada (`DROPBOX`) | Normal | **TERKONFIRMASI** |
| `DROPBOX_APP_KEY` | Backend (`helper/dropbox.go`, `main.go`) | `""` | Ada (Kredensial asli) | **TINGGI:** Kredensial aplikasi Dropbox terbuka. | **TERKONFIRMASI** |
| `DROPBOX_APP_SECRET` | Backend (`helper/dropbox.go`, `main.go`) | `""` | Ada (Kredensial asli) | **TINGGI:** Kredensial rahasia Dropbox terbuka. | **TERKONFIRMASI** |
| `DROPBOX_REFRESH_TOKEN` | Backend (`helper/dropbox.go`) | `""` | Ada (Token asli) | **KRITIS:** Refresh token Dropbox aktif tersimpan plaintext. | **TERKONFIRMASI** |
| `DROPBOX_ACCESS_TOKEN` | Backend (`helper/dropbox.go`) | `""` | Ada (Dikosongkan, diisi auto) | Normal | **TERKONFIRMASI** |
| `DROPBOX_MAIN_FOLDER` | Backend (`helper/dropbox.go`) | `"/Arsip Ijazah"` | Ada (`/Arsip Ijazah`) | Normal | **TERKONFIRMASI** |
| `DROPBOX_TRASH_FOLDER` | Backend (`helper/dropbox.go`) | `"/Trash Arsip Ijazah"` | Ada (`/Trash Arsip Ijazah`) | Normal | **TERKONFIRMASI** |
| `DROPBOX_SKL_FOLDER` | Backend (`helper/dropbox.go`) | `"/Arsip SKL"` | Ada (`/Arsip SKL`) | Normal | **TERKONFIRMASI** |
| `DROPBOX_TRASH_SKL_FOLDER` | Backend (`helper/dropbox.go`) | `"/Trash Arsip SKL"` | Ada (`/Trash Arsip SKL`) | Normal | **TERKONFIRMASI** |
| `DROPBOX_MAIN_FOLDER_BERKAS` | Backend (`helper/folders.go`) | `"/Berkas Siswa"` | Ada (`/Berkas Siswa`) | Normal | **TERKONFIRMASI** |
| `DROPBOX_TRASH_FOLDER_BERKAS` | Backend (`helper/folders.go`) | `"/Trash Berkas Siswa"` | Ada (`/Trash Berkas Siswa`) | Normal | **TERKONFIRMASI** |
| `DROPBOX_MAIN_FOLDER_ARSIP_BERKAS` | Backend (`helper/folders.go`) | `"/Arsip Berkas Siswa"` | Ada (`/Arsip Berkas Siswa`) | Normal | **TERKONFIRMASI** |
| `GOOGLE_CREDENTIALS_JSON` | Backend (`helper/uploadToDrive.go`) | `""` | Ada (RSA Private Key Lengkap) | **KRITIS:** Private key Service Account Google terbuka. | **TERKONFIRMASI** |
| `DRIVE_IMPERSONATION_EMAIL` | Backend (`helper/uploadToDrive.go`) | `""` | Ada (`mtsalamiriyyah@...`) | Normal | **TERKONFIRMASI** |
| `DRIVE_TARGET_FOLDER_ID` | Backend (`helper/uploadToDrive.go`) | `""` | Ada (ID folder Google Drive) | Normal | **TERKONFIRMASI** |
| `DRIVE_SKL_FOLDER_ID` | Backend (`helper/uploadToDrive.go`) | `""` | Ada (Dummy ID string) | Normal | **TERKONFIRMASI** |
| `OCR_SCRIPT_PATH` | Backend (`helper/scanOCR.go`) | `GetRootDir()/ocr_engine/...` | Ada (`/home/jipau/.../main_controller.py`) | **TINGGI:** Hardcoded absolute Linux path di Windows. | **TERKONFIRMASI** |
| `OCR_PYTHON_PATH` | Backend (`helper/scanOCR.go`) | `"python3"` | Ada (`/home/jipau/.../.venv/bin/python`) | **TINGGI:** Hardcoded Linux venv path di Windows. | **TERKONFIRMASI** |
| `MAX_UPLOAD_SIZE_MB_FILE_IJAZAH` | Backend (`controllers`) | `2` | Ada (`2`) | Normal | **TERKONFIRMASI** |
| `MAX_UPLOAD_SIZE_MB_FILE_SKL` | Backend (`controllers`) | `1` | Ada (`1`) | Normal | **TERKONFIRMASI** |
| `NEXT_PUBLIC_APP_URL` | Frontend (`utils/config.js`) | `"http://localhost:3000"` | Ada di `frontend/env copy.local` | Normal | **TERKONFIRMASI** |
| `NEXT_PUBLIC_BACKEND_URL` | Frontend (`utils/config.js`) | `"http://localhost:8084"` | Tidak ada (`BACKEND_URL` tanpa prefix) | **SEDANG:** Di `env copy.local` tertulis `BACKEND_URL`. | **TERKONFIRMASI** |

---

## 5. Analisis Ketahanan Sistem (Resilience, Timeouts, Retries & Error Cascades)

### 5.1. Ketiadaan Batas Waktu Permintaan (Zero Timeout Configuration)
1. **Next.js BFF Fetch Handlers (TERKONFIRMASI):**
   - Seluruh pemanggilan `fetch(backendApi(...))` di folder `frontend/src/app/api/**` tidak mendefinisikan `AbortSignal.timeout()` atau controller pembatalan.
   - Jika proses ekstraksi file ZIP atau OCR di backend Go mengalami beban berat atau deadlock, koneksi BFF akan menggantung tanpa batas waktu standar.
2. **Go Database & Subprocess Execution (TERKONFIRMASI):**
   - Query GORM (`config.DB.Where(...).Find(...)`) dieksekusi tanpa `c.Request.Context()` timeout.
   - Pemanggilan subprocess Python pada [`helper/scanOCR.go:40`](file:///D:/arsip-digital_gemini/backend/helper/scanOCR.go#L40) menggunakan `exec.Command` biasa, bukan `exec.CommandContext(ctx, ...)`. Jika engine Python mengalami hang, goroutine worker Go akan menggantung selamanya (*goroutine leak*).

### 5.2. Ketiadaan Mekanisme Percobaan Ulang (Zero Retry Logic)
- Baik di lapisan Next.js BFF maupun di Go HTTP client (`http.DefaultClient`), **tidak ditemukan implementasi retry logic** (0 retries). Jika terjadi gangguan jaringan sesaat (*transient network glitch*) saat mengunggah ke Dropbox atau saat BFF menembak backend, operasi langsung digagalkan seketika (*fail-fast tanpa recovery*).

### 5.3. Diagram Propagasi Kegagalan (Failure Cascade Diagram)

```mermaid
flowchart TD
    subgraph Failures ["Titik Kegagalan Potensial"]
        F1["Redis Mati / Unreachable"]
        F2["Backend Go Mati / Crash"]
        F3["Python OCR Crash / Freeze"]
        F4["Token Dropbox Expired & Refresh Gagal"]
        F5["Missing BFF Proxy (/api/settings)"]
    end

    subgraph Impact ["Dampak Langsung pada Sistem"]
        I1["log.Fatalf() -> Backend Crash Total saat Bootstrap"]
        I2["Next.js fetch throw ECONNREFUSED -> Return HTTP 500"]
        I3["Goroutine Menggantung -> Redis Progress Macet di X%"]
        I4["Upload File Gagal -> Dicatat ke log_upload_file_*"]
        I5["Next.js Router Return HTTP 404 Not Found Langsung"]
    end

    subgraph UserExp ["Pengalaman Pengguna di Browser"]
        U1["Aplikasi Mati Total (HTTP 502 / Offline)"]
        U2["Modal Error: 'Internal Server Error'"]
        U3["Floating Progress Bar Berputar Selamanya"]
        U4["Modal Peringatan: 'Upload Ada Gagal, Cek Log'"]
        U5["Dropdown / Halaman Kosong atau Blank Error"]
    end

    F1 --> I1 --> U1
    F2 --> I2 --> U2
    F3 --> I3 --> U3
    F4 --> I4 --> U4
    F5 --> I5 --> U5
```

---

## 6. Rekomendasi Audit & Pekerjaan Masa Depan (Future Work Only)

> [!NOTE]
> Seluruh rekomendasi di bawah ini dicatat secara eksklusif sebagai temuan arsitektur untuk tim pengembang pada masa mendatang. **Sesuai aturan audit STRICT READ-ONLY, tidak ada perubahan kode atau konfigurasi yang dilakukan pada repositori ini.**

1. **Dekoupling Ketergantungan Kritis Redis saat Startup:**
   - Mengubah `log.Fatalf` pada `config/redis.go` menjadi `log.Printf` peringatan (graceful degradation) agar backend tetap dapat beroperasi melayani login, profil, dan CRUD reguler meskipun service Redis sedang mati.
2. **Standardisasi Timeout dan Context Cancellation:**
   - Menambahkan `signal: AbortSignal.timeout(15000)` (15 detik) pada setiap pemanggilan `fetch` di Next.js BFF.
   - Mengubah `exec.Command` di `helper/scanOCR.go` menjadi `exec.CommandContext(ctx, ...)` dengan batas waktu wajar (misal: 60 detik per file PDF) untuk mencegah goroutine hang permanen.
3. **Harmonisasi Penamaan Variabel Lingkungan & Pengamanan Kredensial:**
   - Menyalin dan mengaktifkan file konfigurasi resmi (`.env` dan `.env.local`) dari template backup tanpa mengekspos private key plaintext ke version control.
   - Menyelaraskan nama database default (`arsip_digital`) dan nama variabel URL frontend (`NEXT_PUBLIC_BACKEND_URL`).
4. **Standardisasi JSON Casing Struct Model:**
   - Menambahkan tag `json:"..."` dalam format `snake_case` konsisten pada seluruh struct entitas backend Go ([`ArsipIjazah`](file:///D:/arsip-digital_gemini/backend/models/arsip_ijazahs.go), [`SKL`](file:///D:/arsip-digital_gemini/backend/models/skl.go), [`LogUploadFileSKL`](file:///D:/arsip-digital_gemini/backend/models/log_upload_file_skl.go)) agar frontend tidak perlu menggunakan fungsi defensif `safeGet`.
5. **Konfigurasi Pool Koneksi Basis Data MySQL:**
   - Mengonfigurasi `sqlDB.SetMaxOpenConns(25)`, `sqlDB.SetMaxIdleConns(10)`, dan `sqlDB.SetConnMaxLifetime(5 * time.Minute)` pada `config/db.go` untuk menjamin stabilitas konkurensi.
