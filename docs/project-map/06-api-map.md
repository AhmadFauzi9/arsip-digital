# Pemetaan API & Pemeriksaan Silang Proksi (API Map & Proxy Cross-Check)

## Status

COMPLETED — Pemeriksaan silang penuh Batch 11 antara seluruh 73 berkas rute proxy BFF API Next.js di bawah `frontend/src/app/api/**` dan registrasi rute backend Gin di `backend/routes/authRoutes.go` telah selesai.

---

## 1. Topologi BFF & Pola Proksi (BFF Topology & Proxy Pattern)

Seluruh permintaan browser diarahkan melalui route handler Next.js (`src/app/api/**/route.js`).
Handler ini membaca cookie HTTP-only `token`, memvalidasi CSRF untuk method mutasi (`enforceCsrf`), menerapkan role gate frontend (`requireRole`), dan memproksikan payload ke backend Go melalui `fetch(backendApi(path))` dengan header `Authorization: Bearer <token>`.

```
Browser  ───(JSON/FormData + Cookie)───►  Next.js API Handler  ───(Bearer JWT)───►  Go Gin Backend (:8084)
```

---

## 2. Inventarisasi Lengkap Proksi API BFF Next.js (Comprehensive Next.js BFF API Proxy Inventory)

### A. Autentikasi & Sesi (Authentication & Session)
| Rute API Next.js | Method HTTP | Path Target Backend | Kontroler / Handler Gin | Status Kecocokan | Catatan |
|---|---|---|---|---|---|
| `/api/auth/login` | `POST` | `/api/login` | `controllers.Login` | **MATCH** | Menerbitkan cookie HTTP-only `token` saat login berhasil. |
| `/api/auth/logout` | `POST` | `/api/logout` | `controllers.Logout` | **MATCH** | Menghapus cookie `token` dan memasukkan token ke blacklist jika Redis aktif. |
| `/api/auth/register` | `POST` | `/api/register` | `controllers.Register` | **MATCH (API-001)** | Diperbaiki Batch 12: Backend didaftarkan sebagai `r.POST("/api/register", ...)` tanpa nesting `/api/api`. |
| `/api/register` | `POST` | `/api/register` | `controllers.Register` | **MATCH (API-001)** | Diperbaiki Batch 12: Proksi tunggal/ganda kini sinkron ke `POST /api/register`. |
| `/api/session/ping` | `GET` | *None (Lokal)* | *Handler internal Next.js* | **LOCAL ONLY** | Memperbarui cookie `last_seen` untuk sesi aktif. |

### B. Dashboard
| Rute API Next.js | Method HTTP | Path Target Backend | Kontroler / Handler Gin | Status Kecocokan | Catatan |
|---|---|---|---|---|---|
| `/api/dashboard` | `GET` | `/api/dashboard` | `controllers.GetUserProfile` | **MATCH** | Mengembalikan struct profil `{id, username, role, ...}`. |
| `/api/dashboard/stats` | `GET` | `/api/dashboard/stats` | `controllers.DashboardStats` | **MATCH** | Statistik global agregat dashboard & charts (Batch 14). |
| `/api/dashboard` | `POST, PUT, DELETE` | `/api/dashboard` | *None* | **MISMATCH (API-007)** | Proksi mengekspor method non-GET yang tidak didukung oleh Gin. |

