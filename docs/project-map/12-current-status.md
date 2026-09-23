# Current Implementation Status

Audit Checkpoint: **Batch 17 Completed (Phase 16 — Operational Runbook)**  
Repository Source: `D:\arsip-digital_gemini`  
Status: **IN PROGRESS — READ-ONLY AUDIT**

---

## 1. Executive Status Overview

Berdasarkan audit menyeluruh (*source code cross-check*) dari seluruh 18 halaman dashboard (`frontend/src/app/(dashboard)/**`), 73 Next.js BFF proxy routes (`frontend/src/app/api/**`), registrasi rute Gin backend (`backend/routes/authRoutes.go`), seluruh controller backend (`backend/controllers/**`), dan DDL MySQL (`arsip_digital_backup.sql`), tidak ada modul yang berstatus 100% *production-ready* tanpa celah integrasi.

Sebagian besar modul utama (Ijazah, SKL, Berkas Siswa, Master Siswa) memiliki implementasi backend dan frontend yang berfungsi untuk alur dasar (CRUD & upload), namun terfragmentasi oleh rute proxy yang hilang (*missing proxies*), ketidaksesuaian path URL (*route segment mismatches*), *commented-out backend code*, serta menu UI placeholder.

---

## 2. Module Implementation Status Matrix

| Module / Feature | Frontend Route | BFF Proxy Route | Backend Gin Endpoint | Status Integrasi | Kategori Bukti | Catatan & Deviasi Kritis |
|---|---|---|---|---|---|---|
| **Dashboard Overview** | `/home` | `/api/dashboard` | `GET /api/dashboard` | **PARTIAL** | TERKONFIRMASI | Sesi dan profil berhasil dimuat via UserContext. Namun kartu statistik (`user.stats`) tidak tampil karena controller `GetUserProfile` di backend tidak mengembalikan properti `stats`. |
| **Profil Pengguna** | `/home` (UserContext) | `/api/dashboard` | `GET /api/dashboard` | **WORKING** | TERKONFIRMASI | Menampilkan nama pengguna dan role sesi aktif. |
| **Arsip Ijazah** | `/arsip_ijazah` | `/api/ijazah` (GET, search, filter) | `GET /api/ijazah` | **PARTIAL** | TERKONFIRMASI | CRUD & pencarian jalan. Hapus batch di UI mem-bypass endpoint batch backend; export Excel dilakukan client-side via SheetJS. |
| **Upload Ijazah** | `/upload_ijazah` | Redirect ke `/arsip_ijazah` | N/A | **LEGACY REDIRECT** | TERKONFIRMASI | Halaman mandiri hanya me-redirect ke `/arsip_ijazah` (modal upload menyatu di arsip ijazah). |
| **Arsip SKL** | `/arsip_skl` | `/api/skl` (GET, filter) | `GET /api/skl` | **PARTIAL** | TERKONFIRMASI | Listing jalan. Permanent delete rute mismatch (404). Restore trash tidak ada proxy/backend. File duplikat `page copy.jsx` dan `page copy 2.jsx` ada di repository. |
| **Upload SKL** | `/upload_skl` | `/api/skl/upload` | `POST /api/skl/upload` | **WORKING** | TERKONFIRMASI | Batch upload & background OCR goroutine terhubung via proxy. |
| **Berkas Siswa (Aktif)** | `/berkas_siswa` | `/api/berkas-siswa` | `GET /api/berkas-siswa` | **PARTIAL** | TERKONFIRMASI | View & upload per file jalan. Hapus per-file satuan dikomentari di backend (`authRoutes.go:275-276`) dan UI. |
| **Berkas Siswa Arsip** | `/berkas_siswa_arsip` | `/api/arsip-berkas-siswa` | `GET /api/arsip-berkas-siswa` | **WORKING** | TERKONFIRMASI | Read-only arsip dokumen siswa yang sudah lulus. |
| **Upload Berkas Siswa** | `/upload_berkas_siswa` | `/api/berkas-siswa/upload` | `POST /api/berkas-siswa/upload` | **WORKING** | TERKONFIRMASI | Multi-file form upload terhubung ke backend controller. |
| **Master Siswa** | `/master_siswa` | `/api/master/siswa` | `GET,POST,PUT,DELETE /api/master/siswa` | **WORKING** | TERKONFIRMASI | CRUD siswa, filter kelas/tahun, import Excel berfungsi end-to-end. |
| **Master Kelas** | `/master_kelas` | **TIDAK ADA** (`/api/master/kelas`) | `GET,POST,PUT,DELETE /api/master/kelas` | **BROKEN (404)** | TERKONFIRMASI | Backend controller `MasterKelasController` lengkap, namun Next.js proxy route `/api/master/kelas` **belum dibuat**. Fitur gagal total via UI. |
| **Master Tahun Ajaran** | `/master_tahun` | `/api/master/tahun` (Hanya GET) | `GET,POST,PUT,DELETE /api/master/tahun` | **BROKEN (405/404)** | TERKONFIRMASI | Next.js route handler hanya mengimplementasikan fungsi `GET`. Operasi `POST` menghasilkan HTTP 405 Method Not Allowed; `PUT`/`DELETE` menghasilkan HTTP 404. |
| **Riwayat Gagal Upload** | `/riwayat_gagal` | `/api/riwayat/gagal` | `GET,DELETE /api/riwayat/gagal` | **WORKING** | TERKONFIRMASI | Listing error log upload dan pembersihan log berhasil terhubung ke backend. |
| **Manajemen User** | `/users` | `/api/users`, `/api/users/add` | `GET /users`, `POST /api/api/register` | **PARTIAL** | TERKONFIRMASI | Listing & edit jalan. Endpoint register memiliki ketidaksesuaian double-prefix (`/api/api/register`). |
| **Pengaturan Storage** | `/settings` | **TIDAK ADA** (`/api/settings`) | `GET,POST /api/settings/` | **BROKEN (404)** | TERKONFIRMASI | Backend memiliki `SettingsController` lengkap, namun proxy Next.js `/api/settings` **tidak ada**. Penggantian storage provider via UI gagal. |
| **Backup & Restore** | `/backup_restore` | **TIDAK ADA** | `GET /dashboard/backup/download`, `POST /dashboard/backup/restore` | **BROKEN / MISSING** | TERKONFIRMASI | Sidebar memiliki link ke `/backup_restore`, namun halaman frontend tidak ada (404), proxy tidak ada. Backend memiliki controller lengkap. |
| **Surat Menyurat** | Placeholder | **TIDAK ADA** | **TIDAK ADA** | **PLACEHOLDER** | TERKONFIRMASI | Sidebar link dengan `href="#"`. Tidak ada kode implementasi. |
| **Raport Siswa (7,8,9)** | Placeholder | **TIDAK ADA** | **TIDAK ADA** | **PLACEHOLDER** | TERKONFIRMASI | Sidebar link dengan `href="#"`. Tidak ada kode implementasi. |
| **Buku Induk** | Placeholder | **TIDAK ADA** | **TIDAK ADA** | **PLACEHOLDER** | TERKONFIRMASI | Sidebar link dengan `href="#"`. Tidak ada kode implementasi. |

