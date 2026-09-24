# Pemetaan Backend (Backend Map)

## Status

Status Audit: COMPLETED — bootstrap server, routing layer, middleware, dan arsitektur backend selesai diaudit

## Struktur Runtime (Runtime Structure)

| Lapisan (Layer) | Lokasi Sumber Aktual | Peran Terkonfirmasi |
|---|---|---|
| Entry point | `backend/main.go` | Memuat env, menghubungkan MySQL/Redis, melakukan automigrate model, menyemai nilai awal (seed), mengonfigurasi Gin, meregistrasikan rute, menjalankan server secara blocking dengan `log.Fatalf` pada port `:8084` |
| Routes | `backend/routes/{routes.go,authRoutes.go}` | Rute publik, grup rute terproteksi JWT, registrasi zona peran (role-zone), dan pendaftaran rate limiter |
| Middleware | `backend/middleware/*.go` | Verifikasi JWT/pencarian user di basis data, pembatasan peran (role gate), CORS whitelist, `LoginRateLimit` (5/menit/IP), dan `GlobalRateLimit` (60/menit/IP) |
| Controllers | `backend/controllers/**` | Validasi HTTP, koordinasi OCR/storage, query GORM, respons streaming, kontroler master data, dashboard statistik, dan `auditLogController.go` (`ListAuditLogs`) |
| Services | `backend/services/berkas_siswa_rollover.go` | Logika transaksi pengarsipan dokumen siswa dan rollover tahun ajaran |
| Helpers | `backend/helper/**` | Disposisi/penyedia storage, subprocess OCR, utilitas format/Excel/PDF/ZIP, dan `audit.go` (`LogAudit` async goroutine + `recover()`) |
| Workers | `backend/worker/**` | Worker antrean Redis warisan (legacy) dan pembersih retensi yang belum terverifikasi; batch saat ini berupa goroutine kontroler |
| Models | `backend/models/**` | Struktur persistensi GORM beserta DTO batch/OCR, serta model `AuditLog` (`auditLog.go`) |

## Contoh Alur Kontroler Aktif

### Unggah Satuan Ijazah (Single Upload)

`POST /api/ijazah/upload` → role-gated admin zone → `UploadSatuanIjazah`:

1. Membaca metadata multipart dan `file_ijazah`.
2. Memeriksa ekstensi PDF, batas ukuran yang dikonfigurasi, dan validasi magic-header.
3. Menulis file sementara (temporary file); menjalankan OCR.
4. Menggabungkan hasil OCR dan field form; menolak deteksi SKL; memvalidasi NISN/nama/duplikasi NISN dan nomor ijazah.
5. Memilih penyedia penyimpanan (storage provider), mengunggah file, lalu membuat rekaman `ArsipIjazah`.
6. Berupaya melakukan pembersihan cloud jika pembuatan basis data gagal; mencatat keberhasilan/kegagalan pada model log per berkas.

### Unggah Batch Ijazah (Batch Upload)

`POST /api/ijazah/upload_batch` memvalidasi Excel dan ZIP, menerapkan batas maksimum 50 PDF, serta meluncurkan `go processBatchAsync(...)`. Goroutine tersebut memproses OCR dan mengunggah berkas, menulis baris batch/log, serta memublikasikan `batch_progress:<id>` ke Redis dengan TTL satu jam. `GET /api/ijazah/batch_status/:id` membaca kunci Redis tersebut.

### Pembaruan Ijazah (Update Ijazah)

`PUT /api/ijazah/update/:id` dibatasi oleh peran admin (admin-gated). Rute ini mendukung metadata JSON atau metadata/berkas multipart, konfirmasi handshake untuk penggantian NISN/berkas, validasi OCR untuk berkas pengganti, dan pencatatan rekaman `LogPerubahanIjazah`.

**Risiko:** Alur ini mengarsipkan/mengubah nama/memindahkan berkas penyedia sebelumnya sebelum mengunggah pengganti, mengabaikan error dari tindakan penyimpanan tersebut, tidak memeriksa error pembaruan GORM atau penulisan log, dan mengembalikan `existing.LinkDrive` tanpa memuat ulang setelah pembaruan. Ini merupakan observasi pada tingkat kode, bukan hasil pengujian runtime.

### Unggah Satuan dan Batch SKL (SKL Single and Batch Upload)

SKL menggunakan pola serupa untuk penggabungan OCR/form, validasi NISN/tahun, pengunggahan penyedia, dan penyimpanan GORM. Batch SKL berjalan sebagai `go processBatchSKLAsync(...)`, menulis progres ke Redis dengan TTL satu jam, dan menyisipkan log batch setelah selesai.

### Unggah Dokumen Siswa (Student-Document Upload)