### C. Modul Ijazah (Ijazah Module)
| Rute API Next.js | Method HTTP | Path Target Backend | Kontroler / Handler Gin | Status Kecocokan | Catatan |
|---|---|---|---|---|---|
| `/api/ijazah/list` | `GET` | `/api/ijazah/list` | `arsip_ijazahs.GetListIjazah` | **MATCH** | Query daftar utama. |
| `/api/ijazah/view/[id]/[filename]` | `GET` | `/api/ijazah/view/:id/:filename` | `controllers.ViewIjazah` | **MATCH** | Melakukan streaming buffer PDF secara inline. |
| `/api/ijazah/download/[id]` | `GET` | `/api/ijazah/download/:id` | `arsip_ijazahs.DownloadIjazah` | **MATCH** | Unduh lampiran PDF tunggal. |
| `/api/ijazah/download/batch-zip` | `POST` | `/api/ijazah/download/batch-zip` | `arsip_ijazahs.DownloadIjazahBatchZip` | **MATCH** | Mengunduh ZIP yang memuat ID terpilih. |
| `/api/ijazah/download/zip` | `POST` | `/api/ijazah/download/zip` | *None* | **ORPHANED (API-004)** | Tidak terdaftar di backend; digantikan oleh `batch-zip`. |
| `/api/ijazah/download/excel` | `POST` | `/api/ijazah/download/excel` | *None* | **ORPHANED (API-004)** | Tidak terdaftar di backend; klien menggunakan `xlsx` di browser. |
| `/api/ijazah/upload` | `POST` | `/api/ijazah/upload` | `arsip_ijazahs.UploadIjazah` | **MATCH** | Unggah tunggal disertai pemicu ekstraksi OCR. |
| `/api/ijazah/upload_batch` | `POST` | `/api/ijazah/upload_batch` | `arsip_ijazahs.UploadBatchIjazah` | **MATCH** | Pemrosesan batch di latar belakang; mengembalikan `batch_id`. |
| `/api/ijazah/batch_status/[batch_id]`| `GET` | `/api/ijazah/batch_status/:batch_id` | `controllers.CheckBatchStatus` | **MATCH** | Dipantau secara berkala (polling) oleh `UploadContext`. |
| `/api/ijazah/update/[id]` | `PUT` | `/api/ijazah/update/:id` | `arsip_ijazahs.UpdateIjazah` | **MATCH** | Pembaruan rekaman tunggal (mendukung multipart/form-data). |
| `/api/ijazah/update/batch` | `PUT` | `/api/ijazah/update/batch` | `arsip_ijazahs.UpdateBatchIjazah` | **MATCH** | Pembaruan metadata secara massal (bulk). |
| `/api/ijazah/trash` | `GET` | `/api/ijazah/trash` | `arsip_ijazahs.ListTrashIjazah` | **MATCH** | Daftar rekaman yang dihapus sementara (soft-deleted). |
| `/api/ijazah/delete/[id]` | `DELETE` | `/api/ijazah/delete/:id` | `arsip_ijazahs.SoftDeleteIjazah` | **MATCH** | Memindahkan rekaman ke tabel sampah (trash). |
| `/api/ijazah/delete-batch` | `POST` | `/api/ijazah/delete-batch` | *None* | **MISMATCH (API-003)** | Path backend adalah `/api/ijazah/delete/batch`. Tidak digunakan oleh UI. |
| `/api/ijazah/restore/[id]` | `PUT` | `/api/ijazah/restore/:id` | `arsip_ijazahs.RestoreIjazah` | **MATCH** | Memulihkan rekaman dari tabel sampah (trash). |
| `/api/ijazah/restore/batch` | `PUT` | `/api/ijazah/restore/batch` | `arsip_ijazahs.RestoreIjazahBatch` | **MATCH** | Pemulihan massal dari tabel sampah. |
| `/api/ijazah/delete/permanent/[id]` | `DELETE` | `/api/ijazah/delete/permanent/:id` | `arsip_ijazahs.PermanentDeleteIjazah` | **MATCH** | Hapus permanen rekaman & berkas cloud. |
| `/api/ijazah/permanent-delete/[id]` | `DELETE` | `/api/ijazah/permanent_delete/:id` | *None* | **BROKEN DUPLICATE (API-002)** | URL target menggunakan garis bawah (`/permanent_delete/`); tidak digunakan oleh UI. |
| `/api/ijazah/delete/permanent/batch`| `DELETE` | `/api/ijazah/delete/permanent/batch` | `arsip_ijazahs.PermanentDeleteIjazahBatch` | **MATCH** | Hapus permanen massal. |