---

## 3. Detailed Inventory of Integration Gaps & Failures

### 3.1. Missing BFF Proxy Handlers (Frontend HTTP 404)
1. **`frontend/src/app/api/settings/route.js` (TIDAK DITEMUKAN):**
   - Pemanggil: `frontend/src/app/(dashboard)/settings/page.jsx` dan komponen `StorageSelector.jsx` memanggil `fetch('/api/settings')` (GET & POST).
   - Backend target: `GET /api/settings/` dan `POST /api/settings/` di `backend/controllers/settingsController.go`.
   - Dampak: Pengguna tidak dapat melihat atau mengubah konfigurasi active cloud storage provider melalui UI.
2. **`frontend/src/app/api/master/kelas/route.js` (TIDAK DITEMUKAN):**
   - Pemanggil: `frontend/src/app/(dashboard)/master_kelas/page.jsx` memanggil `api('/master/kelas')`.
   - Backend target: `GET, POST, PUT, DELETE /api/master/kelas` di `backend/controllers/masterKelasController.go`.
   - Dampak: Manajemen data kelas tidak dapat dilakukan melalui antarmuka web.
3. **`frontend/src/app/api/master/tahun/[id]/route.js` (TIDAK DITEMUKAN):**
   - Pemanggil: `frontend/src/app/(dashboard)/master_tahun/page.jsx` memanggil `PUT` dan `DELETE` ke `/api/master/tahun/${id}`.
   - Backend target: `PUT, DELETE /api/master/tahun/:id` di `backend/controllers/masterTahunController.go`.
   - Dampak: Pengguna tidak dapat mengedit atau menghapus data tahun ajaran.
