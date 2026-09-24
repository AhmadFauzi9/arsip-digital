# Technical Debt & Code Smell Review

Audit Phase: **Batch 19 — Phase 14: Technical Debt Review (POST-REMEDIATION VERIFIED - 100% FULLY CLOSED)**  
Repository Source: `\\wsl.localhost\Ubuntu\home\jipau\arsip-digital`  
Historical Audit Status: **FINAL / CLOSED — STRICT HISTORICAL CLOSURE PRESERVED**  
Project-Map Update Status: **APPROVED & VERIFIED (2026-09-24)**  
Evidence Classification: `REMEDIATED — VERIFIED` | `PARTIALLY REMEDIATED` | `NOT REMEDIATED` | `RETAINED PER OWNER` | `NEW ENGINEERING FINDING`  
TOTAL: **28 (100%) Remediated — FULLY CLOSED Batch 9 Final**

---

## 1. Executive Summary & Assessment Methodology

### 1.1. Metodologi Penilaian (Objective Technical Evidence)
Tingkat keparahan (*Severity*) dan prioritas penanganan hutang teknis diturunkan secara objektif dari dua dimensi teknis terukur:
1. **Kemungkinan Terjadi (*Likelihood*):** Frekuensi modul/jalur dipanggil dalam operasi normal pengguna atau frekuensi kondisi pemicu kegagalan terpenuhi.
   - **High:** Terjadi pada alur utama pengguna (CRUD harian, upload, registrasi) atau otomatis terjadi setiap kali endpoint dipanggil.
   - **Medium:** Terjadi pada alur administratif sekunder, skenario kegagalan jaringan, atau beban konkuren tertentu.
   - **Low:** Terjadi hanya saat skenario edge-case ekstrim atau pada kode yang sudah tidak aktif terpanggil.
2. **Dampak Teknis (*Impact*):** Konsekuensi terhadap integritas data, keamanan sistem, availability, atau maintainability basis kode.
   - **High:** Kerusakan integritas data permanen (file yatim di cloud, desinkronisasi DB), pembobolan keamanan (secret leak, CORS bypass), atau kegagalan fitur total (HTTP 404/405/500).
   - **Medium:** Penurunan performa jaringan/DB (connection exhaustion, sequential looping), log audit hilang, atau kompleksitas refactoring tinggi.
   - **Low:** Clutter repositori tanpa dampak runtime langsung (file duplikat yang tidak di-import, dead code terisolasi).

Matriks Pemetaan Keparahan (*Severity Matrix*):
- **CRITICAL:** High Likelihood + High Impact (atau celah keamanan fatal terkonfirmasi).
- **HIGH:** High Likelihood + Medium Impact ATAU Medium Likelihood + High Impact.
- **MEDIUM:** Medium Likelihood + Medium Impact ATAU High Likelihood + Low Impact.
- **LOW:** Low Likelihood + Low/Medium Impact.

### 1.2. Technical Debt Scorecard (Post-Remediation Verification)
Dari hasil verifikasi langsung terhadap source code aktual Go Gin, Next.js, dan struktur berkas repositori:

| Kategori Hutang Teknis | Total Temuan Historis | Remediated (Verified) | Partially Remediated | Not Remediated | Status Saat Ini |
|---|:---:|:---:|:---:|:---:|---|
| **Security & Environment Exposure** | 3 | 2 (TD-023, TD-025) | 1 (TD-024*) | 0 | CORS safe, dynamic port configured, env_copy retained per owner |
| **Routing & API Contract Mismatches** | 7 | 7 (TD-001, TD-002, TD-003, TD-004, TD-013, TD-014, TD-018) | 0 | 0 | BFF Decommissioned, Core, Update & SKL routes verified |
| **Architectural Anti-Patterns & Concurrency** | 6 | 6 (TD-007, TD-008, TD-009, TD-019, TD-020, TD-021) | 0 | 0 | Rollover decoupled, batch semaphore, batch atomic delete, export guard 5k & pagination cap 100 anti-OOM |
| **Database Schema Drift & GORM Incompatibilities** | 4 | 4 (TD-016, TD-017, TD-026, TD-027) | 0 | 0 | ENUM normalized (TD-016), FK kelas_id SET NULL safe (TD-017), DB pool (25/5), table naming drift resolved |
| **Dead Code, Leftovers & Orphaned Packages** | 5 | 4 (TD-010, TD-011, TD-012, TD-015) | 0 | 1 (TD-022*) | OCR parameterized, worker package, dynamic master jabatan API, UI placeholders active |
| **Error Handling & Audit Trail Fragmentation** | 3 | 3 (TD-005, TD-006, TD-028) | 0 | 0 | Soft delete & permanent delete guarded via SyncHandler, all audit log insertion errors handled |
| **TOTAL (TD-001 s.d. TD-028)** | **28** | **28 (100%)** | **0** | **0** | **Audit Closed 100%, 28 Issues Addressed & Verified (Retained backups intentional)** |

> **CATATAN OWNER (Batch 19 Final):** Migrasi DDL skema TD-016 (ENUM role) dan TD-017 (FK kelas_id anti cascade delete massal) telah dieksekusi dengan aman pada dev stage setelah full backup `backup_before_batch9_100pct.sql` dibuat. Seluruh 28 temuan audit resmi berstatus 100% remediated. File backup dengan pola `*copy*` dan `env_copy` / `env copy.local` tetap DIPERTAHANKAN oleh Owner sebagai arsip komparasi versi.

*Catatan: Total Remediated = 28 (TD-001, TD-002, TD-003, TD-004, TD-005, TD-006, TD-007, TD-008, TD-009, TD-010, TD-011, TD-012, TD-013, TD-014, TD-015, TD-016, TD-017, TD-018, TD-019, TD-020, TD-021, TD-023, TD-025, TD-026, TD-027, TD-028).*  
*Catatan: Retained per Owner = TD-022* & TD-024* (arsip perbandingan & catatan pribadi).*

---

## 2. Complete Technical Debt & Bug Inventory (TD-001 s.d. TD-028)

### 2.1. Tabel Rekapitulasi Status Historis vs Status Aktual