### D. Modul SKL (SKL Module)
| Rute API Next.js | Method HTTP | Path Target Backend | Kontroler / Handler Gin | Status Kecocokan | Catatan |
|---|---|---|---|---|---|
| `/api/skl/list` | `GET` | `/api/skl/list` | `arsip_skls.GetListSKL` | **MATCH** | Query daftar SKL utama. |
| `/api/skl/view/[id]/[filename]` | `GET` | `/api/skl/view/:id/:filename` | `controllers.ViewSKL` | **MATCH** | Melakukan streaming berkas SKL secara inline. |
| `/api/skl/download/[id]` | `GET` | `/api/skl/download/:id` | `arsip_skls.DownloadSKL` | **MATCH** | Unduh lampiran SKL tunggal. |
| `/api/skl/download/batch-zip` | `POST` | `/api/skl/download/batch-zip` | `arsip_skls.DownloadSKLBatchZip` | **MATCH** | Unduh ZIP massal. |
| `/api/skl/upload` | `POST` | `/api/skl/upload` | `arsip_skls.UploadSKL` | **MATCH** | Unggah tunggal disertai ekstraksi OCR. |
| `/api/skl/upload_batch` | `POST` | `/api/skl/upload_batch` | `arsip_skls.UploadBatchSKL` | **MATCH** | Unggah batch melalui goroutine worker. |
| `/api/skl/batch_status/[batch_id]` | `GET` | `/api/skl/batch_status/:batch_id` | `controllers.CheckBatchStatus` | **MATCH** | Dipantau secara berkala (polling) oleh `UploadContext`. |
| `/api/skl/update/[id]` | `PUT` | `/api/skl/update/:id` | `arsip_skls.UpdateSKL` | **MATCH** | Pembaruan rekaman tunggal. |
| `/api/skl/update_batch` | `PUT` | `/api/skl/update_batch` | `arsip_skls.UpdateBatchSKL` | **MATCH** | Pembaruan metadata secara massal. |
| `/api/skl/delete/[id]` | `DELETE` | `/api/skl/delete/:id` | `arsip_skls.SoftDeleteSKL` | **MATCH** | Hapus sementara (soft delete) SKL. |
| `/api/skl/delete/batch` | `POST` | `/api/skl/delete/batch` | `arsip_skls.DeleteSKLBatch` | **MATCH** | Hapus batch SKL. |
| `/api/skl/delete/permanent/[id]` | `DELETE` | `/api/skl/delete/permanent/:id` | `arsip_skls.PermanentDeleteSKL` | **MATCH (API-005)** | Diperbaiki Batch 12: Urutan path disamakan ke `/delete/permanent/:id`. |
| `/api/skl/trash` | `GET` | `/api/skl/trash` | `arsip_skls.ListTrashSKL` | **MATCH (API-010)** | Diperbaiki Batch 12: Daftar SKL di tempat sampah aktif. |
| `/api/skl/restore/[id]` | `PUT` | `/api/skl/restore/:id` | `arsip_skls.RestoreSKL` | **MATCH (API-010)** | Diperbaiki Batch 12: Pemulihan SKL dari trash aktif. |