4. **`POST` Handler pada `frontend/src/app/api/master/tahun/route.js` (TIDAK DITEMUKAN):**
   - File proxy ada, tetapi hanya mengekspor fungsi `export async function GET(request)`.
   - Dampak: Penambahan tahun ajaran baru via modal UI menghasilkan HTTP 405 Method Not Allowed.

### 3.2. URL Path & Route Segment Mismatches
1. **Permanent Delete SKL (HTTP 404):**
   - Next.js proxy `frontend/src/app/api/skl/delete/permanent/[id]/route.js` memanggil backend URL:
     `${BACKEND_URL}/api/skl/delete/permanent/${id}`
   - Registrasi backend di `backend/routes/authRoutes.go:217`:
     `sklZone.DELETE("/permanent/delete/:id", controllers.PermanentDeleteSKLHandler)`
   - Path backend sebenarnya: `/api/skl/permanent/delete/:id`.
   - Dampak: Penghapusan permanen dokumen SKL gagal total dengan respons HTTP 404.
2. **Delete Batch Ijazah (Path Mismatch & Frontend Bypass):**
   - Next.js proxy `frontend/src/app/api/ijazah/delete-batch/route.js` memanggil `${BACKEND_URL}/api/ijazah/delete-batch`.
   - Registrasi backend di `backend/routes/authRoutes.go:138`:
     `ijazahZone.POST("/delete/batch", controllers.BatchDeleteIjazahHandler)`
   - Catatan: Frontend UI pada `frontend/src/app/(dashboard)/arsip_ijazah/page.jsx` mem-bypass rute batch ini dan mengeksekusi perulangan pemanggilan individual `api('/ijazah/delete/' + id)` dari browser.
3. **Duplikasi Proxy Permanent Delete Ijazah:**
   - Proxy 1: `frontend/src/app/api/ijazah/delete/permanent/[id]/route.js` memanggil backend `/api/ijazah/delete/permanent/:id` (Cocok dengan backend `authRoutes.go:142`).
   - Proxy 2: `frontend/src/app/api/ijazah/permanent-delete/[id]/route.js` memanggil backend `/api/ijazah/permanent_delete/:id` (**Tidak ada di backend**).
4. **Double `/api` Prefix pada Registrasi Akun:**
   - Backend `authRoutes.go:88-89`:
     ```go
     adminZone := api.Group("/api") // Mengakibatkan URL: /api/api
     adminZone.POST("/register", controllers.RegisterHandler)
     ```
   - Proxy Next.js `frontend/src/app/api/users/add/route.js` memanggil `/api/register`. Jika backend dipasang dengan prefix grup tersebut, pemanggilan akan ditolak dengan HTTP 404.

### 3.3. Disabled / Commented-Out Backend Endpoints
1. **Hapus Dokumen Satuan Berkas Siswa:**
   - Backend `backend/routes/authRoutes.go:275-276` menonaktifkan endpoint:
     ```go
     // berkasSiswaZone.DELETE("/delete/:id/:file_type", controllers.SoftDeleteBerkasSiswaHandler)
     // berkasSiswaZone.DELETE("/permanent-delete/:id/:file_type", controllers.PermanentDeleteBerkasSiswaHandler)
     ```
   - File proxy `frontend/src/app/api/berkas-siswa/delete/[id]/[file_type]/route.js` dan `frontend/src/app/api/berkas-siswa/permanent-delete/[id]/[file_type]/route.js` tetap ada namun berstatus *orphaned*.
   - Komponen UI `frontend/src/app/(dashboard)/berkas_siswa/components/ActionButtonsBerkasSiswa.jsx` juga mengomentari tombol hapus satuan tersebut.
