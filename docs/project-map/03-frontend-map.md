# Pemetaan Frontend (Frontend Map)

## Status

COMPLETED — Audit Batch 11 terhadap seluruh halaman dashboard yang menghadap pengguna di bawah `frontend/src/app/(dashboard)/**`, komponen pendukung, konteks, dan interaksi langsung proxy API BFF telah selesai.

---

## 1. Kerangka Kerja & Arsitektur Inti Terkonfirmasi

- **Framework:** Next.js 15.5.2 (App Router) dengan React 19.1.0, kode sumber JavaScript (`frontend/package.json`, `frontend/src/app/`).
- **Styling:** Modul CSS kustom dan stylesheet global berlokasi di `frontend/src/styles/` (`arsip-ijazah.css`, `upload-ijazah.css`, `settings.css`, `form.css`, `layout/`, dsb.).
- **Tipografi & Aset:** Font Rubik, ikonografi SVG lokal (`/icons/**`), ilustrasi PNG kustom (`/illustrations/**`).
- **Ekspor Data:** Pembuatan spreadsheet sisi klien ditenagai oleh `xlsx` (SheetJS) melalui utilitas kustom (`exportExcel.js`, `exportExcelSKL.js`, `exportLogExcel.js`).
- **Pencetakan:** Injeksi DOM native CSS `@media print` melalui `handlePrintTable()` pada `berkasSiswaActionHandler.js`.

---

## 2. Topologi Permintaan & Komunikasi (Request & Communication Topology)