### E. Modul Berkas Siswa & Arsip Berkas Siswa (Berkas Siswa & Arsip Berkas Siswa Module)
| Rute API Next.js | Method HTTP | Path Target Backend | Kontroler / Handler Gin | Status Kecocokan | Catatan |
|---|---|---|---|---|---|
| `/api/berkas_siswa/list` | `GET` | `/api/berkas_siswa/list` | `berkas_siswa.GetListBerkasSiswa` | **MATCH** | Query daftar checklist aktif. |
| `/api/berkas_siswa/[action]/[id]/[type]` | `GET` | `/api/berkas_siswa/view|download/:id/:type` | `berkas_siswa.ViewBerkasSiswa` | **MATCH** | Rute dinamis untuk melihat & mengunduh `ijazah` / `kk`. |
| `/api/berkas_siswa/upload_satuan` | `POST` | `/api/berkas_siswa/upload_satuan` | `berkas_siswa.UploadSatuanBerkasSiswa` | **MATCH** | Membuat rekaman dokumen siswa baru. |
| `/api/berkas_siswa/upload_satuan/[id]` | `POST` | `/api/berkas_siswa/upload_satuan/:id` | `berkas_siswa.UploadSatuanBerkasSiswa` | **MATCH** | Memperbarui rekaman dokumen siswa yang sudah ada. |
| `/api/berkas_siswa/upload_batch` | `POST` | `/api/berkas_siswa/upload_batch` | `berkas_siswa.UploadBatchBerkasSiswa` | **MATCH** | Unggah batch dokumen siswa. |
| `/api/berkas_siswa/download/zip-by-class` | `POST` | `/api/berkas_siswa/download/zip-by-class` | `berkas_siswa.DownloadBerkasSiswaByClass` | **MATCH** | Unduh ZIP untuk satu kelas penuh. |
| `/api/berkas_siswa/delete-by-tingkat` | `DELETE` | `/api/berkas_siswa/delete-by-class` | `berkas_siswa.SoftDeleteBerkasSiswaByClass` | **MATCH (ALIAS)** | Frontend memanggil `delete-by-tingkat`, diproksikan ke `/delete-by-class`. |
| `/api/berkas_siswa/arsipkan-kelas-9` | `POST` | `/api/berkas_siswa/arsipkan-kelas-9` | `berkas_siswa.ArsipkanBerkasSiswaKelas9` | **MATCH** | Mengarsipkan siswa Kelas 9 yang lulus ke `arsip_berkas_siswas`. |
| `/api/berkas_siswa/rollover-tahun-ajaran` | `POST` | `/api/berkas_siswa/rollover-tahun-ajaran` | `berkas_siswa.RolloverTahunAjaranBerkasSiswa` | **MATCH** | Kenaikan kelas (8 → 9, 7 → 8). |
| `/api/berkas_siswa/trash` | `GET` | `/api/berkas_siswa/trash` | `berkas_siswa.ListTrashBerkasSiswa` | **MATCH** | Daftar rekaman siswa yang dihapus sementara. |
| `/api/berkas_siswa/delete/[id]` | `DELETE` | `/api/berkas_siswa/delete/:id` | `berkas_siswa.SoftDeleteBerkasSiswa` | **MATCH** | Memindahkan siswa ke tabel sampah. |
| `/api/berkas_siswa/restore/[id]` | `PUT` | `/api/berkas_siswa/restore/:id` | `berkas_siswa.RestoreBerkasSiswa` | **MATCH** | Memulihkan data siswa dari tabel sampah. |
| `/api/berkas_siswa/restore/batch` | `PUT` | `/api/berkas_siswa/restore/batch` | `berkas_siswa.RestoreBerkasSiswaBatch` | **MATCH** | Pemulihan massal rekaman siswa. |
| `/api/berkas_siswa/permanent-delete/[id]` | `DELETE` | `/api/berkas_siswa/permanent-delete/:id` | `berkas_siswa.PermanentDeleteBerkasSiswa` | **MATCH** | Hapus permanen dari tabel sampah. |
| `/api/berkas_siswa/delete/permanent/batch` | `DELETE` | `/api/berkas_siswa/delete/permanent/batch` | `berkas_siswa.PermanentDeleteBerkasSiswaBatch` | **MATCH** | Hapus permanen massal dari tabel sampah. |
| `/api/berkas_siswa/delete/[id]/[type]` | `DELETE` | `/api/berkas_siswa/delete/:id/:type` | *Dikomentari di Go* | **ORPHANED (API-006)** | Penghapusan berkas tunggal dinonaktifkan di UI & backend. |
| `/api/berkas_siswa/permanent-delete/[id]/[type]` | `DELETE` | `/api/berkas_siswa/permanent-delete/:id/:type` | *Dikomentari di Go* | **ORPHANED (API-006)** | Penghapusan permanen berkas tunggal dinonaktifkan di UI & backend. |
| `/api/berkas_siswa/status/[id]` | `GET` | `/api/berkas_siswa/status/:id` | *None* | **ORPHANED (API-012)** | Tidak terdaftar di backend; tidak dipanggil di frontend. |
| `/api/arsip_berkas_siswa/list` | `GET` | `/api/arsip_berkas_siswa/list` | `berkas_siswa.GetListBerkasSiswaArsip` | **MATCH** | Daftar rekaman siswa yang diarsipkan (dapat difilter berdasarkan `tahun_ajaran`). |
| `/api/arsip_berkas_siswa/[action]/[id]/[type]` | `GET` | `/api/arsip_berkas_siswa/view|download/:id/:type` | `berkas_siswa.ViewBerkasSiswaArsip` | **MATCH** | Streaming atau unduh dokumen yang diarsipkan. |
| `/api/arsip_berkas_siswa/download/zip-by-class` | `POST` | `/api/arsip_berkas_siswa/download/zip-by-class` | `berkas_siswa.DownloadArsipBerkasSiswaByClass` | **MATCH** | Unduh ZIP untuk arsip satu kelas. |