2. **Restore SKL dari Trash:**
   - `frontend/src/app/(dashboard)/arsip_skl/components/ActionButtonsSKL.jsx` memiliki kode restore yang memanggil `/api/skl/restore/:id`.
   - Rute proxy `frontend/src/app/api/skl/restore/...` tidak ada dan backend Gin tidak meregistrasikan handler restore untuk modul SKL.

### 3.4. Dead UI Links & Placeholder Menus
1. **Halaman Backup & Restore (`/backup_restore`):**
   - Menu di `Sidebar.jsx` mengarahkan pengguna ke `/backup_restore`.
   - File halaman `frontend/src/app/(dashboard)/backup_restore/page.jsx` **tidak ada** (Next.js 404 Not Found).
   - Backend controller `backend/controllers/backupController.go` memiliki implementasi download database dump dan upload restore SQL, namun tidak ada proxy BFF Next.js.
2. **Menu Placeholder Berkas Siswa:**
   - Surat Menyurat (`href="#"`)
   - Raport Siswa (Kelas 7, 8, 9) (`href="#"`)
   - Buku Induk (Buku Induk, Kleper, Leger) (`href="#"`)
3. **Artifact File Sampah (*Leftover Files*):**
   - `frontend/src/app/(dashboard)/arsip_skl/page copy.jsx`
   - `frontend/src/app/(dashboard)/arsip_skl/page copy 2.jsx`

---

## 4. Architectural & Operational Risks

### 4.1. Client-Side Batch Processing Load
Operasi batch delete pada halaman Ijazah, SKL, dan Berkas Siswa dilakukan dengan me-loop request HTTP individual secara sekuensial atau paralel langsung dari browser pengguna:
```javascript
// Contoh pola di frontend arsip_ijazah/page.jsx:
for (const id of selectedIds) {
  await api(`/ijazah/delete/${id}`, { method: 'DELETE' });
}
```
Risiko: Jika admin menghapus ratusan data sekaligus, browser akan membanjiri server Next.js BFF dan backend Go dengan ratusan koneksi bersamaan tanpa transaksi atomik, berpotensi timeout, rate-limited, atau *partial state inconsistency*.

### 4.2. Export Excel: Frontend Bypass vs Backend Proxy
- Pada `arsip_ijazah/page.jsx`, export data Excel dilakukan sepenuhnya pada sisi klien menggunakan library `xlsx` (SheetJS) dari data tabel yang dimuat di memori browser.
- Sementara itu, di Next.js proxy terdapat file `frontend/src/app/api/ijazah/download/excel/route.js` yang mem-forward ke `${BACKEND_URL}/api/ijazah/download/excel`. Rute backend tersebut tidak terdaftar di Gin `authRoutes.go`.

### 4.3. Process-Local Background Goroutines
- Pemrosesan batch OCR dan upload dokumen diluncurkan sebagai goroutine lokal dalam proses Go (`go func() { ... }()`).
- Tidak ada message queue persisten (meskipun Redis client diinisialisasi, Redis hanya digunakan untuk caching token/status sementara).
- Jika server Go di-restart atau mengalami crash saat goroutine batch berjalan, status upload akan terhenti selamanya dalam status `processing`.

### 4.4. Database Schema Drift
- DDL dump MySQL (`arsip_digital_backup.sql`) memiliki ketidaksesuaian nama tabel log (`log_gagal_upload_file_*` di dump vs `log_upload_file_*` di model GORM).
- Tabel `berkas_siswas` memiliki unique index pada dump yang dapat menyebabkan duplikasi insert gagal jika GORM AutoMigrate tidak dijalankan.

### 4.5. Secret Exposure in Repository (Batch 14 Finding)
- File `backend/env_copy` menyimpan kredensial live riil: RSA Private Key 2048-bit Google Service Account, Dropbox Refresh Token, JWT Secret, dan password database MySQL.
- Helper `backend/helper/uploadToDrive.go:74-80` mencetak potongan kredensial Google Service Account ke terminal stdout saat runtime upload.
- Aturan `.gitignore` mengabaikan `.env` namun tidak mengabaikan `env_copy` atau `env copy.local`.