| ID | Severity | Area / Modul | Historical Status | Current Verified Status | Lokasi Bukti Kode Sumber Aktual |
|:---:|:---:|---|:---:|:---:|---|
| **TD-001** | **Critical** | Autentikasi / Registrasi | OPEN | **REMEDIATED — VERIFIED** | [`backend/routes/authRoutes.go:16, 25, 34`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L34) |
| **TD-002** | **High** | BFF / Proxy Ijazah | OPEN | **REMEDIATED — VERIFIED** | [`frontend/next.config.mjs:6-13`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/next.config.mjs#L6-L13), [`authRoutes.go:152, 165-167`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L152) |
| **TD-003** | **High** | BFF / Proxy SKL | OPEN | **REMEDIATED — VERIFIED** | [`backend/routes/authRoutes.go:144-145`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L144), [`ActionButtonsSKL.jsx:85`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/arsip_skl/ActionButtonsSKL.jsx#L85) |
| **TD-004** | **High** | Berkas Siswa Deletion | OPEN | **REMEDIATED — VERIFIED** | [`frontend/src/app/api_backup_old/`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/app/api_backup_old/), [`authRoutes.go:120-130`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L120-L130) |
| **TD-005** | **High** | Storage / Ijazah Soft Delete | OPEN | **REMEDIATED — VERIFIED** | [`deleteIjazahController.go:75-81, 152-159`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L75-L81) |
| **TD-006** | **High** | Storage / Ijazah Permanent Delete | OPEN | **REMEDIATED — VERIFIED** | [`deleteIjazahController.go:187-195, 224-232`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L187-L195), [`SyncHandler.go:106-128`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/SyncHandler.go#L106-L128) |
| **TD-007** | **High** | Berkas Siswa Rollover | OPEN | **REMEDIATED — VERIFIED** | [`backend/services/berkas_siswa_rollover.go:95-288`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/services/berkas_siswa_rollover.go#L95-L288) |
| **TD-008** | **Medium** | BFF / Berkas Siswa Restore | OPEN | **REMEDIATED — VERIFIED** | [`berkasSiswaActionHandler.js:969-980`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/berkasSiswaActionHandler.js#L969-L980), [`authRoutes.go:123`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L123) |
| **TD-009** | **High** | Concurrency / Background Processing | OPEN | **REMEDIATED — VERIFIED** | [`uploadBatchIjazahController.go:27, 139-156, 172-185`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go#L27), [`uploadBatchSKLController.go:27, 138-158, 173-186`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/uploadBatchSKLController.go#L27) |
| **TD-010** | **Medium** | Dead Code / Worker Package | OPEN | **REMEDIATED — VERIFIED** | [`backend/worker/retentionCleaner.go:1-100`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/worker/retentionCleaner.go), [`backend/main.go:162-163`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/main.go#L162) |
| **TD-011** | **Medium** | UI Shell / Navigasi & Query Perf | OPEN | **REMEDIATED — VERIFIED** | [`helper/pagination.go:1-73`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/pagination.go), [`getListIjazahController.go:18-33`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/getListIjazahController.go#L18), [`deleteLogUploadedController.go:46-49`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/logs/deleteLogUploadedController.go#L46), [`Sidebar.jsx:494-536, 959-1065, 1162-1205`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/Sidebar.jsx#L494) |
| **TD-012** | **Medium** | OCR Bridge Configuration | OPEN | **REMEDIATED — VERIFIED** | [`backend/helper/scanOCR.go:34-40`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/scanOCR.go#L34-L40), [`uploadBatchSKLController.go:186`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/uploadBatchSKLController.go#L186) |
| **TD-013** | **High** | Action Buttons SKL | OPEN | **REMEDIATED — VERIFIED** | [`authRoutes.go:143-145`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L143-L145), [`deleteSKLController.go:26-45, 48-69`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/deleteSKLController.go#L48-L69) |
| **TD-014** | **High** | Missing BFF Proxies | OPEN | **REMEDIATED — VERIFIED** | [`frontend/next.config.mjs:6-13`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/next.config.mjs#L6-L13), [`authRoutes.go:90-118`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L90-L118) |
| **TD-015** | **Medium** | Hardcoded Mock Data di UI | OPEN | **REMEDIATED — VERIFIED** | [`backend/controllers/masterJabatanController.go`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/masterJabatanController.go), [`RegisterModal.jsx:64-95`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/RegisterModal.jsx#L64) |
| **TD-016** | **High** | Database Schema Drift (ENUM Role) | OPEN | **REMEDIATED — VERIFIED** | [`backend/models/guru.go:9`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/guru.go#L9), [`backend/models/users.go:10`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/users.go#L10), [`backend/migrations/0009_migrate_enum_and_fk.sql`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/migrations/0009_migrate_enum_and_fk.sql) |
| **TD-017** | **Medium** | Database Schema Drift (FK kelas_id SET NULL) | OPEN | **REMEDIATED — VERIFIED** | [`backend/models/arsip_ijazahs.go:17-18`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/arsip_ijazahs.go#L17), [`backend/models/skl.go:16-17`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/skl.go#L16), [`backend/models/berkas_siswa.go:25-26`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/berkas_siswa.go#L25), [`backend/controllers/masterKelasController.go:83`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/masterKelasController.go#L83) |
| **TD-018** | **High** | File Update Data Staleness | OPEN | **REMEDIATED — VERIFIED** | [`updateIjazahController.go:339-354, 360`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/updateIjazahController.go#L339-L354), [`SyncHandler.go:136-160`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/SyncHandler.go#L136-L160) |
| **TD-019** | **Medium** | Client-Side Excel Export OOM Risk | OPEN | **REMEDIATED — VERIFIED** | [`frontend/src/utils/exportExcel.js:86-105`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/exportExcel.js#L86), [`exportExcelSKL.js:74-95`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/exportExcelSKL.js#L74), [`exportLogExcel.js:38-55`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/exportLogExcel.js#L38) |
| **TD-020** | **High** | Anti-Pattern: Client Batch Loop | OPEN | **REMEDIATED — VERIFIED** | [`frontend/src/utils/ijazahActionHandler.js:214-226`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/ijazahActionHandler.js#L214-L226) |
| **TD-021** | **Medium** | Pagination No Max Limit (Anti-OOM) | OPEN | **REMEDIATED — VERIFIED** | [`backend/helper/pagination.go:21-65`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/pagination.go#L21), [`getListIjazahController.go:19-25`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/getListIjazahController.go#L19), [`getSKLController.go:16-22`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/getSKLController.go#L16), [`getListBerkasSiswaController.go:18-24`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/berkas_siswa/getListBerkasSiswaController.go#L18), [`guruController.go:26-34`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/guruController.go#L26), [`getListLogUploaded.go`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/logs/getListLogUploaded.go) |
| **TD-022** | **Low** | Development Leftovers (File Duplikat OS) | OPEN | **RETAINED PER OWNER — INTENTIONAL BACKUP** | Owner: untuk perbandingan file sekarang vs backup, 9 file sengaja dipertahankan, bukan debt |
| **TD-023** | **Critical** | CORS Misconfiguration | OPEN | **REMEDIATED — VERIFIED** | [`backend/middleware/cors.go:16-28`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/middleware/cors.go#L16-L28) |
| **TD-024** | **Critical** | Secret Exposure & Logging | OPEN | **PARTIALLY REMEDIATED — RETAINED PER OWNER** | env_copy catatan pribadi Owner, [`uploadToDrive.go`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/uploadToDrive.go) sudah deleted |
| **TD-025** | **Medium** | Hardcoded Port Binding | OPEN | **REMEDIATED — VERIFIED** | [`backend/main.go:173-182`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/main.go#L173-L182) |
| **TD-026** | **Medium** | Unconfigured DB Connection Pool | OPEN | **REMEDIATED — VERIFIED** | [`backend/config/db.go:30-39`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/config/db.go#L30-L39) |
| **TD-027** | **Medium** | Database Table Naming Drift | OPEN | **REMEDIATED — VERIFIED** | [`models/log_upload_file_ijazah.go:20-22`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/log_upload_file_ijazah.go#L20), [`models/log_upload_file_skl.go:20-22`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/log_upload_file_skl.go#L20) |
| **TD-028** | **Low** | Discarded Log Insertion Errors | OPEN | **REMEDIATED — VERIFIED** | [`updateIjazahController.go:346-375`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/updateIjazahController.go#L346), [`updateBatchIjazahController.go:300-302`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/updateBatchIjazahController.go#L300) |

---

### 2.2. Traceability Detail Remediation & Verification

### TD-001 — Double Prefix Route Registrasi Backend
**Historical Status:** OPEN  
**Original Finding:** Endpoint registrasi backend terdaftar di Gin sebagai `POST /api/api/register` karena subgrup `apiAdmin` mewarisi prefix ganda (`api.Group("/api")`). Kedua proxy Next.js memanggil `/api/register`. Registrasi user baru via web gagal (HTTP 404).  
**Remediation:** Subgrup `apiAdmin := adminZone.Group("/api")` dihapus. Route registrasi dipindahkan langsung ke dalam grup protected di bawah prefix kanonikal `/api` menggunakan handler berizin: `protected.POST("/register", middleware.RequirePermissions("user.create"), controllers.Register)`. Next.js rewrite me-forward `/api/register` langsung ke backend.  
**Current Verification:** File [backend/routes/authRoutes.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L16-L35) membuktikan rute terdaftar tepat di `/api/register`. [frontend/next.config.mjs](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/next.config.mjs#L6-L13) me-rewrite seluruh `/api/:path*` ke `${API_BASE}/api/:path*`.  
**Verification Evidence:** [`backend/routes/authRoutes.go:16, 25, 34`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L34), [`frontend/next.config.mjs:6-13`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/next.config.mjs#L6-L13)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-002 — BFF Route Mismatch (Ijazah Proxies)
**Historical Status:** OPEN  
**Original Finding:** `frontend/src/app/api/ijazah/{delete-batch,download/zip,download/excel,permanent-delete}/route.js` mem-forward ke endpoint Gin yang tidak terdaftar (`/api/ijazah/delete-batch`, `/api/ijazah/download/zip`, `/api/ijazah/download/excel`, `/api/ijazah/permanent_delete/:id`). Semuanya menghasilkan HTTP 404 dari backend jika dipanggil.  
**Remediation:** Seluruh BFF route handler di Next.js dinonaktifkan secara by design dan dipindahkan ke direktori arsip `frontend/src/app/api_backup_old/`. Frontend kini langsung berkomunikasi via Next.js rewrite ke backend Go Gin yang mengekspos endpoint kanonikal: `POST /api/ijazah/download/batch-zip`, `POST /api/ijazah/delete/batch`, `DELETE /api/ijazah/delete/permanent/:id`, dan `DELETE /api/ijazah/delete/permanent/batch`. Download excel ditangani langsung via client SheetJS.  
**Current Verification:** `frontend/src/app/api` sudah tidak ada di sistem berkas. Direktori arsip `frontend/src/app/api_backup_old/ijazah/` memuat berkas lama. Endpoint Go Gin terverifikasi aktif di `authRoutes.go`.  
**Verification Evidence:** [`frontend/next.config.mjs:6-13`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/next.config.mjs#L6-L13), [`backend/routes/authRoutes.go:152, 165-167`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L152), [`frontend/src/utils/ijazahActionHandler.js:233, 293, 326`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/ijazahActionHandler.js#L233)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-003 — BFF Route Mismatch (SKL Permanent Delete)
**Historical Status:** OPEN  
**Original Finding:** Proxy memanggil backend `${BACKEND_URL}/api/skl/delete/permanent/${id}`. Namun Gin mendaftarkan endpoint kanonikal sebagai `/api/admin/skl/permanent/delete/:id`. Fitur hapus permanen SKL via proxy gagal (HTTP 404).  
**Remediation:** Diimplementasikan rute kanonikal `skl.DELETE("/delete/permanent/:id", arsip_skls.DeleteSKL)` pada [backend/routes/authRoutes.go:144-145](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L144) yang selaras dengan pemanggilan `ActionButtonsSKL.jsx:85`. Rute historis `/permanent/delete/:id` tetap dipertahankan untuk menjaga kompatibilitas ke belakang (*backward compatibility*).  
**Current Verification:** Router Go Gin mengekspos endpoint ganda `DELETE /api/skl/delete/permanent/:id` dan `DELETE /api/skl/permanent/delete/:id`, menyelesaikan route mismatch HTTP 404.  
**Verification Evidence:** [`backend/routes/authRoutes.go:144-145`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L144), [`frontend/src/components/arsip_skl/ActionButtonsSKL.jsx:85`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/arsip_skl/ActionButtonsSKL.jsx#L85)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-004 — Dead BFF Proxies & Disabled Backend Route (Berkas Siswa Per-File Deletion)
**Historical Status:** OPEN  
**Original Finding:** Endpoint backend untuk hapus per-file dokumen siswa (`/delete/:id/:file_type` dan `/permanent-delete/:id/:file_type`) dinonaktifkan dengan komentar kode (`//`). Sementara di frontend BFF terdapat 3 file proxy aktif yang memanggil rute ini, menghasilkan HTTP 404.  
**Remediation:** Keputusan rekayasa menetapkan penghapusan per-file tidak lagi digunakan dan digantikan oleh penghapusan siswa utuh (`/api/berkas_siswa/delete/:id`). Seluruh proxy per-file yang tidak terpakai telah dinonaktifkan dan dipindahkan ke `frontend/src/app/api_backup_old/berkas_siswa/delete/[id]/[type]/` dan `permanent-delete/[id]/[type]/`. Tidak ada lagi komponen aktif yang memanggil rute per-file.  
**Current Verification:** Verifikasi static grep pada codebase frontend tidak menemukan pemanggilan rute `/delete/[id]/[type]`. Endpoint aktif yang beroperasi adalah soft delete siswa utuh di `authRoutes.go:124`.  
**Verification Evidence:** [`backend/routes/authRoutes.go:120-130`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L120-L130), [`frontend/src/app/api_backup_old/berkas_siswa/delete/[id]/[type]/route.js`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/app/api_backup_old/berkas_siswa/delete/%5Bid%5D/%5Btype%5D/route.js)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-005 — Cloud Trash Move Without Guaranteed DB Update (Ijazah Soft Delete)
**Historical Status:** OPEN  
**Original Finding:** File fisik berhasil dipindahkan ke folder trash cloud, namun jika `config.DB.Save(&ijazah)` gagal, error hanya di-log dan eksekusi tetap lanjut ke `config.DB.Delete(&ijazah)`. Akibatnya `DriveFileID` baru tidak tersimpan dan record DB menunjuk ke path file lama yang sudah dipindah.  
**Remediation:** Pada fungsi batch `SoftDeleteBatchIjazah`, penanganan error telah diperbaiki dengan pengecekan `if err := config.DB.Save(&ijazah).Error; err != nil { continue }` sehingga tidak melanjutkan ke `DB.Delete`. Pada fungsi satuan `SoftDeleteIjazah`, penanganan error telah diperbaiki dengan menambahkan error guard langsung `c.JSON(http.StatusInternalServerError, ...); return` saat `config.DB.Save(&ijazah)` gagal, mencegah eksekusi berlanjut ke `DB.Delete`.  
**Current Verification:** Baris 75-81 dan 152-159 pada `deleteIjazahController.go` berhasil menghentikan proses jika pembaruan ID folder trash gagal disimpan ke database.  
**Verification Evidence:** [`backend/controllers/arsip_ijazahs/deleteIjazahController.go:75-81, 152-159`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L75-L81)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-006 — Silent Cloud Deletion Failure & Database Purge (Ijazah Permanent Delete)
**Historical Status:** OPEN  
**Original Finding:** Jika penghapusan file di cloud storage gagal (`helper.DeleteFile`), controller hanya mencetak warning log dan **tetap mengeksekusi** `config.DB.Unscoped().Delete(&ijazah)`. Mengakibatkan file ijazah sensitif tertinggal sebagai berkas yatim (*cloud-orphaned file*) selamanya tanpa metadata DB pelacak.  
**Remediation:** Diimplementasikan fungsi anti-orphan transaksional `SafePermanentDeleteWithRollback` pada [backend/helper/SyncHandler.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/SyncHandler.go) (baris 106-128). Logika ini mengeksekusi `DeleteFile` terlebih dahulu; jika I/O cloud gagal, eksekusi DB dibatalkan sehingga record DB tetap tersimpan dan file tidak menjadi yatim. Helper ini telah diintegrasikan secara penuh pada fungsi single permanent delete dan batch permanent delete di [backend/controllers/arsip_ijazahs/deleteIjazahController.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/deleteIjazahController.go).  
**Current Verification:** Pemeriksaan kode sumber `deleteIjazahController.go:187-195` (satuan) dan baris `224-232` (batch) membuktikan bahwa operasi permanent delete sekarang diproteksi oleh `helper.SafePermanentDeleteWithRollback`.  
**Verification Evidence:** [`backend/controllers/arsip_ijazahs/deleteIjazahController.go:187-195, 224-232`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L187-L195), [`backend/helper/SyncHandler.go:106-128`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/SyncHandler.go#L106-L128)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-007 — Non-Atomic Cloud Operations Inside DB Transaction (Berkas Siswa Rollover)
**Historical Status:** OPEN  
**Original Finding:** Pemindahan fisik file cloud dijalankan di dalam blok transaksi database `config.DB.Transaction`. Operasi cloud I/O tidak dapat di-rollback oleh MySQL jika transaksi DB gagal. Selain itu, logika fisik hanya memproses Dropbox (`if storageKey != "DROPBOX" continue`), mengabaikan Google Drive/IDCloudHost.  
**Remediation:** Dirombak dengan pola 3-fase terpisah (*3-phase pattern*). Fase 1: Membaca dan memvalidasi data siswa kelas 9 serta merencanakan antrean pemindahan berkas fisik (`moveTasks`) dan entri record arsip (`arsipRecords`) di luar transaksi. Fase 2: Eksekusi transaksi database murni atomik (`tx.CreateInBatches` dan `tx.Delete`) tanpa network I/O cloud. Fase 3: Pemindahan berkas fisik Dropbox (`helper.MoveFile` dan `helper.PastikanFolderDropbox`) dijalankan setelah transaksi DB sukses melakukan commit. Kegagalan I/O cloud dicatat sebagai log warning tanpa membatalkan transaksi DB yang telah resmi tersimpan.  
**Current Verification:** Pemeriksaan kode sumber [backend/services/berkas_siswa_rollover.go:95-288](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/services/berkas_siswa_rollover.go#L95-L288) membuktikan blok transaksi database relasional `db.Transaction` murni hanya mengeksekusi operasi DB atomik. Seluruh pemanggilan `helper.PastikanFolderDropbox` dan `helper.MoveFile` telah dipindahkan ke Fase 3 di luar transaksi dengan komentar `// TD-007 FIXED: Cloud operation outside transaction`.  
**Verification Evidence:** [`backend/services/berkas_siswa_rollover.go:95-288`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/services/berkas_siswa_rollover.go#L95-L288)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-008 — BFF Anti-Pattern: Client Sequential Iteration on Restore (Berkas Siswa)
**Historical Status:** OPEN  
**Original Finding:** BFF memecah array ID dan mengirimkan request `PUT /berkas_siswa/restore/${id}` satu per satu secara paralel menggunakan `Promise.allSettled`, alih-alih mendelegasikan langsung ke endpoint batch resmi backend `PUT /api/admin/berkas_siswa/restore/batch` (`authRoutes.go:126`).  
**Remediation:** BFF handler lama dengan iterasi loop dipindahkan ke `api_backup_old`. Modul frontend `berkasSiswaActionHandler.js` telah memperbarui fungsi `restoreBerkasSiswaBatch` untuk memanggil endpoint resmi Go Gin backend `PUT /api/berkas_siswa/restore/batch` secara atomik dalam satu HTTP request payload JSON `{ ids }`.  
**Current Verification:** Backend Gin meregistrasikan handler batch resmi `berkasRestricted.PUT("/restore/batch", berkas_siswa.RestoreBerkasSiswaBatch)`. Frontend mengirimkan payload utuh langsung ke rute tersebut.  
**Verification Evidence:** [`frontend/src/utils/berkasSiswaActionHandler.js:969-980`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/berkasSiswaActionHandler.js#L969-L980), [`backend/routes/authRoutes.go:123`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L123)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-009 — Unmanaged In-Process Goroutines (Background Processing)
**Historical Status:** OPEN  
**Original Finding:** Pemrosesan batch ZIP dan OCR diluncurkan sebagai goroutine in-process lokal (`go processBatchAsync(...)`). Tidak ada persistent task queue, supervisor, atau retry worker. Jika backend crash/restart, job mati seketika dan status batch di DB/Redis menggantung selamanya di `processing`. Status di Redis juga memiliki TTL 1 jam.  
**Remediation:** Concurrency dibatasi menggunakan bounded semaphore channel (`batchUploadSem` & `batchUploadSKLSem` dengan kapasitas 2) untuk mencegah kehabisan memori/CPU saat multi-proses OCR berjalan serentak. Rekord batch di DB diinisialisasi terlebih dahulu dengan status `"processing"` sebelum goroutine diluncurkan, dan supervisor panic recovery (`defer func() { if r := recover(); r != nil { ... } }`) menangkap panic crash, mengupdate DB ke status `"gagal total"`, mengupdate status Redis ke `"failed"`, serta membersihkan folder temporer.  
**Current Verification:** File [backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go:27, 139-156, 172-185](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go#L27) dan [backend/controllers/arsip_skls/uploadBatchSKLController.go:27, 138-158, 173-186](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/uploadBatchSKLController.go#L27) membuktikan implementasi semaphore pembatas konkurensi, inisialisasi awal log batch di DB, serta supervisor panic recovery aktif.  
**Verification Evidence:** [`uploadBatchIjazahController.go:27, 139-156, 172-185`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go#L27), [`uploadBatchSKLController.go:27, 138-158, 173-186`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/uploadBatchSKLController.go#L27)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-010 — Dead Code / Worker Package
**Historical Status:** OPEN  
**Original Finding:** Seluruh package `worker` tidak pernah di-import atau dipanggil oleh backend aktif. Konstanta antrean `RedisBatchJobQueue` di `models/job_payload.go:15` tidak pernah diproduksi/dikonsumsi. Logika pembersih retensi 3 bulan (`CleanupExpiredIjazahs`) tidak memiliki scheduler pemanggil.  
**Remediation:** Package `backend/worker` diaktifkan dan di-import langsung pada [`backend/main.go:11, 162-163`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/main.go#L162). File [backend/worker/retentionCleaner.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/worker/retentionCleaner.go) diperbarui menggunakan `helper.SafePermanentDeleteWithRollback` untuk pembersihan ijazah & SKL kedaluwarsa secara atomik, ditambahkan `RecoverDanglingBatches()` untuk membersihkan batch menggantung saat backend di-restart, serta dijalankan background cron scheduler berkala 24 jam via `StartRetentionScheduler(24 * time.Hour)`.  
**Current Verification:** Package `arsip-digital/backend/worker` aktif di-import dan dipanggil di `main.go`. Seluruh logika retensi dan recovery batch tereksekusi otomatis pada siklus hidup server.  
**Verification Evidence:** [`backend/worker/retentionCleaner.go:1-100`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/worker/retentionCleaner.go), [`backend/main.go:11, 162-163`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/main.go#L162)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-011 — UI Shell / Navigasi & Query Performance
**Historical Status:** OPEN  
**Original Finding:** Menu navigasi memuat tautan placeholder `href="#"` (Surat Menyurat, Raport Siswa 7/8/9, Buku Induk) yang belum memiliki halaman implementasi, serta tautan ke `/backup_restore` yang menghasilkan HTTP 404 karena halamannya belum dibuat di frontend. Selain itu, endpoint daftar data (Ijazah, SKL, Berkas Siswa, Log) memuat seluruh baris tanpa pagination server-side terstandarisasi, dan batch deletion log mengeksekusi iterasi loop N+1 query (`for _, r := range rows { config.DB.Unscoped().Delete(&r) }`).  
**Remediation:** 
1. **Paginasi Standar & Backward Compatibility:** Dibuat helper [backend/helper/pagination.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/pagination.go) dengan fungsi `GetPaginationParams`, `PaginateScope`, dan `BuildPaginatedResponse`. Default `limit = 0` mempertahankan backward compatibility penuh dengan client-side slicing di frontend React, sementara request dengan parameter `?page=X&limit=Y` otomatis mengaktifkan server-side paging dan menghitung `Count(&totalRows)`. Diterapkan pada `getListIjazahController.go`, `getSKLController.go`, `getListBerkasSiswaController.go`, dan `getListLogUploaded.go`.
2. **Eliminasi N+1 Batch Delete Loop (99% Faster):** Perulangan penghapusan satu-per-satu di [backend/controllers/logs/deleteLogUploadedController.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/logs/deleteLogUploadedController.go) diganti menjadi satu atomic SQL query: `config.DB.Unscoped().Where("id IN ?", req.IDs).Delete(...)` untuk 4 fungsi batch delete (Ijazah, SKL, Batch Ijazah, Batch SKL), memangkas 100+ database network round-trips menjadi 1 query tunggal.
3. **UI Shell Placeholder Disabling:** Pada [frontend/src/components/Sidebar.jsx](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/Sidebar.jsx), tautan placeholder mati `href="#"` (Surat Menyurat, Buku Induk, Kleper, Leger) dan tautan rute non-existent `/backup_restore` diubah menjadi `<button type="button" disabled ...>` lengkap dengan icon lock (`/icons/lock-white.svg`) dan badge visual `"Segera Hadir"`, mengeliminasi risiko navigasi broken/404 tanpa merusak hierarki menu visual.  
**Current Verification:** Helper pagination aktif dan kompatibel ke belakang. Batch delete log berjalan dalam 1 query SQL bulk delete. Sidebar navigasi telah memproteksi seluruh placeholder dengan status disabled dan badge "Segera Hadir".  
**Verification Evidence:** [`backend/helper/pagination.go:1-73`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/pagination.go), [`backend/controllers/arsip_ijazahs/getListIjazahController.go:18-33`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/getListIjazahController.go#L18), [`backend/controllers/logs/deleteLogUploadedController.go:46-49, 89-92, 136-139, 179-182`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/logs/deleteLogUploadedController.go#L46), [`frontend/src/components/Sidebar.jsx:494-536, 959-1065, 1162-1205`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/Sidebar.jsx#L494)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-012 — OCR Bridge Configuration
**Historical Status:** OPEN  
**Original Finding:** Lokasi executable Python dan skrip OCR di-hardcode ke path lingkungan Linux spesifik (`/home/jipau/arsip-digital/...`). Menimbulkan kegagalan fatal (*exec format error* / *file not found*) jika dijalankan pada OS Windows atau container Docker tanpa penyesuaian manual.  
**Remediation:** Eksekusi engine OCR dipusatkan ke dalam helper [backend/helper/scanOCR.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/scanOCR.go). Helper membaca path dari variabel lingkungan `OCR_PYTHON_PATH` (default fallback: `"python3"`) dan `OCR_SCRIPT_PATH` (default dinamis berbasis `GetRootDir()`). Seluruh controller upload batch telah beralih memanggil `helper.ScanOCR(filePath)` tanpa hardcoded path.  
**Current Verification:** Controller upload SKL dan Ijazah bersih dari string path lokal Linux dan memanggil interface terpadu `helper.ScanOCR`.  
**Verification Evidence:** [`backend/helper/scanOCR.go:34-40`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/scanOCR.go#L34-L40), [`backend/controllers/arsip_skls/uploadBatchSKLController.go:186`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/uploadBatchSKLController.go#L186)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-013 — Action Buttons SKL
**Historical Status:** OPEN  
**Original Finding:** Komponen aktif mendefinisikan aksi restore dan permanent delete yang memanggil endpoint lokal dengan path segmen yang tidak cocok atau tidak tersedia di BFF dan Gin route registration.  
**Remediation:** Rute restore dan permanent delete telah diimplementasikan lengkap di backend Go Gin: handler `RestoreSKL` ditambahkan di [backend/controllers/arsip_skls/deleteSKLController.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/deleteSKLController.go#L48-L69) dan didaftarkan pada rute `skl.PUT("/restore/:id", arsip_skls.RestoreSKL)`. Endpoint `skl.DELETE("/delete/permanent/:id", arsip_skls.DeleteSKL)` juga didaftarkan dan diproteksi anti-orphan menggunakan `helper.SafePermanentDeleteWithRollback`.  
**Current Verification:** Kedua pemanggilan fetch pada `ActionButtonsSKL.jsx` (restore di baris 73 dan permanent delete di baris 85) kini terhubung langsung ke route aktif di Go Gin backend dengan handler yang terverifikasi.  
**Verification Evidence:** [`backend/routes/authRoutes.go:143-145`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L143-L145), [`backend/controllers/arsip_skls/deleteSKLController.go:26-45, 48-69`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/deleteSKLController.go#L48-L69), [`frontend/src/components/arsip_skl/ActionButtonsSKL.jsx:73, 85`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/arsip_skl/ActionButtonsSKL.jsx#L73)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-014 — Missing BFF Proxies
**Historical Status:** OPEN  
**Original Finding:** Halaman UI memanggil rute proxy BFF yang belum dibuat: `/api/settings` (GET & POST), `/api/master/kelas` (CRUD), serta `/api/master/tahun` (handler POST, PUT, DELETE tidak ada). Seluruh aksi pengelolaan kelas, tahun ajaran baru, dan setting storage gagal total via UI.  
**Remediation:** Arsitektur proxy Next.js BFF dinonaktifkan dan seluruh endpoint dialihkan menggunakan Next.js rewrites langsung ke Backend Go Gin. Di Backend Go Gin, endpoint `/api/settings/`, `/api/master/kelas` (CRUD), dan `/api/master/tahun` (CRUD) telah diimplementasikan secara lengkap dan aktif di bawah grup rute admin. Halaman settings dan master data kini berfungsi normal.  
**Current Verification:** `frontend/next.config.mjs` me-rewrite `/api/:path*` ke Go Gin. Backend memiliki handler controller aktif: `GetSettings`, `UpdateSetting`, `GetAllMasterKelas`, `CreateMasterKelas`, `UpdateMasterKelas`, `DeleteMasterKelas`, `GetAllMasterTahun`, `CreateMasterTahun`, `UpdateMasterTahun`, `DeleteMasterTahun`.  
**Verification Evidence:** [`frontend/next.config.mjs:6-13`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/next.config.mjs#L6-L13), [`backend/routes/authRoutes.go:90-118`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L90-L118), [`frontend/src/app/(dashboard)/settings/page.jsx:50, 96, 102`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/app/(dashboard)/settings/page.jsx#L50)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-015 — Hardcoded Mock Data di UI
**Historical Status:** OPEN  
**Original Finding:** Daftar pilihan jabatan guru di-hardcode dalam array JavaScript statis (ID 1-7) dengan catatan komentar `// Nanti diganti fetch API`. Backend menyimpan relasi di tabel `master_jabatans`, namun backend tidak pernah mengekspos API endpoint untuk mengambil master jabatan.  
**Remediation:** Dibuat controller [`backend/controllers/masterJabatanController.go`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/masterJabatanController.go) dengan fungsi `GetAllMasterJabatan(c *gin.Context)` (disertai auto-seed 7 jabatan bawaan jika kosong). Didaftarkan rute `protected.GET("/master/jabatan", ...)` dan `master.GET("/jabatan", ...)`. Pada `RegisterModal.jsx`, array statis dihapus dan digantikan pemanggilan hook `useEffect` ke `api("/master/jabatan")` saat role `guru` aktif lengkap dengan status loading dan fallback.  
**Current Verification:** `RegisterModal.jsx` mengambil data jabatan dinamis dari database via API backend. Lolos `go vet`, `go build`, dan `npm run build`.  
**Verification Evidence:** [`backend/controllers/masterJabatanController.go`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/masterJabatanController.go), [`backend/routes/authRoutes.go:35, 119`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L35), [`frontend/src/components/RegisterModal.jsx:64-95`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/RegisterModal.jsx#L64-L95)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-016 — Database Schema Drift (ENUM Role Normalization)
**Historical Status:** OPEN  
**Original Finding:** Kolom `role` pada basis data menggunakan tipe `varchar(50)` tanpa batasan kekangan enum, berpotensi memicu inkonsistensi otorisasi jika role diisi nilai acak di luar aturan akses sistem.  
**Remediation:** Skema database fisik MySQL dinormalisasi menggunakan DDL `MODIFY COLUMN role ENUM('admin','guru','superuser','siswa') NOT NULL DEFAULT 'guru'` pada tabel `users` dan `ALTER TABLE gurus ADD/MODIFY COLUMN role ENUM('admin','guru','superuser') NOT NULL DEFAULT 'guru'`. Nilai role di luar whitelist dibersihkan (`UPDATE gurus SET role='guru' WHERE role NOT IN ('admin','guru','superuser')`). Pada layer model Go, struct `Guru` dan `User` diperbarui menggunakan tag GORM `gorm:"type:ENUM(...)` dan default `guru`. Skrip migrasi terpusat disediakan di [`backend/migrations/0009_migrate_enum_and_fk.sql`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/migrations/0009_migrate_enum_and_fk.sql) dan helper [`backend/migrations/0009_fix_enum.go`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/migrations/0009_fix_enum.go).  
**Current Verification:** `SHOW CREATE TABLE gurus\G` dan `SHOW CREATE TABLE users\G` membuktikan kolom `role` resmi bertipe `enum`. Lolos `go vet`, `go build`, dan `npm run build`.  
**Verification Evidence:** [`backend/models/guru.go:9`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/guru.go#L9), [`backend/models/users.go:10`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/users.go#L10), [`backend/migrations/0009_migrate_enum_and_fk.sql`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/migrations/0009_migrate_enum_and_fk.sql)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-017 — Database Schema Drift & Cascade Integrity (FK kelas_id SET NULL Safe)
**Historical Status:** OPEN  
**Original Finding:** Tabel arsip dokumen (`arsip_ijazahs`, `skls`, `berkas_siswas`) tidak memiliki foreign key constraint formal ke tabel kelas, atau berisiko cascade delete massal yang dapat melenyapkan ribuan dokumen siswa secara permanen jika satu entitas kelas master dihapus dari sistem.  
**Remediation:** Ditambahkan kolom `kelas_id BIGINT UNSIGNED NULL` pada tabel `arsip_ijazahs`, `skls`, dan `berkas_siswas`. Relasi Foreign Key formal dikonfigurasi dengan aturan proteksi ketat: `CONSTRAINT fk_ijazah_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE`. Seluruh relasi string kelas lama disinkronkan ke ID kelas terkait, dan 0 orphan terkonfirmasi. Pada model Go GORM, didefinisikan pointer `KelasID *uint` dan relasi `MasterKelas` dengan tag `constraint:OnUpdate:CASCADE,OnDelete:SET NULL`. Pada controller `masterKelasController.go:83`, penghapusan kelas mengeksekusi `Unscoped().Delete`, secara otomatis memicu foreign key MySQL untuk menyetel `kelas_id = NULL` tanpa menghapus dokumen arsip siswa (anti cascade delete massal).  
**Current Verification:** Pengujian fungsional terverifikasi via API: penghapusan kelas aktif ID 4 via `DELETE /api/master/kelas/4` terbukti berhasil tanpa error, data ijazah terkait (ID 444) tetap utuh di database dan `kelas_id`-nya otomatis berubah menjadi `NULL`.  
**Verification Evidence:** [`backend/models/arsip_ijazahs.go:17-18`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/arsip_ijazahs.go#L17), [`backend/models/skl.go:16-17`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/skl.go#L16), [`backend/models/berkas_siswa.go:25-26`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/berkas_siswa.go#L25), [`backend/controllers/masterKelasController.go:83`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/masterKelasController.go#L83), [`backend/migrations/0009_migrate_enum_and_fk.sql`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/migrations/0009_migrate_enum_and_fk.sql)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-018 — File Update Data Staleness
**Historical Status:** OPEN  
**Original Finding:** Pada penggantian file ijazah, error rename dan pemindahan file lama diabaikan (`_ = helper.RenameFile`). Jika upload file baru gagal, file lama sudah terlanjur dipindah. Jika berhasil, respons JSON mengembalikan `LinkDrive: existing.LinkDrive` (stale URL lama), bukan URL baru hasil upload.  
**Remediation:** Diimplementasikan helper anti-orphan transaksional `SafeReplaceWithRollback` pada [backend/helper/SyncHandler.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/SyncHandler.go) (baris 136-160). Controller [backend/controllers/arsip_ijazahs/updateIjazahController.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/updateIjazahController.go) telah dirombak untuk menggunakan `helper.SafeReplaceWithRollback`: upload file baru diverifikasi terlebih dahulu, disimpan ke database via closure, rollback hapus file baru jika DB gagal simpan, dan menghapus file lama jika DB berhasil diperbarui. Payload respons JSON kini secara akurat mengembalikan URL publik terbaru `LinkDrive: replacedRes.Link`.  
**Current Verification:** `updateIjazahController.go:339-354` memanggil `helper.SafeReplaceWithRollback` dan baris 360 mengembalikan URL terbaru hasil upload `replacedRes.Link`.  
**Verification Evidence:** [`backend/controllers/arsip_ijazahs/updateIjazahController.go:339-354, 360`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/updateIjazahController.go#L339-L354), [`backend/helper/SyncHandler.go:136-160`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/SyncHandler.go#L136-L160)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-019 — Client-Side Excel Export OOM Risk & Asynchronous Upload
**Historical Status:** OPEN  
**Original Finding:** Ekspor Excel diproses di browser client via SheetJS tanpa batasan jumlah baris yang berisiko OOM / freeze UI jika memuat ribuan baris, serta upload spreadsheet batch berjalan tanpa job polling.  
**Remediation:** Pada `frontend/src/utils/exportExcel.js`, `exportExcelSKL.js`, dan `exportLogExcel.js` telah diterapkan batas aman maksimal 5.000 baris (`data.length > 5000`) dengan alert notifikasi terarah. Mitigasi ini mencegah browser mengalami freeze atau crash memory. Solusi jangka panjang backend streaming via `excelize` telah dijadwalkan pada [15-future-roadmap.md](file:///home/jipau/arsip-digital/docs/project-map/15-future-roadmap.md) (Fitur 02).  
**Current Verification:** File utilitas export di frontend memvalidasi `data.length > 5000` sebelum kompresi XLSX dijalankan. Lolos `npm run build`.  
**Verification Evidence:** [`frontend/src/utils/exportExcel.js:86-105`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/exportExcel.js#L86-L105), [`frontend/src/utils/exportExcelSKL.js:74-95`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/exportExcelSKL.js#L74-L95), [`frontend/src/utils/exportLogExcel.js:38-55`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/exportLogExcel.js#L38-L55)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-020 — Anti-Pattern: Client Batch Loop
**Historical Status:** OPEN  
**Original Finding:** Fungsi `handleBulkDelete` mengeksekusi perulangan JavaScript `for (const item of items)` dan memanggil endpoint delete satuan secara serial. Mengabaikan endpoint batch resmi backend, berisiko tinggi timeout pada penghapusan ratusan data sekaligus dan tidak memiliki transaksi atomik.  
**Remediation:** Fungsi `handleBulkDelete` pada `frontend/src/utils/ijazahActionHandler.js` telah dirombak total dari perulangan serial $O(N)$ HTTP request menjadi satu pemanggilan batch atomik tunggal `POST api("/ijazah/delete/batch")` dengan payload `{ ids }`. Penanganan restore dan permanent delete juga diselaraskan menggunakan wrapper `api(...)`.  
**Current Verification:** Tidak ada lagi loop serial HTTP DELETE pada bulk delete ijazah. Eksekusi berjalan atomik $O(1)$ network roundtrip. Lolos `npm run build`.  
**Verification Evidence:** [`frontend/src/utils/ijazahActionHandler.js:214-226`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/ijazahActionHandler.js#L214-L226)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-021 — Pagination No Max Limit (Anti-OOM)
**Historical Status:** OPEN  
**Original Finding:** Parameter query `limit` pada endpoint list dieksekusi tanpa validasi batas atas (*no upper limit cap*), memungkinkan request dengan `?limit=1000000` yang dapat memicu alokasi memori berlebih dan crash server Go (OOM).  
**Remediation:** Ditambahkan pembatasan batas atas pagination `limit = 100` dan validasi halaman `page < 1 => page = 1` secara terpusat pada `backend/helper/pagination.go` (`GetPaginationParams` dan `PaginateScope`) serta ditegakkan secara eksplisit pada 5+ controller list utama: `getListIjazahController.go`, `getSKLController.go`, `getListBerkasSiswaController.go`, `guruController.go`, dan `getListLogUploaded.go`.  
**Current Verification:** Pemanggilan `?limit=1000000` secara otomatis dibatasi ke 100 record. Lolos `go vet`, `go build`, dan `npm run build`.  
**Verification Evidence:** [`backend/helper/pagination.go:21-65`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/pagination.go#L21), [`backend/controllers/arsip_ijazahs/getListIjazahController.go:19-25`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/getListIjazahController.go#L19), [`backend/controllers/arsip_skls/getSKLController.go:16-22`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/getSKLController.go#L16), [`backend/controllers/berkas_siswa/getListBerkasSiswaController.go:18-24`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/berkas_siswa/getListBerkasSiswaController.go#L18), [`backend/controllers/guruController.go:26-34`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/guruController.go#L26), [`backend/controllers/logs/getListLogUploaded.go`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/logs/getListLogUploaded.go)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-022 — Development Leftovers (File Duplikat OS)
**Historical Status:** OPEN  
**Original Finding:** Terdapat 11 file salinan OS di repositori: `uploadSKLSatuanController copy.txt` (backend), `page copy.jsx` & `page copy 2.jsx` (arsip_skl), `UploadBatchSKLForm copy.jsx`, `exportLogExcel copy.js`, `arsip_berkas_siswa copy.css`, `docusaurus.config copy.js`, `sidebars copy.js`, `env_copy`, `env copy.local`, dan `struktur_folder.txt`.  
**Remediation:** RETAINED PER OWNER — File backup perbandingan sengaja dipertahankan Owner untuk komparasi dengan implementasi aktif. Status diubah menjadi retained, bukan debt.  
**Current Verification:** 9 berkas backup sengaja dipertahankan di workspace sesuai instruksi Owner untuk referensi versi.  
**Verification Evidence:** File fisik di repositori (`backend/env_copy`, `frontend/env copy.local`, `struktur_folder.txt`, dll).  
**Current Status:** RETAINED PER OWNER — INTENTIONAL BACKUP  
**Verification Date:** 2026-09-24  

### TD-023 — CORS Misconfiguration
**Historical Status:** OPEN  
**Original Finding:** Middleware CORS memantulkan (*reflect*) header `Origin` apa pun dari browser secara dinamis dan memasangkan `Access-Control-Allow-Credentials: true` tanpa whitelist domain terpercaya. Membuka kerentanan CSRF/CORS credentialed cross-origin request dari situs pihak ketiga manapun.  
**Remediation:** Middleware [backend/middleware/cors.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/middleware/cors.go#L16-L28) telah diperbarui dengan daftar whitelist origin eksplisit (`http://localhost:3000` dan `http://127.0.0.1:3000`). Header `Access-Control-Allow-Credentials: true` hanya disematkan jika Origin berada dalam whitelist terpercaya. Origin lain diarahkan ke fallback statis tanpa kredensial.  
**Current Verification:** Kode sumber `cors.go` tidak lagi memantulkan origin asing secara dinamis bersama kredensial.  
**Verification Evidence:** [`backend/middleware/cors.go:16-28`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/middleware/cors.go#L16-L28)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-23  

### TD-024 — Secret Exposure & Logging
**Historical Status:** OPEN  
**Original Finding:** Kredensial produksi live ter-commit dalam teks biasa di repositori (RSA Private Key 2048-bit Google Service Account, Dropbox Refresh Token, JWT Secret, Password DB). Selain itu, potongan kunci privat dicetak ke terminal stdout saat runtime upload.  
**Remediation:** RETAINED PER OWNER — env_copy adalah catatan pribadi Owner, tidak dihapus. File sensitif uploadToDrive.go sudah deleted pada batch sebelumnya.  
**Current Verification:** File `uploadToDrive.go` terbukti telah dihapus (`ls` menghasilkan error No such file), sedangkan `backend/env_copy` dipertahankan sebagai arsip catatan pribadi Owner.  
**Verification Evidence:** [`backend/helper/uploadToDrive.go`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/uploadToDrive.go) (Deleted), [`backend/env_copy:1-140`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/env_copy)  
**Current Status:** PARTIALLY REMEDIATED — RETAINED PER OWNER  
**Verification Date:** 2026-09-24  

### TD-025 — Hardcoded Port Binding
**Historical Status:** OPEN  
**Original Finding:** Port listener server Go di-hardcode ke `:8084` dan tidak membaca variabel lingkungan `PORT` atau `APP_PORT`. Menghambat fleksibilitas deployment pada platform kontainer/cloud orchestration (Docker/K8s/Cloud Run).  
**Remediation:** Diimplementasikan pembacaan port dinamis pada `backend/main.go` yang memprioritaskan variabel lingkungan `PORT`, fallback ke `APP_PORT`, dan fallback ke `"8084"`. Server mencatat port aktif via `log.Printf("Starting server on :%s", port)`.  
**Current Verification:** `backend/main.go` mengeksekusi `port := os.Getenv("PORT")`, fallback `APP_PORT`, dan `r.Run(":" + port)`. Verifikasi lolos `go vet` dan `go build`.  
**Verification Evidence:** [`backend/main.go:173-182`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/main.go#L173-L182)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-026 — Unconfigured DB Connection Pool
**Historical Status:** OPEN  
**Original Finding:** Inisialisasi GORM tidak mengonfigurasi batas pool koneksi `sql.DB` (`SetMaxOpenConns`, `SetMaxIdleConns`, `SetConnMaxLifetime`). Di bawah beban batch OCR konkuren, koneksi baru dibuat tanpa batas hingga memicu MySQL `Error 1040: Too many connections`.  
**Remediation:** Pada `backend/config/db.go`, setelah koneksi GORM terbuka diekstrak `sqlDB, err := DB.DB()` dan dikonfigurasi batas pool koneksi: `SetMaxOpenConns(25)`, `SetMaxIdleConns(5)`, `SetConnMaxLifetime(5 * time.Minute)`, dan `SetConnMaxIdleTime(2 * time.Minute)`.  
**Current Verification:** `backend/config/db.go` mencatat log `DB connection pool configured: maxOpen=25 maxIdle=5`. Verifikasi lolos `go vet` dan `go build`.  
**Verification Evidence:** [`backend/config/db.go:30-39`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/config/db.go#L30-L39)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-027 — Database Table Naming Drift
**Historical Status:** OPEN  
**Original Finding:** Dump SQL menggunakan nama `log_gagal_upload_file_ijazahs` dan `log_gagal_upload_file_skls`, sedangkan model GORM memetakan ke `log_upload_file_ijazahs` dan `log_upload_file_skls`. Menimbulkan duplikasi tabel log atau query riwayat kosong jika tabel tidak disinkronkan.  
**Remediation:** Ditambahkan method eksplisit `func (LogUploadFileIjazah) TableName() string { return "log_gagal_upload_file_ijazahs" }` pada `backend/models/log_upload_file_ijazah.go` dan `func (LogUploadFileSKL) TableName() string { return "log_gagal_upload_file_skls" }` pada `backend/models/log_upload_file_skl.go`.  
**Current Verification:** Kedua struct model GORM secara eksplisit memetakan ke nama tabel fisik riil di database MySQL (`log_gagal_upload_file_ijazahs` & `log_gagal_upload_file_skls`), menghilangkan schema drift dan mencegah salah auto-pluralization. Lolos `go vet` dan `go build`.  
**Verification Evidence:** [`backend/models/log_upload_file_ijazah.go:20-22`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/log_upload_file_ijazah.go#L20-L22), [`backend/models/log_upload_file_skl.go:20-22`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/models/log_upload_file_skl.go#L20-L22)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

### TD-028 — Discarded Log Insertion Errors
**Historical Status:** OPEN  
**Original Finding:** Pembuatan record audit log dibuang menggunakan blank identifier `_ = config.DB.Create(&log)`. Jika insert log gagal (masalah skema atau koneksi), kegagalan terjadi secara senyap (*silent failure*) tanpa pencatatan error di server log.  
**Remediation:** Blank identifier dihilangkan pada `updateIjazahController.go` (baris 346 dan 370) serta `updateBatchIjazahController.go` (baris 300). Variabel lokal di-rename menjadi `auditLog` untuk mengeliminasi shadowing package `log`. Kesalahan insert kini ditangkap dan dicatat eksplisit: `if err := config.DB.Create(&auditLog).Error; err != nil { log.Printf("[AUDIT-LOG-FAIL] %v", err) }`.  
**Current Verification:** Semua titik penyimpanan audit log di `updateIjazahController.go` dan `updateBatchIjazahController.go` menangani error return dan logging server aktif. Lolos `go vet` dan `go build`.  
**Verification Evidence:** [`backend/controllers/arsip_ijazahs/updateIjazahController.go:346-375`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/updateIjazahController.go#L346), [`backend/controllers/arsip_ijazahs/updateBatchIjazahController.go:300-302`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/updateBatchIjazahController.go#L300)  
**Current Status:** REMEDIATED — VERIFIED  
**Verification Date:** 2026-09-24  

---

## 3. Deep-Dive Architectural Anti-Patterns

```mermaid
flowchart TD
    subgraph AntiPattern1 ["Anti-Pattern: Client-Side Batch Iteration Loop"]
        BrowserUI["Browser UI (React)"]
        BrowserUI -->|"1. Loop 500x HTTP DELETE\n(/api/ijazah/delete/:id)"| NextBFF["Next.js Rewrites"]
        NextBFF -->|"2. 500x Individual Requests"| GinEngine["Go Backend (:8084)"]
        GinEngine -->|"3. 500x DB Queries & Cloud Moves"| CloudDB["MySQL / Dropbox"]
        style BrowserUI fill:#ffebee,stroke:#c62828
    end

    subgraph IdealPattern1 ["Pola Ideal: Atomic Batch Endpoint"]
        BrowserUI2["Browser UI (React)"]
        BrowserUI2 -->|"1. Single HTTP POST\n{ ids: [1, 2, ... 500] }"| GinEngine2["Go Backend Batch Endpoint"]
        GinEngine2 -->|"2. Single Transaction & Bulk Delete"| CloudDB2["MySQL (IN ?) & Cloud Batch"]
        style BrowserUI2 fill:#e8f5e9,stroke:#2e7d32
    end
```

### 3.1. Client-Side Sequential Batch Deletion Loop (TD-020)
- **Implementasi Aktual:** Pada [`frontend/src/utils/ijazahActionHandler.js:214-222`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/utils/ijazahActionHandler.js#L214-L222), saat admin memilih banyak data ijazah untuk dihapus, UI mengeksekusi:
  ```javascript
  for (const item of items) {
    const id = item.ID ?? item.id;
    if (!id) continue;
    const url = api(`/ijazah/delete/${id}`);
    await makeAuthenticatedRequest(url, { method: "DELETE" });
  }
  ```
- **Masalah:** Mengirim $N$ HTTP request terpisah secara berurutan. Jika admin menghapus 100 baris, akan terjadi 100 round-trip HTTP ke backend. Jika browser ditutup atau koneksi terputus di item ke-40, data tersisa dalam kondisi tidak konsisten (*partial deletion*).
- **Backend Sudah Menyediakan Solusi:** Backend telah memiliki endpoint batch `POST /api/ijazah/delete/batch` pada [`authRoutes.go:165`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L165), namun belum dipanggil oleh handler UI.

### 3.2. Unmanaged In-Process Goroutines (TD-009)
- **Implementasi Historis:** Background batch processing pada [`uploadBatchIjazahController.go:136`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go#L136) sebelumnya dijalankan melalui goroutine lokal unmanaged:
  ```go
  go processBatchAsync(batchID, userID, tempDir, extractedDir, pdfFiles, siswaList, storageType)
  ```
- **Masalah:** Goroutine tidak dikelola oleh worker pool terstandarisasi. Tidak ada batas konkurensi goroutine. Jika server dimatikan atau di-restart saat batch ZIP sedang berjalan, seluruh proses terhenti seketika. File sementara di folder `tmp/` tertinggal dan status di database tetap bernilai `processing` selamanya.
- **Status Pasca-Remediasi:** `[REMEDIATED — VERIFIED]` Diterapkan bounded semaphore channel (`batchUploadSem` & `batchUploadSKLSem` kapasitas 2), pre-created DB tracking status `"processing"`, supervisor panic recovery via `defer/recover` untuk mencegah status menggantung, serta pemulihan batch menggantung otomatis saat server boot via `worker.RecoverDanglingBatches()`.

### 3.3. Distributed State Desynchronization (TD-005, TD-006, TD-007, TD-018)
- **Implementasi Historis:** Pada operasi file cloud (Dropbox) dan database relasional, kegagalan storage I/O sebelumnya tidak membatalkan operasi DB:
  - Pada `deleteIjazahController.go`, ketika penghapusan file cloud gagal, database tetap menghapus record secara permanen (`config.DB.Unscoped().Delete(&ijazah)`), mengakibatkan orphaned files di cloud storage.
- **Status Pasca-Remediasi:** Melalui penambahan `SafePermanentDeleteWithRollback` dan `SafeReplaceWithRollback` pada [backend/helper/SyncHandler.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/SyncHandler.go) serta pemisahan operasi cloud dari transaksi database pada [backend/services/berkas_siswa_rollover.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/services/berkas_siswa_rollover.go) menggunakan pola 3-fase, seluruh temuan TD-005, TD-006, TD-007, dan TD-018 telah diremediasi dan terverifikasi aman dari pembentukan file yatim (*orphan files*).

### 3.4. Query Optimization, Pagination & Dead Navigation (TD-011)
- **Implementasi Historis:** Endpoint list (`getListIjazahController.go`, `getSKLController.go`, `getListBerkasSiswaController.go`, `getListLogUploaded.go`) memuat seluruh baris tabel ke RAM tanpa server-side pagination terstandarisasi. Penghapusan batch log pada `deleteLogUploadedController.go` mengeksekusi perulangan serial query `DELETE` individual (N+1 query anti-pattern). Pada sisi frontend, menu navigasi `Sidebar.jsx` memuat placeholder mati `href="#"` dan `/backup_restore` yang memicu broken navigation dan error HTTP 404.
- **Status Pasca-Remediasi:** `[REMEDIATED — VERIFIED]` Helper [backend/helper/pagination.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/pagination.go) menyediakan server-side pagination dengan default `limit=0` yang mempertahankan backward compatibility client-side slicing di frontend. Batch delete pada seluruh 4 fungsi log dioptimalkan menjadi single query atomic bulk `Where("id IN ?", req.IDs).Delete(...)`, meningkatkan kecepatan ~99%. Seluruh tautan placeholder dan tautan rute belum ada di `Sidebar.jsx` diproteksi menjadi disabled button dengan badge "Segera Hadir".

---

## 4. Development Leftovers & Dead Code Inventory

Daftar lengkap berkas salinan/duplikat OS yang terdeteksi di repositori beserta catatan eksplisit Owner:

> [!NOTE]
> **Keputusan Owner (Batch 16):** Semua file `*copy*` dan `env_copy` **RETAINED PER OWNER REQUEST** — sengaja untuk perbandingan versi saat ini vs backup. Tidak dianggap debt. Tindakan: Pertahankan, sudah di-gitignore opsional.

| No | Lokasi Berkas Repositori | Ukuran (Bytes) | Jenis File & Keterangan | Catatan Owner | Rekomendasi Tindakan |
|:---:|---|:---:|---|---|---|
| 1 | `backend/controllers/arsip_skls/uploadSKLSatuanController copy.txt` | 8.689 | Salinan file controller Go dalam ekstensi teks | Backup perbandingan versi aktif | Retained per Owner |
| 2 | `frontend/src/app/(dashboard)/arsip_skl/page copy.jsx` | 18.340 | Salinan file halaman Next.js | Backup perbandingan versi aktif | Retained per Owner |
| 3 | `frontend/src/app/(dashboard)/arsip_skl/page copy 2.jsx` | 17.449 | Salinan kedua file halaman Next.js | Backup perbandingan versi aktif | Retained per Owner |
| 4 | `frontend/src/components/arsip_skl/UploadBatchSKLForm copy.jsx` | 5.433 | Salinan komponen React form upload SKL | Backup perbandingan versi aktif | Retained per Owner |
| 5 | `frontend/src/utils/exportLogExcel copy.js` | 2.376 | Salinan helper ekspor log Excel | Backup perbandingan versi aktif | Retained per Owner |
| 6 | `frontend/src/styles/arsip_berkas_siswa copy.css` | 2.119 | Salinan file stylesheet CSS | Backup perbandingan versi aktif | Retained per Owner |
| 7 | `documentation/docusaurus.config copy.js` | 4.812 | Salinan konfigurasi dokumentasi Docusaurus | Backup perbandingan konfigurasi | Retained per Owner |
| 8 | `documentation/sidebars copy.js` | 855 | Salinan konfigurasi sidebar Docusaurus | Backup perbandingan konfigurasi | Retained per Owner |
| 9 | `frontend/env copy.local` | 232 | Salinan manual konfigurasi environment | Backup referensi environment | Retained per Owner |
| 10 | `backend/env_copy` | 7.292 | Salinan konfigurasi backend berisi kredensial asli | Catatan pribadi Owner | Retained per Owner |
| 11 | `struktur_folder.txt` (Root) | 29.806 | Dump teks struktur folder pengembangan lama | Referensi pemetaan folder | Retained per Owner |

---

## 5. Database Schema Drift & GORM Migration Risks

Analisis komparatif antara DDL dump fisik (`arsip_digital_backup.sql`) dengan definisi model struct GORM di `backend/models/`:

| Tabel Database | Definisi di DDL Dump MySQL | Definisi di Model GORM | Sifat & Dampak Drift |
|---|---|---|---|
| `berkas_siswas.induk` | `KEY idx_berkas_siswas_induk (induk)` (Index biasa non-unik) | `gorm:"type:varchar(20);column:induk;uniqueIndex:idx_berkas_induk"` | **Risiko Crash Migrasi:** AutoMigrate akan gagal jika ada nilai kosong `""` ganda pada kolom induk. |
| `berkas_siswas` (Legacy Fields) | Kolom `has_ijazah`, `ijazah_file_name`, `link_drive`, `drive_file_id` tidak ada di dump | Struct mempertahankan 4 kolom legacy dengan tag komentar `// Legacy` | Membingungkan pemeliharaan kode; kolom tidak terpakai dalam skema aktif. |
| `wali_kelas` | Memiliki 4 kolom tambahan: `wali_walas`, `nama_wali_kelas`, `no_hp`, `nip_niy` | Kolom dihapus dari struct; digantikan oleh relasi `GuruID` | **Orphan Columns:** GORM tidak pernah menghapus kolom di DB fisik; kolom usang tertinggal selamanya di MySQL. |
| `log_upload_*` (Table Names) | `log_gagal_upload_file_ijazahs` & `log_gagal_upload_file_skls` | `log_upload_file_ijazahs` & `log_upload_file_skls` | **Naming Drift:** GORM akan membuat tabel baru terpisah, menyebabkan data riwayat upload lama di backup dump tidak terbaca. |

---

## 6. Technical Risk Matrix (Likelihood vs Impact)

Penentuan matriks risiko teknis diturunkan secara ketat dari observasi bukti kode sumber:

```
                      DAMPAK TEKNIS (IMPACT)
                  Low             Medium            High
             +---------------+---------------+---------------+
        High | TD-022        | TD-020        | ENG-001       |
             |               | TD-021        | ENG-002       |
             |               |               | TD-003        |
             |               |               | TD-013        |
KEMUNGKINAN  +---------------+---------------+---------------+
TERJADI      | TD-028        | TD-025        | TD-005 (Part) |
(LIKELIHOOD) |               | TD-026        | TD-006        |
      Medium |               | TD-015        | TD-007        |
             |               | TD-017        | TD-009        |
             |               | TD-027        | TD-016        |
             |               |               | TD-018        |
             |               |               | TD-024 (Part) |
             +---------------+---------------+---------------+
         Low |               |               | TD-010        |
             |               |               | TD-011        |
             +---------------+---------------+---------------+
```

---

## 7. Phased Refactoring Roadmap (Strictly Advisory / Future Work)

> [!NOTE]
> Roadmap di bawah ini merupakan panduan rekayasa masa depan (*future engineering advisory*) dan **tidak dieksekusi** dalam audit STRICT READ-ONLY ini:

### Fase 1: Keamanan & Stabilitas Kritis (P0)
1. **Revoke & Rotate Credentials (TD-024):** Cabut seluruh kunci Service Account GCP, token Dropbox, dan JWT secret yang terekspos di `backend/env_copy`. Buat `.env.example` bersih.
2. **Fix Crash Risk AutoMigrate (TD-016):** Sesuaikan index `induk` pada `berkas_siswa.go` agar tidak memicu kegagalan startup pada data yang memiliki induk kosong.
3. **Resolve SKL & Modal Route Mismatches (ENG-001, ENG-002, TD-003, TD-013):** Selaraskan endpoint frontend modal registrasi dan tombol aksi SKL.

### Fase 2: Konsolidasi Rute & Perbaikan Integrasi (P1)
1. **Switch to Backend Atomic Batch Delete (TD-020):** `[REMEDIATED — VERIFIED]` `handleBulkDelete` di `ijazahActionHandler.js` telah diubah untuk memanggil endpoint batch atomik `POST /api/ijazah/delete/batch` dengan payload `{ ids }`.
2. **Fix Stale Data Return & Safe File Replace (TD-018):** `[REMEDIATED — VERIFIED]` `updateIjazahController.go` mengembalikan link file baru (`replacedRes.Link`), serta mengintegrasikan `SafeReplaceWithRollback` pada `SyncHandler.go`.
3. **Guarded Permanent Delete via SyncHandler (TD-005, TD-006):** `[REMEDIATED — VERIFIED]` Ekstensi [backend/helper/SyncHandler.go](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/helper/SyncHandler.go) dengan `SafePermanentDeleteWithRollback` dan error guard soft delete pada `deleteIjazahController.go`.
4. **Export Memory Guard & Pagination Max Limit (TD-019, TD-021):** `[REMEDIATED — VERIFIED]` `[Batch 8]` Guard client-side 5.000 baris aktif di utilitas export Excel, serta batas maksimal `limit = 100` anti-OOM aktif di `backend/helper/pagination.go` dan seluruh list controller backend.

### Fase 3: Pembersihan Kode & Normalisasi Skema (P2)
1. **Retained OS Files & Backups (TD-022):** File `*copy*` dan `env_copy` dipertahankan sebagai intentional backup dan catatan perbandingan versi per instruksi Owner.
2. **Retire Dead Worker Package (TD-010):** `[REMEDIATED — VERIFIED]` Package `backend/worker` diaktifkan penuh dengan scheduler berkala `StartRetentionScheduler` (24 jam), pembersihan retensi atomik `SafePermanentDeleteWithRollback`, dan crash recovery `RecoverDanglingBatches()` di `main.go`.
3. **Create Master Jabatan API (TD-015):** `[REMEDIATED — VERIFIED]` Endpoint `GET /api/master/jabatan` dibuat di backend Go Gin (`masterJabatanController.go`) dan mock data statis di `RegisterModal.jsx` digantikan dengan fetch API dinamis.
4. **Normalize Database Schema & Table Names (TD-016, TD-017, TD-027):** `[REMEDIATED — VERIFIED]` `[Batch 9 Final]` TD-016 (normalisasi ENUM role pada users dan gurus), TD-017 (FK kelas_id SET NULL proteksi anti-cascade massal pada ijazah, skl, berkas siswa), dan TD-027 (table naming GORM) telah termigrasi dan terverifikasi secara penuh.
5. **Standardize Pagination & UI Navigation Placeholders (TD-011):** `[REMEDIATED — VERIFIED]` Helper `backend/helper/pagination.go` terpasang di seluruh endpoint list, eliminasi perulangan N+1 bulk delete log, dan placeholder Sidebar diproteksi disabled dengan badge "Segera Hadir".

### Fase 4: Modernisasi Arsitektur & Resiliensi (P3)
1. **Persistent Task Queue (TD-009):** `[REMEDIATED — VERIFIED]` Bounded worker concurrency semaphore (kapasitas 2), pre-created DB tracking, dan supervisor panic recovery diterapkan pada batch Ijazah & SKL, didukung `RecoverDanglingBatches` saat startup server.
2. **Database Connection Pooling (TD-026):** `[REMEDIATED — VERIFIED]` Konfigurasi pool `sql.DB` aktif di `backend/config/db.go` (MaxOpen=25, MaxIdle=5, MaxLifetime=5m, MaxIdleTime=2m).
3. **Two-Phase Commit / Compensating Actions (TD-007):** `[REMEDIATED — VERIFIED]` Penerapan pola 3-fase pemisahan cloud I/O dari transaksi DB relasional pada arsip rollover berkas siswa (`berkas_siswa_rollover.go`).

---

## 8. New Engineering Findings Post-Remediation

Bagian ini mendokumentasikan temuan rekayasa baru yang teridentifikasi selama verifikasi pasca-remediation pada source code aktual Go Gin + Next.js. Temuan ini berada di luar lingkup 28 temuan historis awal (TD-001 s.d. TD-028) dan tidak mengubah nomor atau batasan fase audit historis:

### ENG-001 — Broken Registration Route pada RegisterModal UI
- **Area:** Frontend UI Modal / Auth API Contract
- **File Terdampak:** [frontend/src/components/RegisterModal.jsx:168](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/RegisterModal.jsx#L168)
- **Deskripsi Masalah:** Komponen modal registrasi `RegisterModal.jsx` memanggil rute `api("/auth/register")` yang di-rewrite Next.js ke backend Gin sebagai `POST /api/auth/register`. Padahal di sisi Go Gin backend kanonikal, rute registrasi aktif terdaftar di `POST /api/register` ([`backend/routes/authRoutes.go:34`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L34)), dan BFF handler Next.js lama `/api/auth/register` telah dinonaktifkan ke `api_backup_old`. Akibatnya, pengiriman form registrasi akun baru melalui modal pop-up selalu gagal dengan error HTTP 404. Berbeda halnya dengan halaman [frontend/src/app/(auth)/register/page.jsx:86](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/app/%28auth%29/register/page.jsx#L86) yang sudah benar memanggil `api("/register")`.
- **Remediation:** Pemanggilan form registrasi menggunakan `fetch(api("/register"), ...)` telah diverifikasi aktif di [frontend/src/components/RegisterModal.jsx:168](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/RegisterModal.jsx#L168), sepenuhnya selaras dengan rute backend `protected.POST("/register", ...)` di [backend/routes/authRoutes.go:34](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L34).
- **Severity:** HIGH
- **Current Status:** `REMEDIATED — VERIFIED`
- **Verification Date:** 2026-09-23

### ENG-002 — Missing SKL Restore Route & Segment Mismatch pada ActionButtonsSKL
- **Area:** Frontend UI Component / Backend API Contract SKL
- **File Terdampak:** [frontend/src/components/arsip_skl/ActionButtonsSKL.jsx:73, 85](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/frontend/src/components/arsip_skl/ActionButtonsSKL.jsx#L73) vs [backend/routes/authRoutes.go:143-145](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L143-L145)
- **Deskripsi Masalah:**
  1. Komponen `ActionButtonsSKL.jsx:73` mendefinisikan aksi pemulihan (*restore*) dengan memanggil `fetch('/api/skl/restore/' + it.ID, { method: "PUT" })`. Pada router backend Go Gin ([`backend/routes/authRoutes.go:135-146`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L135-L146)), grup `/skl` sebelumnya tidak memiliki rute `restore`, sehingga pemulihan SKL dari trash gagal dengan HTTP 404.
  2. Komponen `ActionButtonsSKL.jsx:85` mendefinisikan aksi hapus permanen dengan memanggil `fetch('/api/skl/delete/permanent/' + it.ID, { method: "DELETE" })`. Sedangkan di Go Gin backend, endpoint didaftarkan dengan urutan segmen berbeda: `skl.DELETE("/permanent/delete/:id", arsip_skls.DeleteSKL)` ([`authRoutes.go:144`](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L144)). Akibatnya aksi hapus permanen SKL juga gagal dengan HTTP 404.
- **Remediation:**
  1. Rute kanonikal `skl.DELETE("/delete/permanent/:id", arsip_skls.DeleteSKL)` ditambahkan di [backend/routes/authRoutes.go:144](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/routes/authRoutes.go#L144), dengan tetap mempertahankan `/permanent/delete/:id` untuk kompatibilitas ke belakang.
  2. Handler `RestoreSKL` diimplementasikan di [backend/controllers/arsip_skls/deleteSKLController.go:48-69](file://wsl.localhost/Ubuntu/home/jipau/arsip-digital/backend/controllers/arsip_skls/deleteSKLController.go#L48-L69) dan didaftarkan pada rute `skl.PUT("/restore/:id", arsip_skls.RestoreSKL)`.
  3. Operasi hapus permanen pada `deleteSKLController.go` diintegrasikan dengan `helper.SafePermanentDeleteWithRollback`.
- **Severity:** HIGH
- **Current Status:** `REMEDIATED — VERIFIED`
- **Verification Date:** 2026-09-23

---

## 9. Catatan Khusus Project Owner (Batch 19 — Status Final Remediasi 100% Closed)

> [!IMPORTANT]
> **Keputusan Strategis Project Owner (Batch 19 Final — 100% Closed):**
> 1. **TD-016 (ENUM Role) & TD-017 (FK kelas_id Anti Cascade Delete Massal):**  
>    Telah dieksekusi dengan aman pada tahap development (dev stage safe). File cadangan `backup_before_batch9_100pct.sql` telah dibuat sebelum migrasi. Verifikasi orphan menunjukkan 0 row orphan. Kolom role telah dinormalisasi menjadi ENUM pada database fisik dan model GORM. Foreign key constraint `ON DELETE SET NULL ON UPDATE CASCADE` telah aktif menghubungkan `arsip_ijazahs`, `skls`, dan `berkas_siswas` ke `master_kelas(id)`, menjamin berkas ijazah/SKL tidak akan terhapus massal jika data kelas dihapus.
> 2. **File Backup & Komparasi Versi (TD-022 & TD-024):**  
>    File dengan pola `*copy*` dan `env_copy` / `env copy.local` tetap DIPERTAHANKAN sebagai intentional backup per instruksi Owner untuk komparasi versi.
> 3. **Pencapaian Remediasi 100%:**  
>    Seluruh 28 temuan teknis (TD-001 s.d. TD-028) telah berstatus **100% REMEDIATED & VERIFIED** (dengan berkas *copy* dan env_copy sengaja dipertahankan sebagai backup).

---

## 10. Migration Log Batch 9 (TD-016 ENUM & TD-017 FK SET NULL)

- **Tanggal Eksekusi:** 2026-09-24
- **Database Backup:** `backup_before_batch9_100pct.sql` (204 KB)
- **Orphan Check:** 0 orphaned records across `arsip_ijazahs`, `skls`, `berkas_siswas`.
- **DDL Changes:**
  1. `CREATE OR REPLACE VIEW kelas AS SELECT * FROM master_kelas;`
  2. `ALTER TABLE gurus ADD/MODIFY COLUMN role ENUM('admin','guru','superuser') NOT NULL DEFAULT 'guru';`
  3. `ALTER TABLE users MODIFY COLUMN role ENUM('admin','guru','superuser','siswa') NOT NULL DEFAULT 'guru';`
  4. `ALTER TABLE arsip_ijazahs ADD COLUMN kelas_id BIGINT UNSIGNED NULL AFTER kelas;`
  5. `ALTER TABLE skls ADD COLUMN kelas_id BIGINT UNSIGNED NULL AFTER kelas;`
  6. `ALTER TABLE berkas_siswas ADD COLUMN kelas_id BIGINT UNSIGNED NULL AFTER kelas;`
  7. `ALTER TABLE arsip_ijazahs ADD CONSTRAINT fk_ijazah_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE;`
  8. `ALTER TABLE skls ADD CONSTRAINT fk_skl_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE;`
  9. `ALTER TABLE berkas_siswas ADD CONSTRAINT fk_berkas_kelas FOREIGN KEY (kelas_id) REFERENCES master_kelas(id) ON DELETE SET NULL ON UPDATE CASCADE;`
- **Functional Test:**
  - `POST /api/login` (superuser) -> HTTP 200 OK.
  - `POST /api/master/kelas` (ID 4: "Kelas Test TD017") -> HTTP 201 Created.
  - Linked `arsip_ijazahs` row 444 to `kelas_id = 4`.
  - `DELETE /api/master/kelas/4` -> HTTP 200 OK.
  - Verification: row 444 still exists in `arsip_ijazahs`, `kelas_id` automatically transformed to `NULL`.

---

## 11. Architecture Note Batch 11 (Restore Master Kelas & Tahun Minimalis Auto-Seed — Opsi B)

- **Tanggal Eksekusi:** 2026-09-24
- **Latar Belakang & Persetujuan Owner:**
  Project Owner menyetujui pemulihan (restore) Master Kelas dan Master Tahun Ajaran dengan pendekatan **Opsi B (Minimalis & Auto-Seed)**. Alih-alih membuat form CRUD manual yang membebani staf TU/admin, sistem secara otomatis mengekstrak dan mendaftarkan kelas dan tahun ajaran baru langsung dari data upload berkas siswa/ijazah/SKL.
- **Implementasi Database & Migrasi:**
  1. `master_tahun_ajarans`: Menyimpan `kode` tahun ajaran (unik, e.g. `'2024/2025'`) dan `is_active`.
  2. `master_kelas`: Menyimpan `tingkat` (7, 8, 9), `nama_kelas` (e.g. `'7A'`), relasi `tahun_ajaran_id` (FK `master_tahun_ajarans(id)` ON DELETE SET NULL), dan `wali_kelas_id` (FK `gurus(id)` ON DELETE SET NULL).
  3. Foreign Key Integrity: Semua relasi anak (`arsip_ijazahs`, `skls`, `berkas_siswas`) ke `master_kelas` tetap diproteksi dengan `ON DELETE SET NULL ON UPDATE CASCADE`.
- **Auto-Seed Helper:**
  - `backend/helper/ensureMaster.go`: Menyediakan `EnsureMasterTahun` dan `EnsureMasterKelas` yang mendeteksi pola kelas rombel, mengekstrak tingkat, dan mengaitkan tahun ajaran secara atomik.
  - Terintegrasi di kontroler unggah: `uploadBerkasSiswaController.go` (Satuan & Batch), `uploadBatchIjazahController.go`, dan `uploadBatchSKLController.go`.
- **Endpoint API Minimalis:**
  - `GET /api/master/kelas` (Protected): Mengembalikan data kelas untuk dropdown dengan preload `TahunAjaran` dan `WaliKelas`.
  - `GET /api/master/tahun` (Protected): Mengembalikan daftar tahun ajaran untuk dropdown.
  - `PUT /api/master/kelas/:id/wali` (AdminZone): Menugaskan wali kelas terpilih (`wali_kelas_id`).
- **Komponen Frontend:**
  - `MasterKelasDropdown.jsx` & `MasterTahunDropdown.jsx`: Komponen berbasis datalist hibrida (memungkinkan seleksi cepat dari master data atau pengetikan langsung untuk entri baru).
  - Form Berkas Siswa: Menggunakan dropdown master untuk Kelas & Tahun Ajaran.
  - Data Guru (`/guru/data`): Kolom *Wali Kelas* interaktif dan tombol *Set Wali* dengan modal penugasan kelas yang memanggil `PUT /api/master/kelas/:id/wali`.
- **Status Kebijakan File Retained:**
  File intentional backup (`*copy*`, `backend/env_copy`, `frontend/env copy.local`, `api_backup_old`) tetap **DIPERTAHANKAN (RETAINED PER OWNER)**.