### F. Modul Log Unggah & Perubahan (Upload & Change Logs Module)
| Rute API Next.js | Method HTTP | Path Target Backend | Kontroler / Handler Gin | Status Kecocokan | Catatan |
|---|---|---|---|---|---|
| `/api/log_perubahan_ijazah/list` | `GET` | `/api/log_perubahan_ijazah/list` | `logs.GetLogPerubahanIjazah` | **MATCH** | Audit trail modifikasi data ijazah. |
| `/api/log_perubahan_ijazah/delete/batch` | `POST` | `/api/log_perubahan_ijazah/delete/batch` | `logs.BatchDeleteLogPerubahanIjazah` | **MATCH** | Pembersihan massal (bulk purge) log perubahan. |
| `/api/log_uploaded/log_ijazahs/list` | `GET` | `/api/log_uploaded/log_ijazahs/list` | `logs.GetListLogUploadedIjazah` | **MATCH** | Daftar log error/sukses unggah ijazah. |
| `/api/log_uploaded/log_ijazahs/delete/[id]` | `DELETE` | `/api/log_uploaded/log_ijazahs/delete/:id` | `logs.DeleteLogUploadedIjazah` | **MATCH** | Hapus satu log unggah ijazah. |
| `/api/log_uploaded/log_ijazahs/delete/batch` | `POST` | `/api/log_uploaded/log_ijazahs/delete/batch` | `logs.DeleteLogUploadedBatchFileIjazah` | **MATCH** | Pembersihan log unggah ijazah terpilih. |
| `/api/log_uploaded/log_skls/list` | `GET` | `/api/log_uploaded/log_skls/list` | `logs.GetListLogUploadedSKL` | **MATCH** | Daftar log unggah SKL. |
| `/api/log_uploaded/log_skls/delete/[id]` | `DELETE` | `/api/log_uploaded/log_skls/delete/:id` | `logs.DeleteLogUploadedSKL` | **MATCH** | Hapus satu log unggah SKL. |
| `/api/log_uploaded/log_skls/delete/batch` | `POST` | `/api/log_uploaded/log_skls/delete/batch` | `logs.DeleteLogUploadedBatchFileSKL` | **MATCH** | Pembersihan log unggah SKL terpilih. |
| `/api/log_uploaded/log_batch_ijazahs/list` | `GET` | `/api/log_uploaded/log_batch_ijazahs/list` | `logs.GetLogUploadedBatchIjazah` | **MATCH** | Log sesi worker batch untuk ijazah. |
| `/api/log_uploaded/log_batch_ijazahs/delete/[id]` | `DELETE` | `/api/log_uploaded/log_batch_ijazahs/delete/:id` | `logs.DeleteLogUploadedBatchIjazah` | **MATCH** | Hapus satu log batch ijazah. |
| `/api/log_uploaded/log_batch_ijazahs/delete/batch` | `POST` | `/api/log_uploaded/log_batch_ijazahs/delete/batch` | `logs.BatchDeleteLogUploadedBatchIjazah` | **MATCH** | Pembersihan massal log batch ijazah. |
| `/api/log_uploaded/log_batch_skls/list` | `GET` | `/api/log_uploaded/log_batch_skls/list` | `logs.GetLogUploadedBatchSKL` | **MATCH** | Log sesi worker batch untuk SKL. |
| `/api/log_uploaded/log_batch_skls/delete/[id]` | `DELETE` | `/api/log_uploaded/log_batch_skls/delete/:id` | `logs.DeleteLogUploadedBatchSKL` | **MATCH** | Hapus satu log batch SKL. |
| `/api/log_uploaded/log_batch_skls/delete/batch` | `POST` | `/api/log_uploaded/log_batch_skls/delete/batch` | `logs.BatchDeleteLogUploadedBatchSKL` | **MATCH** | Pembersihan massal log batch SKL. |