- Unggah batch dokumen siswa menerima berkas Excel dan `tingkat`, memvalidasi setiap baris, serta melakukan pembuatan rekaman `BerkasSiswa` secara sinkron. Alur ini segera mengembalikan ringkasan; alur ini **tidak** mengembalikan job ID.
- Unggah satuan dokumen siswa menangani slot ijazah depan/belakang dan kartu keluarga, memeriksa konfirmasi penimpaan (overwrite), memanipulasi berkas penyedia, dan mengembalikan `job_id`; formulir memiliki implementasi polling untuk `GET /api/berkas_siswa/status/:id`.
- Keberadaan dan produsen status job Redis untuk unggah satuan memerlukan penelusuran kode sumber lebih lanjut; handler status lokal di kontroler maupun status umum keduanya sama-sama ada.

### Rate Limiting & Audit Trail System (Batch 15)

1. **`backend/middleware/rateLimit.go`:**
   - `LoginRateLimit()`: Menjaga endpoint otentikasi `POST /api/login` dari serangan brute-force dengan batas maksimal 5 percobaan per menit per alamat IP.
   - `GlobalRateLimit()`: Mengamankan seluruh rute `/api/*` dari abusive requests dengan batas 60 request per menit per user/IP.
   - Menggunakan Redis sebagai backend rate-limiter, disertai mekanisme fallback otomatis ke in-memory token bucket jika koneksi Redis terputus.
   - Mengembalikan HTTP status `429 Too Many Requests` dengan format JSON seragam: `{"error": "Terlalu banyak permintaan, coba lagi dalam X detik"}`.
2. **`backend/models/auditLog.go`:**
   - Skema persistensi GORM untuk tabel `audit_logs` dengan kolom: `id`, `user_id`, `user_name`, `action` (CREATE, UPDATE, DELETE, RESTORE, PERMANENT_DELETE, EXPORT, LOGIN), `module` (SKL, IJAZAH, BERKAS_SISWA, MASTER_KELAS, MASTER_TAHUN, USER, AUTH), `target_id`, `target_name`, `detail`, `ip_address`, dan `created_at`.
3. **`backend/controllers/auditLogController.go`:**
   - Menangani `GET /api/audit/logs` dengan filter query string (`module`, `action`, `search`, `page`, `page_size`/`limit`) dan pagination.
4. **`backend/helper/audit.go` (Utils Audit):**
   - Fungsi `LogAudit(c *gin.Context, action, module, targetID, detail, targetName string)` mengeksekusi penulisan log secara non-blocking di dalam goroutine mandiri dengan perlindungan `defer recover()`, memastikan proses bisnis utama tidak pernah terganggu oleh operasi audit log.
5. **`backend/main.go`:**
   - Panggilan startup HTTP server `r.Run(":" + port)` dibungkus secara blocking dengan `log.Fatalf` guna menjamin penanganan error port-binding fatal tercatat secara eksplisit.

## Karakteristik Penanganan Error Kontroler yang Teramati

- Operasi penyimpanan yang berhasil dan diikuti kegagalan basis data terkadang dikompensasi dengan upaya penghapusan cloud, namun hasil error-nya diabaikan.
- Alur kerja destruktif dapat mencatat/mengabaikan error penyedia dan melanjutkan perubahan status basis data.
- Sebagian besar error dikembalikan sebagai string JSON Bahasa Indonesia pada `error`/`message`; kontrak respons tidak didefinisikan secara terpusat.
- GORM digunakan secara langsung di dalam kontroler; tidak ada lapisan repositori/service generik untuk CRUD arsip inti.

## Berkas Bukti (Evidence)

- `backend/main.go`
- `backend/routes/authRoutes.go`
- `backend/middleware/rateLimit.go`
- `backend/models/auditLog.go`
- `backend/controllers/auditLogController.go`
- `backend/helper/audit.go`
- `backend/controllers/arsip_ijazahs/{uploadSatuanIjazahController.go,uploadBatchIjazahController.go,updateIjazahController.go,updateBatchIjazahController.go,deleteIjazahController.go,restoreIjazahController.go,downloadIjazahController.go,getListIjazahController.go}`
- `backend/controllers/arsip_skls/{uploadSKLSatuanController.go,uploadBatchSKLController.go,updateSKLController.go,deleteSKLController.go}`
- `backend/controllers/berkas_siswa/{uploadBerkasSiswaController.go,updateBerkasSiswaController.go,deleteBerkasSiswaController.go,restoreBerkasSiswaController.go}`
- `backend/controllers/{masterKelasController.go,masterTahunController.go,masterJabatanController.go,dashboardController.go}`
- `backend/helper/ensureMaster.go`
- `backend/models/{master_kelas.go,masterTahunAjaran.go,master_jabatan.go}`
- `backend/controllers/{statusBatchController.go,statusController.go}`