```
Browser UI (React Component)
       │
       ▼
Next.js BFF API Proxy (`/api/**`)  [reads HTTP-only JWT cookie `token`]
       │
       ▼ (Forward with `Authorization: Bearer <token>`)
Go / Gin Backend (`:8084/api/**`)
       │
       ├── MySQL Database (GORM)
       ├── Cloud Storage Provider (Dropbox / Google Drive / IDCloudHost)
       └── Python Subprocess (OCR Extraction)
```

1. Komponen klien memanggil layer Next.js API melalui `api(path)` (didefinisikan di `src/utils/config.js`).
2. Server route handler Next.js mengautentikasi permintaan via `requireAuth()` (`src/utils/serverAuth.js`), membaca cookie `token`, menerapkan proteksi CSRF/role, dan meneruskan permintaan ke `${BACKEND_API_BASE}/api${backendPath}`.
3. Server Component (misalnya `[tingkat]/page.jsx`) melakukan fetch langsung menggunakan `backendApi(path)` dengan header yang diteruskan dari cookie server.

---

## 3. Global Context & Siklus Hidup Klien

| Context Provider | Lokasi | Tujuan & Alur Operasional |
|---|---|---|
| `UserProvider` | `src/context/UserContext.jsx` | Memanggil Next.js `GET /api/dashboard`. Mengekstrak identitas pengguna terautentikasi, role, dan izin ke dalam client state. Digunakan oleh Sidebar, halaman, dan tombol aksi untuk menampilkan/menyembunyikan kontrol. |
| `UploadProvider` | `src/context/UploadContext.jsx` | Mengontrol pemantauan background batch upload global (`startMonitoring(batchId, type)`). Melakukan polling `GET /api/ijazah/batch_status/[batch_id]` atau `GET /api/skl/batch_status/[batch_id]` setiap 2000ms. Mengirimkan window custom event `reloadArsipIjazah` atau `reloadArsipSKL` saat selesai. |
| `SidebarProvider` | `src/context/SidebarContext.jsx` | Mengelola state sidebar collapsed/expanded dengan persistensi cookie (`sidebarCollapsed`). |
| `SessionHeartbeat` | `src/components/SessionHeartbeat.jsx` | Komponen klien yang menjalankan ping heartbeat ke `GET /api/session/ping` setiap 5 menit untuk menyegarkan cookie `last_seen`. |

---

## 4. Inventarisasi Halaman Dashboard yang Menghadap Pengguna (`frontend/src/app/(dashboard)/**`)

| Rute / Path | Komponen / File Entri | Tujuan Utama | Komponen Kunci yang Digunakan | Panggilan API Proxy | Status Operasional |
|---|---|---|---|---|---|
| `/home` | `home/page.jsx` | Dashboard utama & ucapan selamat datang peran | `StatsCards`, `ArsipDonut`, `UploadTrendChart`, `KelasTanpaWaliAlert` | `GET /api/dashboard/stats`, `GET /api/dashboard` | **TERKONFIRMASI AKTIF (REVAMP BATCH 14)** |
| `/dashboard` | `dashboard/page.jsx` | Dashboard analitik statistik & monitoring arsip global | `StatsCards`, `ArsipDonut`, `UploadTrendChart`, `KelasTanpaWaliAlert` | `GET /api/dashboard/stats` | **TERKONFIRMASI AKTIF (BATCH 14)** |
| `/arsip_ijazah` | `arsip_ijazah/page.jsx` | Pencarian, pemfilteran, pratinjau, pengeditan, pengunduhan, dan penghapusan arsip Ijazah | `Filters`, `ToolbarIjazahActions`, `ActionButtons`, `EditModal`, `UploadSatuanIjazahModal`, `UploadBatchIjazahModal`, `Pagination` | `GET /api/ijazah/list`, `GET /api/ijazah/view/:id/:file`, `GET /api/ijazah/download/:id`, `POST /api/ijazah/download/batch-zip`, `PUT /api/ijazah/update/:id`, `PUT /api/ijazah/update/batch`, `DELETE /api/ijazah/delete/:id` | **TERKONFIRMASI AKTIF** |
| `/upload_ijazah` | `upload_ijazah/page.jsx` | Rute unggah legacy; langsung mengalihkan (redirect) ke `/arsip_ijazah` | `useRouter` | None (Client redirect) | **TERKONFIRMASI LEGACY (REDIRECT)** |
| `/trash_ijazah` | `trash_ijazah/page.jsx` | Melihat rekaman ijazah yang dihapus sementara (soft-deleted); pemulihan atau penghapusan permanen | `Filters`, `ToolbarTrashActions`, `ActionButtons` (context="trash"), `Pagination` | `GET /api/ijazah/trash`, `PUT /api/ijazah/restore/:id`, `PUT /api/ijazah/restore/batch`, `DELETE /api/ijazah/delete/permanent/:id`, `DELETE /api/ijazah/delete/permanent/batch` | **TERKONFIRMASI AKTIF** |
| `/riwayat_ijazah` | `riwayat_ijazah/page.jsx` | Log audit trail perubahan field pada rekaman ijazah | `FilterLog`, `ToolbarLogActions`, `ItemsPerPageSelector`, `Pagination` | `GET /api/log_perubahan_ijazah/list`, `POST /api/log_perubahan_ijazah/delete/batch` | **TERKONFIRMASI AKTIF** |
| `/log_upload_ijazah` | `log_upload_ijazah/page.jsx` | Log berkas individual yang diproses selama proses upload ijazah | `FilterLog`, `ToolbarLogActions`, `ItemsPerPageSelector`, `Pagination` | `GET /api/log_uploaded/log_ijazahs/list`, `DELETE /api/log_uploaded/log_ijazahs/delete/:id`, `POST /api/log_uploaded/log_ijazahs/delete/batch` | **TERKONFIRMASI AKTIF** |
| `/log_batch_ijazah` | `log_batch_ijazah/page.jsx` | Ringkasan log sesi upload batch untuk ijazah | `FilterLog`, `ToolbarLogActions`, `ItemsPerPageSelector`, `Pagination` | `GET /api/log_uploaded/log_batch_ijazahs/list`, `DELETE /api/log_uploaded/log_batch_ijazahs/delete/:id`, `POST /api/log_uploaded/log_batch_ijazahs/delete/batch` | **TERKONFIRMASI AKTIF** |
| `/arsip_skl` | `arsip_skl/page.jsx` | Pencarian, pemfilteran, pratinjau, pengeditan, pengunduhan, dan penghapusan rekaman SKL | `Filters`, `ToolbarSKLAction`, `ActionButtonsSKL`, `EditModalSKL`, `Pagination` | `GET /api/skl/list`, `GET /api/skl/view/:id/:file`, `GET /api/skl/download/:id`, `POST /api/skl/download/batch-zip`, `PUT /api/skl/update/:id`, `DELETE /api/skl/delete/:id` | **TERKONFIRMASI AKTIF** (disertai duplikasi file) |
| `/upload_skl` | `upload_skl/page.jsx` | Formulir upload single & batch SKL | `UploadSKLForm`, `UploadBatchSKLForm` | `POST /api/skl/upload`, `POST /api/skl/upload_batch` | **TERKONFIRMASI AKTIF** |
| `/log_upload_skl` | `log_upload_skl/page.jsx` | Log berkas individual yang diproses selama proses upload SKL | `FilterLog`, `ToolbarLogActions`, `ItemsPerPageSelector`, `Pagination` | `GET /api/log_uploaded/log_skls/list`, `DELETE /api/log_uploaded/log_skls/delete/:id`, `POST /api/log_uploaded/log_skls/delete/batch` | **TERKONFIRMASI AKTIF** |
| `/log_batch_skl` | `log_batch_skl/page.jsx` | Ringkasan log sesi upload batch untuk SKL | `FilterLog`, `ToolbarLogActions`, `ItemsPerPageSelector`, `Pagination` | `GET /api/log_uploaded/log_batch_skls/list`, `DELETE /api/log_uploaded/log_batch_skls/delete/:id`, `POST /api/log_uploaded/log_batch_skls/delete/batch` | **TERKONFIRMASI AKTIF** |
| `/berkas_siswa` | `berkas_siswa/page.jsx` | Kartu arahan navigasi ke Kelas 7, 8, 9, Trash, dan Arsip | `Link`, `Icon`, `Breadcrumb` | None (Static routing hub) | **TERKONFIRMASI AKTIF** |
| `/berkas_siswa/[tingkat]` | `berkas_siswa/[tingkat]/page.jsx` | Checklist & manajemen dokumen siswa per tab kelas | `BerkasSiswaClientPage`, `ToolbarBerkasSiswaAction`, `ActionButtonsBerkasSiswa`, `UploadBerkasSiswaForm`, `UploadBatchBerkasSiswaForm` | `GET /api/berkas_siswa/list`, `GET /api/berkas_siswa/view/:id/:type`, `GET /api/berkas_siswa/download/:id/:type`, `POST /api/berkas_siswa/download/zip-by-class`, `POST /api/berkas_siswa/upload_satuan`, `POST /api/berkas_siswa/upload_batch`, `DELETE /api/berkas_siswa/delete/:id`, `DELETE /api/berkas_siswa/delete-by-tingkat`, `POST /api/berkas_siswa/arsipkan-kelas-9`, `POST /api/berkas_siswa/rollover-tahun-ajaran` | **TERKONFIRMASI AKTIF** |
| `/berkas_siswa/arsip` | `berkas_siswa/arsip/page.jsx` | Pusat arsip tahunan untuk dokumen siswa yang telah lulus | `Link`, `Icon`, `Breadcrumb` | `GET /api/arsip_berkas_siswa/list` | **TERKONFIRMASI AKTIF** |
| `/berkas_siswa/arsip/[tahun]` | `berkas_siswa/arsip/[tahun]/page.jsx` | Tampilan read-only untuk arsip dokumen siswa per tahun kelulusan | `BerkasSiswaClientPage` (mode: `readOnly=true`, `apiBase="arsip_berkas_siswa"`) | `GET /api/arsip_berkas_siswa/list?tahun_ajaran=...`, `GET /api/arsip_berkas_siswa/view/:id/:type`, `GET /api/arsip_berkas_siswa/download/:id/:type`, `POST /api/arsip_berkas_siswa/download/zip-by-class` | **TERKONFIRMASI AKTIF** |
| `/berkas_siswa/trash_berkas_siswa` | `berkas_siswa/trash_berkas_siswa/page.jsx` | Tempat sampah untuk rekaman siswa yang dihapus sementara (soft-deleted) | `ToolbarTrashBerkasSiswaActions`, `ActionButtonsTrashBerkasSiswa` | `GET /api/berkas_siswa/trash`, `PUT /api/berkas_siswa/restore/:id`, `PUT /api/berkas_siswa/restore/batch`, `DELETE /api/berkas_siswa/permanent-delete/:id`, `DELETE /api/berkas_siswa/delete/permanent/batch` | **TERKONFIRMASI AKTIF** |
| `/settings` | `settings/page.jsx` | Pengaturan sistem umum (Penyimpanan Cloud & Hak Akses RBAC) | `StorageSelector`, `AccessManager` | `GET /api/settings/`, `POST /api/settings/` | **TERKONFIRMASI AKTIF** |
| `/settings/master` | `settings/master/page.jsx` | Pengaturan master data rombel (Tahun Ajaran, Kelas + Wali Kelas, Statistik Auto-Seed) | `MasterTahunTable`, `MasterKelasTable`, `WaliKelasSelector`, `Modal` | `GET /api/master/tahun`, `PUT /api/master/tahun/:id/active`, `PUT /api/master/tahun/:id`, `GET /api/master/kelas`, `PUT /api/master/kelas/:id/wali`, `GET /api/master/statistik`, `GET /api/guru/list` | **TERKONFIRMASI AKTIF (BATCH 12)** |
| `/settings/audit` | `settings/audit/page.jsx` | Audit trail & log keamanan real-time (pencatatan mutasi sensitif & otentikasi) | `Breadcrumb`, `Icon`, table, filter modul/aksi, search input, pagination 10/20/50/100, live RateLimit indicator | `GET /api/audit/logs?module=&action=&search=&page=&limit=` | **TERKONFIRMASI AKTIF (BATCH 15)** |

### Komponen Baru Dashboard & Keamanan (Batch 14 & 15)
- **`components/dashboard/SecurityStatusCard.jsx`:** Menampilkan status aktif Rate Limiting (5 login/m, 60 global API/m), status Audit Trail, role pengguna, dan tautan langsung ke `/settings/audit`. Diintegrasikan pada `/dashboard` dan `/home`.
- **`app/api/audit/logs/route.js`:** BFF proxy API Next.js dengan validasi `requireAuth()` dan pembatasan role ketat (`superuser`, `admin`) yang meneruskan permintaan ke `${BACKEND_API_BASE}/api/audit/logs`.
- **`components/Sidebar.jsx`:** Menambahkan submenu `Audit Log` di dalam grup `Settings` yang mengarah ke `/settings/audit`.

---

## 5. Ketidaksesuaian Frontend, Dead Code & Technical Debt

| Finding ID | Scope | Evidence | Dampak / Deskripsi | Status |
|---|---|---|---|---|
| **FE-M01** | Settings Page | `frontend/src/app/(dashboard)/settings/page.jsx`, `StorageSelector.jsx` | Pengaturan storage type dan RBAC access manager terhubung langsung via `next.config.mjs` rewrites. | **REMEDIATED (Batch 12)** |
| **FE-M02** | Master Kelas | `frontend/src/app/(dashboard)/settings/master/page.jsx` | Pengaturan Master Kelas dengan penugasan Wali Kelas terhubung via `/settings/master` dan auto-seed. | **REMEDIATED (Batch 11 & 12)** |
| **FE-M03** | Master Tahun | `frontend/src/app/(dashboard)/settings/master/page.jsx` | Pengaturan Master Tahun Ajaran dengan Set Active dan Edit Kode aktif di `/settings/master`. | **REMEDIATED (Batch 12)** |
| **FE-M04** | Backup & Restore | `frontend/src/components/Sidebar.jsx` (L1011) | Sidebar mengarahkan ke `/backup_restore`. Tidak ada halaman `/backup_restore` atau proxy Next.js yang dibuat. Mengklik link menghasilkan 404. | **TERKONFIRMASI DEAD LINK** |
| **FE-M05** | Sidebar Inactive Menus | `frontend/src/components/Sidebar.jsx` | Item menu `Surat Menyurat`, `Raport Siswa (Kelas 7, 8, 9)`, dan `Buku Induk (Buku Induk, Kleper, Leger)` memiliki `href="#"`. | **TERKONFIRMASI PLACEHOLDER** |
| **FE-M06** | Sidebar Settings Link | `frontend/src/components/Sidebar.jsx` | Submenu setting di Sidebar diperbaiki: link `/settings` (Setting) dan `/settings/master` (Master Data). | **REMEDIATED (Batch 12)** |
| **FE-M07** | Duplicate Page Files | `frontend/src/app/(dashboard)/arsip_skl/` | File `page copy.jsx` dan `page copy 2.jsx` dipertahankan sebagai intentional backup per owner. | **RETAINED PER OWNER** |
| **FE-M08** | SKL Trash & Restore Code | `frontend/src/components/arsip_skl/ActionButtonsSKL.jsx` | Rute Trash SKL, Restore, Soft Delete, dan Permanent Delete aktif di Go backend dan proxy Next.js. | **REMEDIATED (Batch 12)** |
| **FE-M09** | Student Doc Single File Delete | `ActionButtonsBerkasSiswa.jsx` (L218-L264) | Dropdown penghapusan per file (Ijazah Depan, Transkrip, KK) dikomentari di UI karena backend menonaktifkannya. Namun proxy `delete/[id]/[type]` dan `permanent-delete/[id]/[type]` tetap ada. | **TERKONFIRMASI ORPHANED PROXY** |
| **FE-M10** | Legacy Upload Page | `upload_ijazah/page.jsx` | Halaman hanya me-redirect ke `/arsip_ijazah` karena modal upload terintegrasi di toolbar halaman arsip. | **TERKONFIRMASI LEGACY REDIRECT** |