### G. Modul Data Master & Pengaturan (Master Data & Settings Module)
| Rute API Next.js / Frontend | Method HTTP | Path Target Backend | Kontroler / Handler Gin | Auth / Role | Status Kecocokan | Catatan & Purpose |
|---|---|---|---|---|---|---|
| `/api/master/tahun` | `GET` | `/api/master/tahun` | `controllers.GetAllMasterTahun` | `Semua Login` | **MATCH** | Query daftar tahun master untuk dropdown UI & kelola tahun. |
| `/api/master/kelas` | `GET` | `/api/master/kelas` | `controllers.GetAllMasterKelas` | `Semua Login` | **MATCH** | Query daftar master kelas (beserta tahun ajaran & wali kelas) untuk dropdown UI. |
| `/api/master/kelas/export/excel` | `GET` | `/api/master/kelas/export/excel` | `controllers.ExportMasterKelasExcel` | `Semua Login` | **MATCH** | Ekspor spreadsheet XLSX master rombel kelas & penugasan wali (Batch 14). |
| `/api/master/kelas/:id/wali` | `PUT` | `/api/master/kelas/:id/wali` | `controllers.UpdateWaliKelas` | `superuser, admin` | **MATCH** | Penugasan wali kelas untuk entitas kelas terpilih (`wali_kelas_id` FK ke `gurus.id`). |
| `/api/master/jabatan` | `GET` | `/api/master/jabatan` | `controllers.GetAllMasterJabatan` | `Semua Login` | **MATCH** | Query daftar master jabatan. |
| `/api/master/tahun/:id/active` | `PUT` | `/api/master/tahun/:id/active` | `controllers.SetActiveTahun` | `superuser, admin` | **MATCH** | Mengaktifkan tahun ajaran aktif secara tunggal (Batch 12). |
| `/api/master/tahun/:id` | `PUT` | `/api/master/tahun/:id` | `controllers.UpdateMasterTahun` | `superuser, admin` | **MATCH** | Memperbarui kode tahun ajaran (Batch 12). |
| `/api/master/tahun/export/excel` | `GET` | `/api/master/tahun/export/excel` | `controllers.ExportMasterTahunExcel` | `Semua Login` | **MATCH** | Ekspor spreadsheet XLSX master tahun ajaran (Batch 14). |
| `/api/master/statistik` | `GET` | `/api/master/statistik` | `controllers.GetMasterStatistik` | `Semua Login` | **MATCH** | Agregasi total tahun, kelas, kelas tanpa wali, tahun aktif (Batch 12). |
| `/api/settings/` | `GET, POST` | `/api/settings` | `controllers.GetSettings`, `controllers.UpdateSetting` | `superuser, admin` | **MATCH** | Konfigurasi sistem dan penyimpanan. |

### H. Modul Dashboard & Audit Log (Dashboard Stats & Audit Trail Module)
| Rute API Next.js / Frontend | Method HTTP | Path Target Backend | Kontroler / Handler Gin | Auth / Role | Status Kecocokan | Catatan & Purpose |
|---|---|---|---|---|---|---|
| `/api/dashboard/stats` | `GET` | `/api/dashboard/stats` | `controllers.DashboardStats` | `Semua Login` | **MATCH** | Ringkasan statistik global, tren upload 7 hari, distribusi tingkat, alert wali kelas (Batch 14). |
| `/api/audit/logs?module=&action=&search=&page=&limit=` | `GET` | `/api/audit/logs` | `controllers.ListAuditLogs` | `superuser, admin` | **MATCH** | Riwayat mutasi data sensitif, ekspor excel, otentikasi login, paginated & filtered (Batch 15). |