### 4.6. CORS Misconfiguration & Hardcoded Bindings (Batch 14 Finding)
- Middleware `cors.go` mengimplementasikan *dynamic origin reflection* yang memantulkan semua origin request dan mengizinkan `Access-Control-Allow-Credentials: true` tanpa whitelist domain terpercaya.
- Port Go backend `:8084` berstatus *hardcoded* di `main.go:153`, membatasi deployment dinamis. Pool koneksi database (`sql.DB`) tidak dikonfigurasi sama sekali di `db.go`.

### 4.7. Technical Debt, Dead Code, & Anti-Patterns (Batch 15 Finding)
- **Anti-Pattern Client-Side Batch Deletion:** `frontend/src/utils/ijazahActionHandler.js:214-222` mengeksekusi perulangan serial `fetch` per item untuk bulk delete, mem-bypass endpoint batch backend `POST /api/admin/ijazah/delete/batch`.
- **Dead Code & Orphaned Architecture:** Seluruh package `backend/worker` (`batchWorker.go`, `batchFileHandler.go`, `retentionCleaner.go`) dan antrean `RedisBatchJobQueue` sama sekali tidak pernah dipanggil oleh server aktif; digantikan oleh goroutine lokal in-process yang tidak diawasi (*unmanaged*).
- **Development Leftovers:** Ditemukan 11 file duplikat OS (`*.copy.*`, `*.txt`) di repositori yang tidak dipakai.
- **Desinkronisasi Storage vs DB:** Pada soft/permanent delete dan update ijazah, kegagalan operasi cloud storage diabaikan atau terjadi setelah mutasi DB, berisiko meninggalkan *orphaned files* privat di cloud.

