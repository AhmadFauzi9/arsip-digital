# CHATGPT HANDOFF: Audit Continuity & Context Bridge

> **Audit Context Bridge Document**  
> **Project:** `arsip-digital_gemini`  
> **Current Audit Checkpoint:** Batch 16 Completed (Phase 15 — Security Review)  
> **Next Active Scope:** Batch 17 — Phase 16: Operational Runbook (`docs/project-map/16-operational-runbook.md`)  
> **Operating Mode:** STRICT READ-ONLY AUDIT  
> **Authoritative State Source:** [`docs/project-map/AUDIT_PROGRESS.md`](file:///D:/arsip-digital_gemini/docs/project-map/AUDIT_PROGRESS.md)

---

## 1. Purpose

Dokumen ini berfungsi sebagai **jembatan konteks (*context bridge*)** resmi antara sesi percakapan ChatGPT dan asisten eksekusi Antigravity. Ketika percakapan ChatGPT sebelumnya telah mencapai batas panjang konteks (*context window limit*), pengguna dapat memulai percakapan baru di ChatGPT dengan menyertakan dokumen handoff ini.

Tujuan utama dokumen ini adalah:
1. **Mempertahankan Status & Checkpoint Audit:** Mencegah ChatGPT baru mengulang fase audit yang telah selesai (*completed phases*) atau kehilangan jejak batch yang sedang aktif.
2. **Menegakkan Tata Kelola Audit (*Audit Governance*):** Memastikan prinsip **STRICT READ-ONLY** tetap ditegakkan tanpa toleransi di setiap percakapan baru.
3. **Merangkum Temuan Kritis Arsitektural & Keamanan:** Menyediakan ringkasan eksekutif berbasis bukti yang telah divalidasi (*evidence-backed findings*) tanpa mengekspos rahasia atau data sensitif.
4. **Memberikan Panduan Operasional Presisi:** Menyediakan instruksi langkah-demi-langkah, aturan izin eksekusi (*permission prompt rules*), dan templat *prompt* siap-salin (*ready-to-copy prompt*) untuk melanjutkan audit secara mulus.

---

## 2. Project Identity

| Parameter | Identifikasi Sistem | Keterangan Teknis |
|---|---|---|
| **Nama Proyek / Repositori** | `arsip-digital_gemini` | Sistem Informasi Manajemen & Pengarsipan Digital Dokumen Kelulusan dan Berkas Siswa. |
| **Lokasi Repositori Host** | `D:\arsip-digital_gemini` | Windows OS environment host. |
| **Domain Aplikasi** | Institusi Pendidikan / Sekolah | Pengelolaan Ijazah, SKL (Surat Keterangan Lulus), Berkas Siswa Aktif & Arsip, Rollover Akademik, dan Manajemen Siswa/Kelas/Tahun. |
| **Arsitektur Utama** | **BFF + Microservices-style Monolith** | Frontend Next.js bertindak sebagai Backend-For-Frontend (BFF proxy), mem-forward request ke Backend Go/Gin, didukung Python OCR subprocess, Redis, MySQL, dan Multi-Cloud Storage. |
| **Frontend Stack** | **Next.js 15.5.2 (App Router)** | React 19, Tailwind CSS, Lucide React, Context API (`UserContext`, `DashboardContext`, `UploadContext`), SheetJS/xlsx. Binding: `http://localhost:3000`. |
| **Backend Stack** | **Go 1.24 + Gin 1.10.1** | GORM 1.30.0, golang-jwt/jwt/v5, bcrypt (cost 14). Port hardcoded: `:8084` (`http://localhost:8084`). |
| **Database** | **MySQL 8.0** | DSN: `root:***@tcp(127.0.0.1:3306)/arsip_digital?charset=utf8mb4&parseTime=True&loc=Local`. |
| **Caching & Batch State** | **Redis 7** | Binding: `127.0.0.1:6379`. Mandatory ping on startup (`log.Fatalf` jika offline). |
| **OCR Engine Bridge** | **Python 3 Subprocess** | PyMuPDF (fitz) + Tesseract OCR via `backend/ocr_engine/main_controller.py`. Hardcoded Linux path: `/home/jipau/arsip-digital/.venv/bin/python`. |
| **Cloud Storage** | **Multi-Provider Dispatcher** | Dropbox API v2 (aktif), Google Drive Service Account (terkonfigurasi), IDCloudHost (lokal mock disk). |

---

## 3. Audit Governance

Pelaksanaan audit tunduk pada aturan ketat berikut dan **TIDAK BOLEH DILANGGAR** dalam kondisi apa pun:

1. **STRICT READ-ONLY MODE:**
   - **TIDAK ADA PERUBAHAN SOURCE CODE:** Dilarang mengedit, menambah, memodifikasi, merefaktor, atau memformat file source code aplikasi (`frontend/**`, `backend/**`).
   - **TIDAK ADA PERUBAHAN KONFIGURASI:** Dilarang mengubah file environment (`.env`, `env_copy`, `env copy.local`), package manifests (`package.json`, `go.mod`), atau konfigurasi server.
   - **TIDAK ADA MUTASI DATABASE:** Dilarang menjalankan query DDL/DML, migrasi GORM AutoMigrate, seed data, truncate, atau eksekusi SQL apa pun.
   - **TIDAK ADA REMEDIASI LANGSUNG:** Seluruh bug, rute rusak, path mismatch, celah keamanan, dan technical debt hanya boleh **DIDOKUMENTASIKAN SEBAGAI REKOMENDASI AUDIT/FUTURE WORK**, bukan diperbaiki.
   - **TIDAK MENJALANKAN RUNTIME SERVER/WORKER:** Dilarang mengeksekusi `npm run dev`, `go run main.go`, worker background, atau skrip yang mengubah state lingkungan.
2. **WRITE SCOPE RESTRICTION:**
   - Satu-satunya direktori yang diizinkan untuk pembuatan atau pembaruan file adalah:  
     [`docs/project-map/`](file:///D:/arsip-digital_gemini/docs/project-map/)
   - File di luar direktori tersebut tidak boleh disentuh.
3. **NO REDACTION LEAKS:**
   - Nilai token, password, private key, JWT secret, NIK, KK, atau nama siswa riil tidak boleh disalin atau ditampilkan dalam dokumentasi.

---

## 4. Authoritative State Sources

Urutan hierarki prioritas sumber kebenaran (*hierarchy of truth*) untuk menentukan checkpoint, status, dan temuan audit adalah sebagai berikut:

```mermaid
flowchart TD
    P1["1. docs/project-map/AUDIT_PROGRESS.md (PRIORITAS TERTINGGI / CHECKPOINT OTORITATIF)"] --> P2["2. docs/project-map/12-current-status.md (STATUS MATRIKS FITUR TERBARU)"]
    P2 --> P3["3. Dokumen Fase Terbaru (15-security-review.md, 14-technical-debt.md, 13-env.md, 11-integration.md)"]
    P3 --> P4["4. Dokumen Fase Awal (00-project-overview s.d. 10-user-flow)"]
```

- **[`docs/project-map/AUDIT_PROGRESS.md`](file:///D:/arsip-digital_gemini/docs/project-map/AUDIT_PROGRESS.md):** Sumber otoritatif tunggal untuk status fase, checkpoint aktif, dan resume point berikutnya.
- **[`docs/project-map/12-current-status.md`](file:///D:/arsip-digital_gemini/docs/project-map/12-current-status.md):** Matriks status implementasi fitur, kesenjangan rute, dan ringkasan deviasi teknis terkini.
- Jika terdapat perbedaan antara dokumen fase awal dengan dokumen status terbaru, **gunakan dokumen terbaru sebagai checkpoint aktual**, namun pertahankan fakta historis dari dokumen fase awal.

---

## 5. Complete Project Map Documentation Set

Seluruh 17 dokumen audit yang telah disusun dalam repositori proyek:

1. [`docs/project-map/00-project-overview.md`](file:///D:/arsip-digital_gemini/docs/project-map/00-project-overview.md) — Ikhtisar proyek, tujuan bisnis, modul umum, dan konteks aplikasi pengarsipan.
2. [`docs/project-map/02-system-architecture.md`](file:///D:/arsip-digital_gemini/docs/project-map/02-system-architecture.md) — Arsitektur teknis, topologi jaringan, data flow, dan pemisahan tier BFF-Backend.
3. [`docs/project-map/03-frontend-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/03-frontend-map.md) — Struktur Next.js App Router, 18 rute dashboard, hooks, context, dan komponen UI.
4. [`docs/project-map/04-backend-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/04-backend-map.md) — Struktur package Go Gin, controller, model, routing zone, dan helper utilitas.
5. [`docs/project-map/05-database-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/05-database-map.md) — Pemetaan skema tabel MySQL, relasi foreign key, analisis DDL dump, dan schema drift GORM.
6. [`docs/project-map/06-api-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/06-api-map.md) — Inventaris lengkap 73 Next.js BFF proxy routes yang dipetakan ke endpoint backend Gin.
7. [`docs/project-map/07-authentication-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/07-authentication-map.md) — Alur otentikasi JWT, cookie session, bcrypt, middleware otorisasi role, dan Next middleware.
8. [`docs/project-map/08-storage-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/08-storage-map.md) — Arsitektur multi-provider storage (Dropbox, Google Drive, mock IDCloudHost) dan alur upload.
9. [`docs/project-map/09-ocr-background-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/09-ocr-background-map.md) — Alur background OCR, jembatan eksekusi Go $\leftrightarrow$ Python subprocess, dan polling status Redis.
10. [`docs/project-map/09-feature-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/09-feature-map.md) — Matriks 17 modul fitur fungsional, analisis kelengkapan end-to-end, dan daftar fitur placeholder.
11. [`docs/project-map/10-user-flow-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/10-user-flow-map.md) — Pemetaan 8 alur perjalanan pengguna (*user journeys*), interaksi UI, error state, dan edge cases.
12. [`docs/project-map/11-integration-points.md`](file:///D:/arsip-digital_gemini/docs/project-map/11-integration-points.md) — Pemetaan 6 batas integrasi lintas layanan, kontrak payload, zero-timeout, dan ketiadaan retry.
13. [`docs/project-map/12-current-status.md`](file:///D:/arsip-digital_gemini/docs/project-map/12-current-status.md) — Matriks implementasi langsung, kesenjangan rute, missing proxies, dan deviasi kode.
14. [`docs/project-map/13-environment-configuration.md`](file:///D:/arsip-digital_gemini/docs/project-map/13-environment-configuration.md) — Inventaris 32 variabel env, konfigurasi port, CORS dynamic reflection, dan eksposur kredensial.
15. [`docs/project-map/14-technical-debt.md`](file:///D:/arsip-digital_gemini/docs/project-map/14-technical-debt.md) — Evaluasi 28 temuan technical debt (TD-001 s.d. TD-028), dead code, anti-patterns, dan debt scorecard.
16. [`docs/project-map/15-security-review.md`](file:///D:/arsip-digital_gemini/docs/project-map/15-security-review.md) — Evaluasi 23 temuan keamanan komprehensif, Zip Slip, plaintext secrets, kontrol positif, dan security roadmap.
17. [`docs/project-map/AUDIT_PROGRESS.md`](file:///D:/arsip-digital_gemini/docs/project-map/AUDIT_PROGRESS.md) — Log progres audit, status tiap fase, tracking temuan, dan resume point terkini.

*Catatan:* File rencana yang belum dibuat: `01-project-history.md`, `16-operational-runbook.md`, dan `17-master-project-map.md`.

---

## 6. Completed Audit Phases

Ringkasan fase yang telah diselesaikan berdasarkan batch eksekusi:

| Batch & Fase | Target Dokumen | Status | Ringkasan Ruang Lingkup yang Diselesaikan |
|---|---|---|---|
| **Batch 1–10: Baseline Phases** | `00` s.d. `08`, `09-ocr` | **COMPLETED / BASELINE** | Inventarisasi fondasi repositori, arsitektur sistem, skema database MySQL vs GORM, pemetaan backend Gin, otentikasi JWT, multi-storage dispatcher, dan pipeline OCR Python. |
| **Batch 11 — Phase 3, 5, 9** | `03-frontend-map.md`<br>`06-api-map.md`<br>`09-feature-map.md` | **COMPLETED** | Pemetaan 18 rute dashboard frontend Next.js, inventarisasi 73 rute proxy BFF, pemetaan 17 modul fungsional, dan identifikasi rute hilang (*missing proxies*). |
| **Batch 12 — Phase 10** | `10-user-flow-map.md` | **COMPLETED** | Pemetaan 8 alur perjalanan pengguna end-to-end (Login/Session, Ijazah, SKL Batch OCR, Berkas Siswa, Academic Rollover, Master Siswa, Trash Purge, dan Log Gagal Upload). |
| **Batch 13 — Phase 11** | `11-integration-points.md` | **COMPLETED** | Pemetaan 6 batas integrasi lintas layanan (BFF $\leftrightarrow$ Gin, Gin $\leftrightarrow$ Python, Gin $\leftrightarrow$ Redis, Gin $\leftrightarrow$ MySQL, Gin $\leftrightarrow$ Cloud Storage, Client $\leftrightarrow$ BFF), ketidaksesuaian casing PascalCase vs snake_case, zero-timeout, dan ketiadaan circuit breaker/retry. |
| **Batch 14 — Phase 13** | `13-environment-configuration.md` | **COMPLETED** | Inventarisasi matriks 32 variabel `.env`, verifikasi network binding (:3000, :8084, :3306, :6379), audit CORS dynamic reflection, dan pelaporan eksposur kredensial sensitif di repositori. |
| **Batch 15 — Phase 14** | `14-technical-debt.md` | **COMPLETED** | Evaluasi 28 temuan technical debt (TD-001 s.d. TD-028), klasifikasi arsitektural anti-pattern (client-side loop delete, frontend SheetJS bypass, unmanaged goroutine), dead code worker package, 11 leftover OS files, dan risk matrix. |
| **Batch 16 — Phase 15** | `15-security-review.md` | **COMPLETED** | Evaluasi 23 temuan keamanan (5 Critical, 7 High, 6 Medium, 3 Low, 2 Positive Controls), vulnerability assessment (Zip Slip di `unzip.go`, CORS origin reflection, hardcoded superuser seed, plaintext secrets), verifikasi kontrol positif (bcrypt cost 14, GORM parameterized query), dan security remediation roadmap. |

---

## 7. Current Audit Checkpoint

- **Status Checkpoint:** **Batch 16 Completed (Phase 15 — Security Review)**
- **Audit State:** **IN PROGRESS — STRICT READ-ONLY**
- **Tanggal/Waktu Checkpoint:** 2026-09-20 (Asia/Jakarta)
- **Kondisi Integritas Repositori:**
  - File source code aplikasi: **TIDAK BERUBAH (0 perubahan)**
  - File konfigurasi & credentials: **TIDAK BERUBAH (0 perubahan)**
  - Database & tabel MySQL: **TIDAK BERUBAH (0 migrasi/mutasi)**
  - Dependencies: **TIDAK BERUBAH (0 package terpasang/dihapus)**
  - Dokumentasi: **Tersimpan rapi secara eksklusif di `docs/project-map/`**

---

## 8. Major System Context

```
+---------------------------------------------------------------------------------------------------+
|                                          CLIENT BROWSER                                           |
|                            (React 19 / Context API / Local State)                                 |
+-------------------------------------------------+-------------------------------------------------+
                                                  | HTTP / JSON / Multipart
                                                  v
+---------------------------------------------------------------------------------------------------+
|                                  NEXT.JS 15.5.2 BFF (:3000)                                       |
|  - Middleware: Route guard & cookie verification ('token')                                        |
|  - 73 API Proxy Routes (/src/app/api/**) forwarding to Backend Go                                |
|  - Client-side bypasses (SheetJS Excel Export, sequential bulk delete loops)                      |
+-------------------------------------------------+-------------------------------------------------+
                                                  | HTTP / JSON (:8084 hardcoded)
                                                  v
+---------------------------------------------------------------------------------------------------+
|                                    GO 1.24 / GIN 1.10.1 BACKEND                                   |
|  - Middleware: AuthMiddleware (JWT verification), RoleMiddleware (Admin/Guru/Siswa), CORS         |
|  - Controllers: Ijazah, SKL, Berkas Siswa, Master Siswa/Kelas/Tahun, Auth, Settings, Backup      |
|  - In-process Background Goroutines: processBatchAsync (Unmanaged, no persistent queue)           |
|  - Helper / Dispatcher: Storage Multi-Provider, Python OCR Runner, Zip Handler                    |
+---------+--------------------+--------------------+--------------------+--------------------------+
          |                    |                    |                    |
          v                    v                    v                    v
    +-----------+        +-----------+        +-----------+        +-----------+
    |   MySQL   |        |   Redis   |        |  Python   |        |   Cloud   |
    |    8.0    |        |     7     |        |    OCR    |        |  Storage  |
    |  (:3306)  |        |  (:6379)  |        | (PyMuPDF) |        | Providers |
    +-----------+        +-----------+        +-----------+        +-----------+
    | Relational|        | Mandatory |        | Subprocess|        | - Dropbox |
    | Storage   |        | Startup   |        | Exec CLI  |        |   (Active)|
    | GORM ORM  |        | Ping      |        | Regex     |        | - GDrive  |
    | Pool      |        | Ephemeral |        | Parser    |        |   (SA Key)|
    | Unconfig. |        | Status 1h |        | Venv Path |        | - IDCloud |
    +-----------+        +-----------+        +-----------+        |   (Local) |
                                                                   +-----------+
```

---

## 9. Major Findings

### 9.1. API & Contract Discrepancies (TERKONFIRMASI)
1. **Double `/api` Prefix pada Registrasi Akun:**
   - Backend `backend/routes/authRoutes.go:88-89` mendaftarkan `adminZone := api.Group("/api")` di bawah root `/api`, menghasilkan endpoint `POST /api/api/register`.
   - Proxy Next.js `frontend/src/app/api/users/add/route.js` memanggil `${BACKEND_URL}/api/register`. Hal ini menyebabkan registrasi pengguna baru via UI gagal dengan HTTP 404.
2. **Path Mismatch Hapus Permanen SKL (HTTP 404):**
   - Proxy Next.js `frontend/src/app/api/skl/delete/permanent/[id]/route.js` memanggil `${BACKEND_URL}/api/skl/delete/permanent/${id}`.
   - Endpoint riil backend Gin `backend/routes/authRoutes.go:217` adalah `/api/skl/permanent/delete/:id`.
   - Menghasilkan HTTP 404 saat pengguna menghapus SKL secara permanen dari Trash.
3. **Missing BFF Proxy Handlers (Fitur UI Broken):**
   - **Settings Storage:** Proxy `frontend/src/app/api/settings/route.js` **TIDAK DITEMUKAN**. Pengaturan active storage di UI gagal total.
   - **Master Kelas:** Proxy `frontend/src/app/api/master/kelas/route.js` **TIDAK DITEMUKAN**. CRUD kelas via UI gagal total.
   - **Master Tahun Ajaran:** Proxy `frontend/src/app/api/master/tahun/route.js` hanya mengekspor `GET`. Penambahan tahun ajaran menghasilkan HTTP 405 Method Not Allowed; endpoint edit/hapus (`[id]/route.js`) **TIDAK DITEMUKAN** (HTTP 404).
   - **Backup & Restore:** Halaman UI `/backup_restore` dan proxy Next.js **TIDAK DITEMUKAN**, meskipun backend controller tersedia lengkap.
4. **Commented-Out Backend Handlers (Orphaned Proxies):**
   - `backend/routes/authRoutes.go:275-276` menonaktifkan endpoint hapus satuan Berkas Siswa (`/delete/:id/:file_type` dan `/permanent-delete/:id/:file_type`).
   - Proxy Next.js dan tombol UI terkait berstatus *commented-out* atau *orphaned*.
5. **Data Casing Mismatch:**
   - Struct model `Ijazah` dan `SKL` tidak memiliki struct tag `json`, sehingga Gin me-serialize data dalam format PascalCase (`ID`, `NomorIjazah`).
   - Struct model `BerkasSiswa` memiliki tag `json` eksplisit snake_case (`id`, `nama_siswa`).
   - Frontend harus menangani inkonsistensi casing ini secara manual.

### 9.2. Architectural Anti-Patterns & Technical Debt (TERKONFIRMASI)
1. **Client-Side Bulk Deletion Loop:**
   - Pada `frontend/src/utils/ijazahActionHandler.js:214-222`, operasi hapus massal mengeksekusi perulangan serial `fetch` HTTP per item dari browser. Hal ini mem-bypass endpoint backend atomic batch `POST /api/admin/ijazah/delete/batch` dan berisiko membebani koneksi HTTP serta menimbulkan *partial state failure*.
2. **Client-Side Excel Export Bypass:**
   - Export Excel ijazah dilakukan di memori browser menggunakan SheetJS (`exportExcel.js`). Proxy backend `frontend/src/app/api/ijazah/download/excel/route.js` memanggil endpoint backend yang tidak pernah didaftarkan di Gin.
3. **Unmanaged Process-Local Goroutines:**
   - Background OCR diproses via `go processBatchAsync(...)` langsung di dalam memori proses Go tanpa supervisor atau message queue persisten. Jika server Go restart saat proses batch berjalan, batch akan macet permanen dalam status `processing`. Data status di Redis memiliki TTL kedaluwarsa 1 jam.
4. **Abandoned Dead Code Worker Package:**
   - Seluruh package `backend/worker` (`batchWorker.go`, `batchFileHandler.go`, `retentionCleaner.go`) dan struct `RedisBatchJobQueue` tidak pernah diinisialisasi atau dipanggil di `main.go`.
5. **Database Connection Pool Unconfigured:**
   - `backend/config/db.go` tidak mengonfigurasi `SetMaxOpenConns`, `SetMaxIdleConns`, atau `SetConnMaxLifetime`, berisiko menimbulkan *connection exhaustion* (*Too many connections*) di bawah beban konkuren.
6. **Zero-Timeout & Zero-Retry:**
   - Seluruh pemanggilan `fetch` di Next.js BFF dan `exec.Command` Python di backend Go berjalan tanpa context timeout dan tanpa mekanisme retry.
7. **Development Leftovers:**
   - Terdapat 11 file duplikat artefak OS peninggalan pengembangan (`page copy.jsx`, `uploadSKLSatuanController copy.txt`, dll) di dalam pohon source code.

---

## 10. Security State

Ringkasan postur keamanan berdasarkan hasil audit komprehensif pada **Phase 15 (Batch 16)**:

| Metrik Keamanan | Nilai / Status | Keterangan |
|---|---|---|
| **Total Temuan Keamanan** | **23 Temuan** | Teridentifikasi dan dipetakan secara mendalam di `15-security-review.md`. |
| **Severity Breakdown** | **5 CRITICAL, 7 HIGH, 6 MEDIUM, 3 LOW, 2 POSITIVE CONTROLS** | Berdasarkan metodologi risiko teknis terbukti (probabilitas & dampak). |
| **Status Remediasi** | **0% (STRICT READ-ONLY)** | Tidak ada patch atau perbaikan kode yang telah diterapkan; seluruhnya berupa rekomendasi audit. |

### 10.1. Temuan Kritis (CRITICAL)
1. **`SEC-UPLD-01` (CRITICAL / TERKONFIRMASI): Zip Slip / Arbitrary File Write Vulnerability**  
   - **Lokasi:** [`backend/helper/unzip.go:23-31`](file:///D:/arsip-digital_gemini/backend/helper/unzip.go#L23-L31)  
   - **Mekanisme:** Ekstraksi arsip ZIP menggunakan `filepath.Join` langsung dengan nama file entri tanpa validasi `strings.HasPrefix(targetPath, destDir)`. File ZIP berbahaya dengan entri `../../` dapat menulis file di luar direktori temporary.
2. **`SEC-CORS-01` (CRITICAL / TERKONFIRMASI): Dynamic Origin Reflection dengan Credentials Aktif**  
   - **Lokasi:** [`backend/middleware/cors.go:16-23`](file:///D:/arsip-digital_gemini/backend/middleware/cors.go#L16-L23)  
   - **Mekanisme:** Mengambil header `Origin` dari klien apa pun secara dinamis dan memantulkannya ke `Access-Control-Allow-Origin`, dipadukan dengan `Access-Control-Allow-Credentials: true` tanpa origin whitelist.
3. **`SEC-SECR-01` (CRITICAL / TERKONFIRMASI): Plaintext Leaked Secrets di File Konfigurasi Repositori**  
   - **Lokasi:** [`backend/env_copy:1-131`](file:///D:/arsip-digital_gemini/backend/env_copy#L1-L131)  
   - **Mekanisme:** File template konfigurasi memuat rahasia aktif riil: Google Cloud Service Account RSA Private Key 2048-bit, Dropbox OAuth2 Refresh Token, JWT Secret, dan password database MySQL. File ini tidak diabaikan oleh `.gitignore`.

### 10.2. Temuan Berisiko Tinggi (HIGH)
1. **`SEC-AUTH-03` (HIGH / TERKONFIRMASI): Hardcoded Superuser Auto-Seed pada Bootstrap**  
   - **Lokasi:** [`backend/main.go:29-37`](file:///D:/arsip-digital_gemini/backend/main.go#L29-L37)  
   - Fungsi `SeedSuperuser()` otomatis membuat akun administrator dengan username dan password default statis jika belum terdapat akun di database.
2. **`SEC-AUTH-02` (HIGH / TERKONFIRMASI): Ketiadaan Rate Limiting pada Login Endpoint**  
   - Endpoint `POST /api/login` tidak memiliki rate limiter, memungkinkan serangan brute-force credential stuffing tanpa batas.
3. **`SEC-AUTH-04` (HIGH / TERKONFIRMASI): Ketiadaan Backend Token Revocation / Blacklist**  
   - Tidak ada mekanisme pembatalan token JWT di sisi backend. Token tetap valid selama masa berlakunya (24 jam) meskipun pengguna telah menekan logout di frontend.
4. **`SEC-CONF-03` (HIGH / TERKONFIRMASI): Runtime Logging Kredensial Sensitif ke Terminal Stdout**  
   - [`backend/helper/uploadToDrive.go:74-80`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L74-L80) mencetak potongan kredensial Google Service Account langsung ke terminal server saat upload berlangsung.
5. **`SEC-PRIV-01` (HIGH / TERKONFIRMASI): Desinkronisasi Hapus Dokumen Storage vs Database**  
   - Pada operasi soft/permanent delete dan update ijazah, jika penghapusan file di cloud storage gagal, transaksi database tetap berjalan, meninggalkan file dokumen siswa sensitif tak terkelola (*orphaned files*) di cloud.
6. **`SEC-UPLD-02` (HIGH / TERKONFIRMASI): Ketiadaan Validasi Magic Bytes pada Upload Berkas Siswa**  
   - Upload dokumen siswa hanya memeriksa ekstensi file string tanpa memvalidasi MIME header sebenarnya.
7. **`SEC-PRIV-02` (HIGH / TERINDIKASI): Risiko Akses Publik Dokumen pada Google Drive**  
   - Dokumen yang diunggah ke Google Drive berpotensi terekspos jika folder penyimpanan pada Google Workspace sekolah memiliki visibilitas publik (*Anyone with the link*).

### 10.3. Kontrol Positif Terkonfirmasi (POSITIVE CONTROLS)
1. **`SEC-CTRL-01` (TERKONFIRMASI): Password Hashing Menggunakan Bcrypt Cost 14**  
   - Pengacakan kata sandi di [`backend/controllers/authController.go:34`](file:///D:/arsip-digital_gemini/backend/controllers/authController.go#L34) menerapkan salt cost 14, memberikan ketahanan tinggi terhadap serangan offline cracking.
2. **`SEC-CTRL-02` (TERKONFIRMASI): Parameterized Queries GORM Mencegah SQL Injection Langsung**  
   - Seluruh interaksi database menggunakan abstraksi ORM GORM dengan prepared statements terparameterisasi.

---

## 11. Evidence Classification Rules

Audit ini secara ketat membedakan fakta teknis menggunakan 4 tingkat klasifikasi bukti. Status klasifikasi ini **TIDAK BOLEH DIUBAH** tanpa verifikasi kode baru:

| Klasifikasi | Definisi Operasional | Batasan Audit |
|---|---|---|
| **TERKONFIRMASI** | Didukung langsung oleh pembacaan kode sumber nyata, deklarasi rute, handler controller, file konfigurasi, DDL database, atau bukti konkret lainnya. | Fakta pasti. Tidak boleh diperdebatkan tanpa bukti perubahan kode. |
| **TERINDIKASI** | Didukung kuat oleh pola kode, struktur variabel, penamaan field, atau komentar kode, tetapi perilaku runtime pastinya bergantung pada faktor eksternal (misal: izin Google Drive, setting MySQL server). | Tidak boleh dinaikkan statusnya menjadi `TERKONFIRMASI` tanpa bukti eksekusi atau konfigurasi lingkungan nyata. |
| **BELUM DAPAT DIPASTIKAN** | Memerlukan lingkungan eksekusi runtime aktif, konektivitas pihak ketiga riil, atau interaksi langsung yang tidak dapat diverifikasi secara statis. | Tidak boleh diasumsikan berhasil atau gagal. Wajib dicatat sebagai batasan audit. |
| **TIDAK DITEMUKAN** | Telah dicari secara menyeluruh dan sistematis pada basis kode, namun komponen/fitur/konfigurasi tersebut memang tidak ada. | Fakta ketiadaan (*absence of code*). |

---

## 12. Sensitive Information Rules

Untuk melindungi privasi dan keamanan sistem, seluruh keluaran komunikasi wajib mematuhi aturan berikut:

1. **DILARANG MEREPRODUKSI KREDENSIAL AKTUAL:**
   - Jangan pernah menyalin, menampilkan, atau meneruskan nilai riil dari:
     - Kunci privat RSA (`-----BEGIN PRIVATE KEY----- ...`)
     - Refresh Token OAuth2 Dropbox
     - Nilai rahasia JWT Secret
     - Password database MySQL
     - Token otentikasi sesi
2. **CARA MERUJUK RAHASIA:**
   - Gunakan referensi abstrak, lokasi file, dan jenis rahasia:
     *Contoh yang benar:* "Ditemukan kunci privat RSA 2048-bit Google Service Account pada `backend/env_copy:7-35`."
     *Contoh yang dilarang:* Menyalin isi blok teks kunci privat tersebut.
3. **PERLINDUNGAN DATA PRIBADI SISWA (PII):**
   - Dilarang menuliskan Nomor Induk Kependudukan (NIK), Nomor Kartu Keluarga (KK), nomor ijazah nyata, nomor ujian, nama lengkap siswa, atau data pribadi siswa lainnya ke dalam log handoff atau laporan audit.

---

## 13. ChatGPT ↔ Antigravity Workflow

Alur kerja kolaborasi antara ChatGPT (Perencana & Analis) dan Antigravity (Eksekutor Audit) berjalan secara terstruktur sebagai berikut:

```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna (User)
    participant GPT as ChatGPT (Planner & Auditor)
    participant AGY as Antigravity (Local Executor)

    GPT->>User: 1. Merumuskan Prompt Audit Batch Berikutnya (Berdasarkan Checkpoint)
    User->>AGY: 2. Menjalankan Prompt di Antigravity
    Note over AGY: 3. Melakukan Inspeksi STRICT READ-ONLY<br/>(Grep, View File, Path Analysis)
    Note over AGY: 4. Menulis/Memperbarui Dokumen HANYA di docs/project-map/
    AGY->>User: 5. Mengembalikan Completion Report Terstruktur
    User->>GPT: 6. Meneruskan Completion Report ke ChatGPT
    Note over GPT: 7. Memverifikasi Hasil vs Checkpoint Otoritatif
    GPT->>User: 8. Mengonfirmasi Batch Selesai & Merumuskan Prompt Batch Berikutnya
```

**Prinsip Siklus Kerja:**
- ChatGPT **TIDAK BOLEH** menandai suatu fase selesai hanya karena *prompt* telah diberikan.
- Fase baru hanya berstatus **COMPLETED** setelah pengguna mengirimkan laporan penyelesaian (*completion report*) dari Antigravity dan hasil tersebut diverifikasi.

---

## 14. Permission Prompt Rules

Saat Antigravity meminta persetujuan eksekusi (*permission prompt*), panduan berikut harus ditaati:

| Jenis Tindakan / Perintah | Status Rekomendasi | Alasan & Tindakan Pengguna |
|---|---|---|
| **Perintah Inspeksi Read-Only** (`view_file`, `dir`, `Select-String`, pencarian teks) | **IZINKAN** (*Yes, run command*) | Aman. Perintah ini hanya membaca file tanpa mengubah isi disk. |
| **Penulisan Dokumen di `docs/project-map/`** | **IZINKAN** (*Yes, run command*) | Sah. Merupakan satu-satunya ruang penulisan dokumentasi audit yang disetujui. |
| **Perintah Modifikasi Source Code** (`.go`, `.js`, `.jsx`, `.py`) | **TOLAK / TANYAKAN** | Melanggar tata kelola audit. Audit adalah STRICT READ-ONLY. |
| **Perintah Modifikasi Konfigurasi / Env** (`.env`, `env_copy`) | **TOLAK / TANYAKAN** | Melanggar tata kelola audit. Perbaikan konfigurasi tidak diizinkan. |
| **Perintah Database / Migrasi / Seed** | **TOLAK / TANYAKAN** | Berbahaya. Berisiko merusak integritas data historis. |
| **Perintah Hapus / Pindah File di Luar `docs/`** | **TOLAK / TANYAKAN** | Dilarang keras. Bersihkan artefak hanya saat fase refactoring masa depan yang disetujui. |

---

## 15. New ChatGPT Continuation Instructions

Ketika percakapan lama di ChatGPT sudah terlalu panjang, ikuti prosedur berikut untuk melanjutkan audit di obrolan (*chat*) baru:

1. Buka obrolan baru (*New Chat*) di ChatGPT.
2. Salin dan tempel teks dari templat prompt di bawah ini ke dalam obrolan baru tersebut.
3. Lampirkan atau rujuk isi dokumen [`docs/project-map/CHATGPT_HANDOFF.md`](file:///D:/arsip-digital_gemini/docs/project-map/CHATGPT_HANDOFF.md).
4. Pastikan ChatGPT baru mengonfirmasi bahwa ia memahami status checkpoint saat ini (**Batch 16 Selesai**) dan siap melanjutkan ke **Batch 17 — Phase 16: Operational Runbook**.

### Ready-to-Copy Prompt untuk Obrolan ChatGPT Baru:

```markdown
Saya sedang melanjutkan audit komprehensif STRICT READ-ONLY untuk repositori:
arsip-digital_gemini (D:\arsip-digital_gemini)

Gunakan file 'docs/project-map/CHATGPT_HANDOFF.md' sebagai jembatan konteks utama, serta 'docs/project-map/AUDIT_PROGRESS.md' dan 'docs/project-map/12-current-status.md' sebagai sumber kebenaran status otoritatif.

ATURAN TATA KELOLA KETAT:
1. STRICT READ-ONLY: Jangan menyarankan atau melakukan perbaikan kode, perubahan konfigurasi, mutasi database, eksekusi migrasi, atau instalasi dependensi apa pun.
2. Dokumentasi hanya boleh ditulis di 'docs/project-map/'.
3. Seluruh temuan perbaikan hanya didokumentasikan sebagai rekomendasi masa depan (future work).
4. Pertahankan klasifikasi bukti: TERKONFIRMASI, TERINDIKASI, BELUM DAPAT DIPASTIKAN, TIDAK DITEMUKAN.
5. Jaga kerahasiaan: Redact seluruh nilai secret, token, password, private key, dan PII siswa.
6. JANGAN mengulang fase yang sudah berstatus COMPLETED (Phase 0 hingga Phase 15 sudah selesai).

STATUS CHECKPOINT SAAT INI:
Batch 16 Completed (Phase 15 — Security Review) telah selesai dan terdokumentasi di 'docs/project-map/15-security-review.md'.

TUGAS ANDA SEKARANG:
Lanjutkan audit strictly dari:
Batch 17 — Phase 16: Operational Runbook
Target Dokumen: docs/project-map/16-operational-runbook.md

Silakan berikan instruksi prompt inspeksi tahap awal (STRICT READ-ONLY) untuk Batch 17 yang dapat saya jalankan di Antigravity.
```

---

## 16. Exact Resume From

Berikut adalah titik awal yang **WAJIB** dilanjutkan pada sesi audit berikutnya:

```
================================================================================
EXACT RESUME POINT:
Batch 17 — Phase 16: Operational Runbook
Target Dokumentasi: docs/project-map/16-operational-runbook.md
Status: READY TO EXECUTE (INSPECTION PHASE FIRST)
================================================================================
```

### Fokus Ruang Lingkup Batch 17 (Phase 16):
1. **Deployment & Environment Bootstrapping:** Prosedur penyalaan layanan multi-tier (Next.js :3000, Go Gin :8084, MySQL :3306, Redis :6379, dan Python virtual environment).
2. **Database Backup & Restore Operations:** Pemetaan alur operasional pencadangan dan pemulihan basis data (analisis `backup.sh`, `backend/controllers/backupController.go`, dan format dump SQL).
3. **Incident Response & Recovery Runbooks:** Prosedur pemulihan kegagalan worker background OCR, penanganan error status batch Redis, pembersihan disk dari file temporary/cache yang membengkak, dan penanganan desinkronisasi cloud storage.
4. **Health Monitoring & Service Dependencies:** Pemeriksaan status kesehatan layanan, audit logging, pemantauan kapasitas penyimpanan, dan jadwal pemeliharaan rutin.

---

## 17. Last Integrity State

Status integritas repositori dan sistem pada saat dokumen handoff ini diterbitkan:

- **Repositori:** `D:\arsip-digital_gemini`
- **Integritas Source Code:** **100% Utuh & Tidak Dimodifikasi**. Tidak ada penambahan, pengubahan, pemformatan, atau penghapusan file di `frontend/`, `backend/`, atau direktori kode lainnya.
- **Integritas Konfigurasi:** **100% Utuh & Tidak Dimodifikasi**. Seluruh file `.env`, `env_copy`, `env copy.local`, dan manifests tetap berada pada kondisi awal.
- **Integritas Database:** **100% Utuh & Tidak Dimodifikasi**. Tidak ada migrasi skema GORM, eksekusi query SQL langsung, atau modifikasi data.
- **Integritas Dokumen Audit:** Seluruh 17 dokumen audit berada dalam kondisi mutakhir dan tersinkronisasi di [`docs/project-map/`](file:///D:/arsip-digital_gemini/docs/project-map/).
- **Remediasi:** **0% Diterapkan**. Sesuai tata kelola audit murni, seluruh temuan kelemahan dan kerentanan berstatus temuan audit tanpa perubahan kode langsung.

---

## 18. Handoff Rules

1. **Pemeliharaan Handoff:**
   - Dokumen ini harus diperbarui jika terjadi pergeseran checkpoint mayor atau setelah setiap batch audit berikutnya selesai diverifikasi.
2. **Kepatuhan Terhadap Checkpoint:**
   - Setiap sesi baru di ChatGPT dilarang melompat mundur ke fase yang telah selesai atau melompat maju mendahului alur batch tanpa menyelesaikan checkpoint yang sedang aktif.
3. **Konsistensi Terminologi:**
   - Gunakan nama modul, path file, dan terminologi yang konsisten dengan dokumen-dokumen yang telah ada di `docs/project-map/`.
4. **Verifikasi Silang Otoritatif:**
   - Jika terjadi keraguan atau ambiguitas konteks di obrolan baru, jadikan [`docs/project-map/AUDIT_PROGRESS.md`](file:///D:/arsip-digital_gemini/docs/project-map/AUDIT_PROGRESS.md) sebagai rujukan akhir penentu kebenaran.