---

## 3. Register Diskrepansi & Technical Debt (Ketidaksesuaian API)

| ID | Tingkat Keparahan (Severity) | Proksi BFF Next.js | Registrasi Backend Gin | Deskripsi & Dampak |
|---|---:|---|---|---|
| **API-001** | Critical | `/api/register` & `/api/auth/register` | `POST /api/register` | **FIXED (Batch 12)**: Rute registrasi didaftarkan langsung via `r.POST("/api/register", ...)` tanpa penumpukan nesting `/api`. Terverifikasi pada GIN-debug sebagai `POST /api/register`. |
| **API-002** | Medium | `/api/ijazah/permanent-delete/[id]` | `/api/ijazah/delete/permanent/:id` | Target URL menggunakan garis bawah (`/permanent_delete/`). Duplikat yang tidak berbahaya karena `delete/permanent/[id]` adalah yang digunakan frontend. |
| **API-003** | Medium | `/api/ijazah/delete-batch` | `/api/ijazah/delete/batch` | Target URL menggunakan tanda hubung (`delete-batch`). Tidak digunakan karena frontend melakukan loop request hapus individual. |
| **API-004** | Low | `/api/ijazah/download/zip` & `/excel` | None | Proksi mati (dead proxies). Frontend menggunakan `/download/batch-zip` untuk ZIP dan SheetJS di sisi klien untuk Excel. |
| **API-005** | High | `/api/skl/delete/permanent/[id]` | `DELETE /api/skl/delete/permanent/:id` | **FIXED (Batch 12)**: Segmen path disamakan ke `DELETE /api/skl/delete/permanent/:id` (disertai alias backward-compat `permanent/delete`). Sinkron dengan proxy Next.js dan komponen frontend. |
| **API-006** | Medium | `berkas_siswa/delete/[id]/[type]` & `permanent-delete/[id]/[type]` | Dikomentari di `authRoutes.go` | Endpoint penghapusan berkas tunggal dikomentari di Go; tombol UI juga dikomentari. Proksi berstatus orphaned. |
| **API-007** | Low | `/api/dashboard` | `GET /api/dashboard` | Proksi mengekspor POST/PUT/DELETE yang tidak didukung oleh backend. Hanya GET yang benar-benar digunakan. |
| **API-010** | High | `ActionButtonsSKL.jsx` (konteks trash) | `/api/skl/trash`, `/api/skl/restore/:id` | **FIXED (Batch 12)**: Trash SKL aktif penuh di backend (`ListTrashSKL`, `RestoreSKL`, `SoftDeleteSKL`, `PermanentDeleteSKL`) dan proxy Next.js BFF terpasang di `/api/skl/trash`, `/api/skl/restore/[id]`, dan `/api/skl/delete/permanent/[id]`. |
| **API-011** | Critical | Master Kelas, Master Tahun | `GET /master/kelas`, `GET /master/tahun`, `PUT /master/kelas/:id/wali` | **REMEDIATED (Batch 11 & 12)**: Master Kelas & Tahun di-restore dengan pendekatan Minimalist Auto-Seed (Opsi B). Halaman Pengaturan Master (`/settings/master`) dengan 3 tab (Tahun Ajaran, Kelas+Wali, Statistik) aktif penuh. |
| **API-012** | Low | `/api/berkas_siswa/status/[id]` | None | Tidak terdaftar di backend; tidak dipanggil di frontend. Handler rute berstatus orphaned. |
| **API-013** | High | `/backup_restore` (Tautan Sidebar) | `GET/POST /api/dashboard/backup/*` | Backend memiliki kontroler backup/restore, tetapi Next.js tidak memiliki proksi dan halaman frontend (404). |