### 4.8. Security Vulnerabilities & Posture (Batch 16 Finding)
- **Zip Slip / Path Traversal:** [`backend/helper/unzip.go:23-31`](file:///D:/arsip-digital_gemini/backend/helper/unzip.go#L23-L31) mengekstrak entri ZIP langsung via `filepath.Join` tanpa verifikasi batasan folder tujuan, memungkinkan penulisan file arbitrer di luar direktori temporary.
- **CORS Dynamic Reflection + Credentials:** [`backend/middleware/cors.go:16-23`](file:///D:/arsip-digital_gemini/backend/middleware/cors.go#L16-L23) memantulkan Origin header client sembarang dipadukan dengan `Allow-Credentials: true` tanpa origin whitelist.
- **Paparan Kredensial Langsung:** Kunci privat RSA 2048-bit Google Service Account, Dropbox refresh token, password database, dan JWT secret tersimpan dalam teks biasa di `backend/env_copy`, serta dicetak ke terminal stdout saat runtime upload.
- **Hardcoded Superuser Seed:** [`backend/main.go:29-37`](file:///D:/arsip-digital_gemini/backend/main.go#L29-L37) membuat akun superuser otomatis dengan password default hardcoded jika akun belum ada di database.
- **Ketiadaan Rate Limiting & Token Revocation:** `POST /api/login` rentan terhadap brute-force tanpa batas; backend Go tidak memiliki endpoint logout/blacklist token sehingga JWT 24 jam tetap aktif setelah pengguna logout di browser.
- **Kontrol Positif Terkonfirmasi:** Enkripsi password menggunakan bcrypt cost 14, seluruh query database menggunakan parameterized queries GORM (kebal SQL Injection langsung), dan verifikasi role diverifikasi langsung ke tabel MySQL `users`.

### 4.9. Operational Runbook & System Maintenance (Batch 17 Finding)
- **Startup Prerequisites & Fatal Exits:** Backend Go mewajibkan ketersediaan MySQL (`config.ConnectDB()`), Redis (`RedisClient.Ping()`), dan `JWT_SECRET` non-kosong saat boot; kegagalan salah satu komponen mematikan proses via `log.Fatalf` atau `panic`.
- **GORM AutoMigrate on Boot:** Backend Go menjalankan `config.DB.AutoMigrate(allModels...)` untuk 18 model secara otomatis setiap kali startup.
- **Database Backup/Restore CLI Native Execution:** Controller `BackupDatabase` dan `RestoreDatabase` mengeksekusi biner native `mysqldump` dan `mysql` langsung via `exec.Command` dengan hardcoded user `root`; berkas dump SQL sementara di `os.TempDir()` tidak dihapus secara otomatis paska-eksekusi.
- **Missing Frontend Backup & Restore:** Sidebar memiliki link `/backup_restore`, namun halaman frontend dan rute proxy Next.js BFF tidak ditemukan pada repositori (potensi 404 pada runtime).
- **In-Process Unmanaged Batch Processing:** Pemrosesan batch ijazah dan SKL berjalan asinkron via goroutine in-process tanpa antrean pesan persisten; status progres disimpan di Redis dengan TTL 1 jam dan dicatat permanen ke database setelah batch selesai.
- **Ketiadaan Observabilitas & Automasi Operasional:** Repositori tidak memiliki endpoint health check sistem (`/healthz`), tidak memiliki penanganan graceful shutdown (`signal.Notify`), tidak memiliki pemantauan kapasitas penyimpanan, dan tidak memiliki scheduler pemeliharaan berkala berbasis kode.

---

## 5. Classification Summary

| Kategori Bukti | Definisi | Modul / Komponen yang Tergolong |
|---|---|---|
| **TERKONFIRMASI** | Didukung langsung oleh pembacaan kode sumber, rute, handler, DDL, atau konfigurasi. | Dashboard overview, Profil, Arsip Ijazah CRUD, Upload SKL OCR goroutine, Berkas Siswa listing/upload, Master Siswa CRUD, Riwayat Gagal Upload, User listing/edit, Seluruh missing proxies (`/api/settings`, `/api/master/kelas`, `/api/master/tahun` POST/PUT/DELETE), Seluruh route mismatches (SKL permanent delete, double `/api` prefix), Placeholder links di Sidebar, Secret exposure di `backend/env_copy`, CORS reflection tanpa whitelist di `cors.go`, Hardcoded port `:8084` di `main.go`, Ketiadaan connection pooling di `db.go`, Seluruh 28 item Technical Debt (TD-001 s.d. TD-028), Kerentanan Zip Slip di `unzip.go`, Hardcoded superuser seed di `main.go`, Ketiadaan rate limiter login, Ketiadaan endpoint logout backend, Proteksi parameterized query GORM, Ketergantungan startup mutlak (MySQL, Redis, JWT_SECRET), Eksekusi GORM AutoMigrate 18 model pada boot, Eksekusi mysqldump/mysql CLI native, Ketiadaan pembersihan berkas dump sementara di os.TempDir(), TTL progres Redis 1 jam, dan Alur CLI OAuth Dropbox (`main.go dropbox-oauth`). |
| **TERINDIKASI** | Terindikasi kuat oleh pola kode, struktur variabel, atau komentar, namun belum terverifikasi saat runtime. | Kegagalan operasional upload storage jika default `DROPBOX` tidak memiliki refresh token valid; Kebutuhan migrasi otomatis GORM saat bootstrap untuk menyelesaikan schema drift nama tabel log; Risiko MySQL `Too many connections` akibat unconfigured connection pool; Risiko akses publik dokumen Google Drive (`SEC-PRIV-02`); Potensi keberadaan file yatim (*orphaned files*) pada cloud storage paska-kegagalan delete permanen; Potensi status HTTP 404 runtime pada rute frontend/proxy yang implementasinya tidak ditemukan. |
| **BELUM DAPAT DIPASTIKAN** | Memerlukan pengujian runtime aktif atau kredensial nyata pihak ketiga. | Keberhasilan koneksi OCR Python ke Tesseract / PyMuPDF pada sistem Windows lokal; Validitas OAuth2 token Google Drive / Dropbox yang tersimpan di environment server; Ketersediaan biner native `mysqldump` dan `mysql` pada PATH sistem operasi host saat runtime. |
| **TIDAK DITEMUKAN** | Komponen dicari secara sistematis namun tidak ditemukan dalam repositori yang diperiksa. | Halaman frontend `/backup_restore`; Route proxy Next.js untuk settings, backup/restore, dan master kelas; File `.git` (riwayat commit); Endpoint backend untuk restore SKL dari trash; Template `.env.example` bersih; Origin whitelist pada middleware CORS; Active call site untuk package `backend/worker` dan `RedisBatchJobQueue`; Endpoint health check sistem (`/health`, `/healthz`, `/ready`); Mekanisme graceful shutdown (`signal.Notify`, `server.Shutdown`); Pemantauan kapasitas sistem (disk, memori, database); Penjadwal pemeliharaan berkala (*schedulers / cron*); Logging terstruktur (JSON) dan rotasi log internal (`lumberjack`). |

---

## 6. Recommendations for Remediation (Batch 12+ s.d. Batch 17)

1. **Implement Missing Next.js Proxies & Pages:**
   - Buat `frontend/src/app/api/settings/route.js` (GET & POST handler memanggil `${BACKEND_URL}/api/settings/`).
   - Buat `frontend/src/app/api/master/kelas/route.js` dan `frontend/src/app/api/master/kelas/[id]/route.js`.
   - Tambahkan handler `POST`, `PUT`, `DELETE` pada `frontend/src/app/api/master/tahun/route.js` dan `[id]/route.js`.
   - Buat halaman UI dan proxy Next.js BFF untuk `/backup_restore` atau sembunyikan menu tersebut dari Sidebar.
2. **Fix Path Discrepancies & Route Prefixes:**
   - Perbaiki rute di `frontend/src/app/api/skl/delete/permanent/[id]/route.js` agar memanggil `${BACKEND_URL}/api/skl/permanent/delete/${id}`.
   - Sinkronkan prefix grup admin pada `backend/routes/authRoutes.go` untuk rute register (`adminZone.POST("/register", ...)` tanpa double `/api`).
3. **Switch to Backend Atomic Batch Operations:**
   - Ubah `handleBulkDelete` di `ijazahActionHandler.js` untuk memanggil batch endpoint `POST /api/admin/ijazah/delete/batch`.
   - Ubah proxy `restore/batch` berkas siswa untuk mem-forward langsung ke backend batch endpoint `PUT /api/admin/berkas_siswa/restore/batch`.
4. **Patch Critical Security Vulnerabilities (Phase 15):**
   - Tambahkan sanitasi batasan path direktori pada `backend/helper/unzip.go` untuk menutup celah Zip Slip / Arbitrary File Write.
   - Hapus *dynamic origin reflection* pada `cors.go` dan terapkan *explicit origin whitelist* dari environment.
   - Hapus password default statis pada fungsi `SeedSuperuser()` di `main.go`.
   - Terapkan rate limiting pada endpoint `POST /api/login` untuk mencegah brute-force.
   - Hapus pencetakan kredensial ke stdout pada `uploadToDrive.go:74-80`.
5. **Implement Operational & Reliability Enhancements (Phase 16):**
   - Tambahkan endpoint probe kesehatan sistem non-fatal (`/healthz`, `/ready`) pada backend Go.
   - Terapkan penanganan sinyal OS (`signal.Notify`) dan *graceful shutdown* (`http.Server.Shutdown(ctx)`).
   - Terapkan pembersihan otomatis paska-unduh untuk berkas dump SQL di `os.TempDir()` pada `backupController.go`.
   - Konfigurasi *connection pool* MySQL (`SetMaxOpenConns`, `SetMaxIdleConns`) pada `config/db.go`.
   - Tambahkan context timeout (`exec.CommandContext`) pada pemanggilan engine Python OCR di `helper/scanOCR.go`.
   - Gantikan goroutine in-process unmanaged dengan antrean pesan persisten terkelola yang memiliki mekanisme *retry* dan *supervisor*.
6. **Credential Revocation & Gitignore Hardening:**
   - Revoke Google Service Account key, Dropbox refresh token, dan JWT secret yang terekspos di `backend/env_copy`.
   - Tambahkan `*env_copy*`, `*.local`, dan `*credentials*.json` ke `.gitignore`.
7. **Clean Up Leftover Files & Placeholders:**
   - Hapus 11 file duplikat peninggalan OS (`page copy.jsx`, `uploadSKLSatuanController copy.txt`, dll).
   - Nonaktifkan menu placeholder (Surat Menyurat, Raport, Buku Induk) agar tidak membingungkan pengguna akhir.

