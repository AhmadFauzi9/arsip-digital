# Master Project Map — Arsip Digital

| Metadata Dimensi | Nilai Konfigurasi & Status Audit |
|---|---|
| **Document Title** | Master Project Map — Arsip Digital |
| **Master Phase** | Master Phase 22 — Master Project Map |
| **Current Batch** | Batch 25B (Official Master Project Map Drafting) |
| **Authoritative Source** | [`# MASTER PROJECT AUDIT & MAPPING 2.txt`](file:///D:/arsip-digital_gemini/%23%20MASTER%20PROJECT%20AUDIT%20&%20MAPPING%202.txt) (Lines 1167–1235) |
| **Evidence Status** | System-Wide Audit Synthesis (Phases 0–21 Reconciled & Cross-Checked) |
| **Safety Mode** | STRICT READ-ONLY AUDIT GOVERNANCE (Zero Source/DB/Runtime Mutation) |
| **Last Audit Milestone** | Batch 24 (Master Phase 21 Closed, `16-future-roadmap.md` Formalized) |
| **Next Formal Phase** | Master Phase 23 — Traceability |

---

## 1. Project Identity

* **Nama Proyek:** **ARSIP DIGITAL** (`CONFIRMED` dari `backend/go.mod`, direktori kode, dan header dokumentasi).
* **Lokasi Root Repositori:** `D:\arsip-digital_gemini` (`CONFIRMED`).
* **Karakteristik Inventaris Fisik:** Repositori terdiri dari **318 file** dan **186 direktori** (berdasarkan dump [`struktur_folder.txt`](file:///D:/arsip-digital_gemini/struktur_folder.txt)). Struktur tingkat atas terbagi ke dalam tiga zona utama:
  1. `frontend/`: Aplikasi web Next.js 15 App Router, komponen UI, styling, dan lapisan BFF proxy API.
  2. `backend/`: Server HTTP Go/Gin, model GORM, kontroler logika bisnis, helper storage/OCR, dan sub-paket worker.
  3. `documentation/`: Snapshot dokumentasi historis Docusaurus (Protokol AI Gemini v2.0 tertanggal 22 Desember 2025).
* **Status Version Control (Git):** Direktori `.git` **TIDAK DITEMUKAN (`NOT FOUND`)** pada checkout lokal ini. Berdasarkan baris kode [`backup.sh:28`](file:///D:/arsip-digital_gemini/backup.sh#L28), ketiadaan metadata Git terbukti berasal dari filter rsync: `--exclude '.git' ./ "$TARGET_DIR"`. Riwayat commit, tag, dan author tidak tersimpan di lokal; rekonstruksi sejarah bergantung pada timestamp berkas fisik, DDL dump MySQL, dan berkas snapshot.
* **Snapshot Basis Data Acuan:** Berkas [`arsip_digital_backup.sql`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql) tertanggal 21 Desember 2025 17:07:39 (dump MySQL 8.0.44 memuat DDL 17 tabel fisik dan data historis Agustus–Desember 2025).

---

## 2. Project Purpose

* **Misi Utama Sistem:** Digitalisasi, validasi OCR otomatis, penyimpanan cloud terpusat, penatausahaan arsip kelulusan, dan pengelolaan berkas operasional siswa pada institusi pendidikan sekolah/madrasah.
* **Permasalahan yang Diselesaikan:**
  1. Pengelolaan ijazah dan SKL fisik yang rentan rusak, tercecer, atau hilang.
  2. Lambatnya proses verifikasi keabsahan ijazah dan pencarian data siswa lintas angkatan/tahun ajaran.
  3. Beban manual staf tata usaha dalam memeriksa kesesuaian NISN, nama siswa, nomor surat keputusan kelulusan, dan nomor seri blangko ijazah.
  4. Kebutuhan pencadangan dokumen digital siswa yang terisolasi dan tersimpan di penyimpanan cloud yang aman.
* **Lingkup Dokumen yang Dikelola:**
  * **Ijazah Kelulusan:** Pengarsipan ijazah (MA, MTS, SMA), ekstraksi nomor seri ijazah, NISN, nama, TTL, dan nomor SK kelulusan via OCR.
  * **Surat Keterangan Lulus (SKL):** Upload batch/satuan SKL sementara sebelum ijazah definitif terbit, dipadukan dengan pencocokan data master Excel.
  * **Berkas Dokumen Siswa:** Pengarsipan dokumen identitas per siswa (Akta Kelahiran, Kartu Keluarga, KTP Orang Tua, Ijazah Jenjang Sebelumnya) dengan dukungan rotasi tingkat (*academic year rollover*).
  * **Data Pokok Pendidikan (Master Siswa):** Nomor Induk, NISN, Kelas, dan Tahun Ajaran.

---

## 3. Users and Roles

* **Taksonomi Peran Pengguna (*Role Hierarchy*):**
  1. `superuser`: Pemilik sistem / administrator tertinggi dengan hak akses mutlak terhadap seluruh konfigurasi storage, manajemen user, audit log, dan backup/restore.
  2. `admin`: Staf tata usaha (TU) sekolah dengan wewenang operasional penuh terhadap CRUD arsip ijazah, upload batch ZIP, ekstraksi OCR, verifikasi SKL, manajemen berkas siswa, import Excel siswa, dan pengelolaan trash.
  3. `guru`: Tenaga pengajar / wali kelas dengan hak akses membaca (*read-only*) dan mengunggah dokumen siswa pada kelas/tingkat yang relevan.
  4. `siswa`: Peran terdaftar di model pengguna yang dirancang untuk portal mandiri pengunduhan ijazah/SKL di masa depan.
* **Penegakan Otorisasi (*RBAC Enforcement*):**
  * Verifikasi role dilakukan secara *server-side* pada middleware [`backend/middleware/roleMiddleware.go`](file:///D:/arsip-digital_gemini/backend/middleware/roleMiddleware.go) (`RequireRoles`) dengan melakukan kueri langsung ke tabel MySQL `users` pada setiap request API yang dilindungi.
* **Kebijakan Pengguna dari Project Owner:**
  * **Manajemen Pengguna Terpusat (OWNER-Q-007):** Registrasi mandiri publik ditiadakan; pembuatan seluruh akun pengguna dikelola secara terpusat oleh Administrator sekolah.
  * **Portal Mandiri Siswa (OWNER-Q-003):** Akses mandiri siswa untuk mengunduh ijazah/SKL merupakan visi produk jangka panjang; fokus fase saat ini adalah keandalan administrasi sekolah.

---

## 4. Core Modules

| Modul Fungsional | Rute Halaman Frontend | Rute BFF Proxy Utama | Endpoint Backend Gin | Ringkasan Peran Fungsional |
|---|---|---|---|---|
| **Dashboard Overview** | `/home` | `/api/dashboard` | `GET /api/dashboard` | Ringkasan akun pengguna, peran aktif, dan kartu metrik statistik arsip. |
| **Arsip Ijazah** | `/arsip_ijazah` | `/api/ijazah/*` | `GET,POST,PUT,DELETE /api/ijazah/*` | Manajemen arsip ijazah, pencarian multi-parameter, upload satuan/batch, export Excel. |
| **Arsip SKL** | `/arsip_skl` | `/api/skl/*` | `GET,POST,PUT,DELETE /api/skl/*` | Pengelolaan Surat Keterangan Lulus, batch upload ZIP + Excel, ekstraksi OCR SKL. |
| **Berkas Siswa** | `/berkas_siswa` | `/api/berkas-siswa/*` | `GET,POST,PUT,DELETE /api/berkas-siswa/*` | Pengelolaan berkas per siswa per kelas, upload multi-slot dokumen, rollover angkatan. |
| **Master Siswa** | `/master_siswa` | `/api/master/siswa` | `GET,POST,PUT,DELETE /api/master/siswa` | Manajemen data pokok siswa, import spreadsheet, filtering tingkat dan kelas. |
| **Riwayat Gagal Upload** | `/riwayat_gagal` | `/api/riwayat/gagal` | `GET,DELETE /api/riwayat/gagal` | Pemantauan error log ekstraksi batch ZIP/OCR dan pembersihan riwayat kegagalan. |
| **Manajemen User** | `/users` | `/api/users/*` | `GET,POST,PUT,DELETE /users/*` | Pengelolaan akun pengguna, penetapan role (admin/guru), pembaruan data profil. |
| **Pengaturan Storage** | `/settings` | `/api/settings` (Missing) | `GET,POST /api/settings/` | Konfigurasi active cloud storage provider (Dropbox / Drive / Mock). |
| **Backup & Restore** | `/backup_restore` (Missing) | Missing | `GET /dashboard/backup/download` | Pencadangan dump SQL database dan pemulihan data sistem oleh administrator. |
| **Modul Placeholder** | Placeholder Sidebar | None | None | Raport Siswa (7,8,9), Surat Menyurat, Buku Induk (`href="#"` di Sidebar). |

---

## 5. Technology Stack

* **Lapisan Frontend:**
  * **Framework:** Next.js **15.5.2** (App Router architecture) (`CONFIRMED`: [`frontend/package.json`](file:///D:/arsip-digital_gemini/frontend/package.json)).
  * **UI Library:** React **19.1.0** & React DOM **19.1.0**.
  * **Spreadsheet Utility:** `xlsx` (SheetJS) **^0.18.5** (pemrosesan ekspor Excel client-side).
  * **Styling:** Modular CSS murni (`frontend/src/styles/**`), Rubik typography, asset SVG lokal.
* **Lapisan Backend API:**
  * **Bahasa & Runtime:** Go **1.24.0** (toolchain `go1.24.10`) (`CONFIRMED`: [`backend/go.mod`](file:///D:/arsip-digital_gemini/backend/go.mod)).
  * **Web Framework:** Gin Web Framework **v1.10.1** (`github.com/gin-gonic/gin`).
  * **ORM & Database Driver:** GORM **v1.30.0** (`gorm.io/gorm`) & GORM MySQL Driver **v1.6.0** (`gorm.io/driver/mysql`).
  * **Autentikasi & Enkripsi:** JWT-Go **v5.2.3** (`golang-jwt/jwt/v5`) & Golang Crypto **v0.43.0** (`golang.org/x/crypto/bcrypt`).
  * **Excel Parsing Backend:** Excelize **v2.9.1** (`github.com/xuri/excelize/v2`).
  * **Cache & In-Memory State:** Go-Redis **v8.11.5** (`github.com/go-redis/redis/v8`).
* **Lapisan Penyimpanan Cloud (*Storage Providers*):**
  * Dropbox Go SDK **v6.0.5** (`github.com/dropbox/dropbox-sdk-go-unofficial/v6`).
  * Google API Go Client **v0.241.0** (`google.golang.org/api/drive/v3`).
* **Lapisan Engine OCR (*Subprocess Bridge*):**
  * Python **3.12** environment (`backend/ocr_engine/`).
  * Library Python: `PyMuPDF` (fitz), `pytesseract` (Tesseract OCR wrapper), `Pillow` (PIL image processing), `pdf2image`, `opencv-python`, `numpy`.
* **Lapisan Basis Data:**
  * MySQL **8.0** Relational Database (InnoDB engine, utf8mb4 collation).

---

## 6. System Architecture

Sistem menggunakan topologi **3-Tier Web Architecture** dengan jembatan subprocess asinkron:

```mermaid
flowchart TD
    subgraph ClientTier ["Lapisan Klien (Browser)"]
        UI["React 19 Components\n(frontend/src/app/(dashboard)/**)"]
        SheetJS["Client Export Engine\n(xlsx / SheetJS)"]
    end

    subgraph BFFProxyTier ["Lapisan Next.js BFF Proxy (:3000)"]
        BFF["Next.js Route Handlers\n(frontend/src/app/api/**)"]
        CookieAuth["HttpOnly JWT Cookie Parser\n(requireAuth / serverAuth.js)"]
    end

    subgraph BackendTier ["Lapisan Go / Gin Backend (:8084)"]
        Router["Gin Engine & Routes\n(authRoutes.go)"]
        Middleware["Auth & Role Middleware\n(DB Lookup & Bcrypt)"]
        Controllers["Business Logic Controllers\n(backend/controllers/**)"]
        Services["Rollover & Domain Services\n(backend/services/**)"]
    end

    subgraph DataStorageTier ["Lapisan Persistensi & Eksternal"]
        MySQL[("MySQL 8.0 Database\n(GORM AutoMigrate)")]
        Redis[("Redis Cache\n(Batch Progress TTL 1h)")]
        Dropbox["Dropbox Cloud Storage\n(Intended Primary Provider)"]
        DriveMock["Google Drive & IDCloudHost\n(Mock / Deprecation Target)"]
    end

    subgraph OCRSubprocessTier ["Lapisan Subprocess OCR"]
        GoBridge["helper.ScanOCR()\n(backend/helper/scanOCR.go)"]
        PyEntry["Python main_controller.py\n(backend/ocr_engine/)"]
        PyParsers["Module Parsers (MA, MTS, SMA, SKL)\n(backend/ocr_engine/modules/)"]
    end

    UI -->|HTTP / Fetch| BFF
    BFF --> CookieAuth
    CookieAuth -->|Forward Bearer JWT| Router
    Router --> Middleware
    Middleware --> Controllers
    Controllers --> Services
    Controllers -->|GORM Queries| MySQL
    Controllers -->|Cache & Status TTL 1h| Redis
    Controllers -->|Upload / Delete File| Dropbox
    Controllers -. legacy driver .-> DriveMock
    Controllers -->|Exec Subprocess| GoBridge
    GoBridge -->|os/exec CLI| PyEntry
    PyEntry --> PyParsers
```

---

## 7. Frontend Architecture

* **Framework & Routing:** Menggunakan Next.js 15 App Router. Seluruh halaman pengguna dikelompokkan di dalam route group `frontend/src/app/(dashboard)/**` yang diproteksi sesi.
* **Pola Backend-For-Frontend (BFF):** Antarmuka React tidak memanggil backend Go secara langsung, melainkan melalui 73 route handler internal Next.js (`frontend/src/app/api/**`). Proxy ini bertugas mengekstrak cookie sesi terenkripsi `token`, menambahkan header `Authorization: Bearer <token>`, dan meneruskannya ke host Go `:8084`.
* **Global Context Providers:**
  1. `UserProvider` (`src/context/UserContext.jsx`): Memuat data identitas pengguna aktif dan role dari `/api/dashboard`.
  2. `UploadProvider` (`src/context/UploadContext.jsx`): Mengontrol pemantauan background batch upload via polling interval 2000ms ke `/api/ijazah/batch_status/:id`.
  3. `SidebarProvider` (`src/context/SidebarContext.jsx`): Mengelola status toggle sidebar dengan persistensi cookie `sidebarCollapsed`.
  4. `SessionHeartbeat` (`src/components/SessionHeartbeat.jsx`): Memperbarui cookie `last_seen` setiap 5 menit untuk menjaga masa aktif sesi pengguna.
* **Eksportasi Data:** Dilakukan sepenuhnya di memori browser pengguna (*client-side*) menggunakan library SheetJS (`xlsx`) yang membaca array data tabel aktif.

---

## 8. Backend Architecture

* **Entry Point & Server Bootstrap:** Berkas [`backend/main.go`](file:///D:/arsip-digital_gemini/backend/main.go) memuat environment, memverifikasi variabel wajib `JWT_SECRET`, membuka koneksi ke MySQL (`config.ConnectDB()`) dan Redis (`config.ConnectRedisClient()`), menjalankan GORM `AutoMigrate` pada 18 model struct, menjalankan fungsi `SeedSuperuser()`, mengonfigurasi middleware CORS, meregistrasikan rute API, dan menjalankan listener HTTP pada port hardcoded `:8084`.
* **Struktur Paket Modular:**
  * `backend/routes/`: Registrasi rute publik (`routes.go`) dan rute terproteksi otentikasi/role (`authRoutes.go`).
  * `backend/middleware/`: Verifikasi JWT (`authMiddleware.go`), pembatasan role zona admin/guru (`roleMiddleware.go`), dan penanganan CORS (`cors.go`).
  * `backend/controllers/`: Kontroler HTTP spesifik per domain arsip (`arsip_ijazahs/`, `arsip_skls/`, `berkas_siswa/`, `logs/`, `masterKelasController.go`, `backupController.go`, dll).
  * `backend/models/`: Struct representasi skema GORM dan payload transfer DTO.
  * `backend/services/`: Logika transaksi kompleks antar-domain ([`berkas_siswa_rollover.go`](file:///D:/arsip-digital_gemini/backend/services/berkas_siswa_rollover.go)).
  * `backend/helper/`: Utilitas parsing tanggal, kompresi ZIP, sanitasi string, penanganan storage, dan jembatan subprocess OCR.
  * `backend/worker/`: Paket daemon pemrosesan antrean batch terisolasi (berstatus *dead code* pada runtime saat ini).
* **Pola Eksekusi Background:** Pemrosesan batch arsip saat ini diluncurkan secara lokal di dalam proses Go menggunakan goroutine mandiri (`go processBatchAsync(...)`) tanpa supervisor antrean persisten.

---

## 9. API Architecture

* **Kontrak Komunikasi & Proxy:** Komunikasi antara frontend dan backend sepenuhnya dijembatani oleh 73 rute Next.js BFF proxy.
* **Skema Autentikasi API:** Backend Go mewajibkan header `Authorization: Bearer <jwt_token>` untuk seluruh rute di bawah grup `authRoutes.go`. Token divalidasi dan dicocokkan langsung ke record tabel `users` di database.
* **Konvensi Format Respons:** Backend Go secara seragam mengembalikan payload JSON dengan format respons pesan berbahasa Indonesia:
  * Sukses: `{"message": "Deskripsi sukses", "data": { ... }}`
  * Gagal: `{"error": "Deskripsi kesalahan teknis atau validasi"}`
* **Celah Integrasi Terkonfirmasi:**
  * Missing Proxies: `GET,POST /api/settings` dan `CRUD /api/master/kelas` belum dibuat di Next.js BFF sehingga menghasilkan HTTP 404 pada UI.
  * Route Segment Mismatches: Rute hapus permanen SKL memanggil `/api/skl/delete/permanent/:id` sementara backend meregistrasikan `/api/admin/skl/permanent/delete/:id`.
  * Double Prefix Mismatch: Registrasi admin di backend memiliki prefix ganda `/api/api/register`.

---

## 10. Database Architecture

* **Skema Fisik Database:** Snapshot dump MySQL [`arsip_digital_backup.sql`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql) berisi DDL 17 tabel fisik:
  1. `arsip_ijazahs` (arsip dokumen kelulusan ijazah)
  2. `skls` (arsip surat keterangan lulus)
  3. `berkas_siswas` (dossier berkas dokumen aktif siswa)
  4. `users` (akun pengguna, hash password, role)
  5. `gurus` (biodata guru/staf, NIP, relasi user)
  6. `siswas` (biodata siswa, NISN, nomor induk)
  7. `master_jabatans` (daftar referensi jabatan guru)
  8. `guru_jabatans` (tabel pivot relasi many-to-many guru ke jabatan)
  9. `master_kelas` (daftar kelas/rombel)
  10. `master_tahuns` (daftar tahun ajaran)
  11. `wali_kelas` (penugasan wali kelas per rombel)
  12. `settings` (konfigurasi active storage provider)
  13. `log_perubahan_ijazahs` (audit trail perubahan data ijazah)
  14. `log_gagal_upload_file_ijazahs` (log error per file ijazah; penamaan model GORM: `log_upload_file_ijazahs`)
  15. `log_gagal_upload_file_skls` (log error per file SKL; penamaan model GORM: `log_upload_file_skls`)
  16. `log_upload_batch_ijazahs` (log rekapitulasi batch upload ijazah)
  17. `log_upload_batch_skls` (log rekapitulasi batch upload SKL)
* **Model GORM AutoMigrate (18 Model):** Backend Go meregistrasikan 18 struct model pada `main.go:101-120`. Dua model baru (`BerkasSiswaArsip` dan `BerkasSiswaTrash`) ditambahkan pasca-dump snapshot Desember 2025.
* **Inkonsistensi & Risiko Skema (*Schema Drift*):**
  * Mismatch nama tabel log upload antara dump fisik (`log_gagal_upload_*`) dan model GORM (`log_upload_*`).
  * Struct `models/berkas_siswa.go` mendefinisikan kolom `induk` dengan atribut `uniqueIndex`, sedangkan dump fisik hanya menggunakan index biasa (berisiko crash saat AutoMigrate jika ada nomor induk kosong atau ganda).
  * Tabel `wali_kelas` pada dump fisik memuat 4 kolom usang (*legacy columns*) yang sudah dihapus dari struct GORM.
  * Inisialisasi GORM pada `config/db.go` tidak membatasi pool koneksi `sql.DB` (`SetMaxOpenConns`), menimbulkan risiko kehabisan koneksi (*connection exhaustion*).

---

## 11. Authentication & Authorization

* **Penyimpanan Kredensial:** Seluruh password pengguna dienkripsi menggunakan algoritma **Bcrypt dengan Cost 14** (`CONFIRMED`: [`backend/controllers/authController.go:61`](file:///D:/arsip-digital_gemini/backend/controllers/authController.go#L61)).
* **Siklus Hidup JWT:** Menggunakan penandatanganan HMAC-SHA256 (`HS256`) dengan masa berlaku tetap (*flat lifetime*) **24 jam**. Backend bersifat stateless dan **tidak memiliki endpoint `/logout`** atau blacklist token JWT di Redis/database; proses logout hanya menghapus cookie di sisi browser Next.js BFF.
* **Mekanisme Keamanan Sesi Klien:** Next.js BFF menyimpan token di dalam cookie dengan flag `httpOnly: true`, `sameSite: "lax"`, dan `secure: production`. Sesi idle dibatasi maksimal 30 menit via validasi cookie `last_seen`.
* **Celah Keamanan Otentikasi Terkonfirmasi:**
  * Endpoint `POST /api/login` tidak memiliki rate limiting atau proteksi brute-force.
  * Fungsi `SeedSuperuser()` di [`backend/main.go:29-37`](file:///D:/arsip-digital_gemini/backend/main.go#L29-L37) menyuntikkan akun superuser otomatis dengan password default hardcoded jika database kosong.

---

## 12. Storage Architecture

* **Abstraksi Multi-Provider:** Backend Go mengimplementasikan interface penyimpanan multi-provider yang diarahkan melalui kontroler [`backend/controllers/settingsController.go`](file:///D:/arsip-digital_gemini/backend/controllers/settingsController.go):
  1. Dropbox (`backend/helper/uploadToDropbox.go` & `dropbox.go`)
  2. Google Drive (`backend/helper/uploadToDrive.go`)
  3. IDCloudHost S3 Mock (`backend/helper/uploadToIDCloudHost.go` & `idCloudHost.go`)
* **Konfigurasi Aktif Default:** Rekor awal pada tabel `settings` mendefinisikan default provider aktif: `storage_type = 'DROPBOX'` (`CONFIRMED`: dump SQL baris 468).
* **Arah Strategis Project Owner (OWNER-Q-001):**
  * **Dropbox** ditetapkan sebagai satu-satunya provider cloud storage produksi utama yang dimaksudkan (*intended primary production provider*).
  * Implementasi driver Google Drive dan IDCloudHost mock diarahkan untuk dihapus/disederhanakan pada fase implementasi mendatang.
  * *Batasan Audit:* Tidak ada penghapusan berkas driver yang dieksekusi pada fase audit ini.
* **Risiko Operasional Terkonfirmasi:**
  * Pada penghapusan permanen ijazah ([`deleteIjazahController.go:248-254`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L248-L254)), kegagalan penghapusan fisik di cloud storage diabaikan dan database tetap menghapus metadata, berisiko meninggalkan file yatim (*orphaned files*) di cloud.
  * Pada service rollover berkas siswa ([`berkas_siswa_rollover.go`](file:///D:/arsip-digital_gemini/backend/services/berkas_siswa_rollover.go)), I/O cloud storage dijalankan di dalam blok transaksi MySQL; mutasi fisik di cloud tidak dapat di-rollback jika transaksi database gagal.

---

## 13. OCR / Background Processing

* **Rantai Eksekusi OCR Aktual (Koreksi Bukti Batch 25A-1):**
  1. Kontroler Go (misal: [`uploadBatchSKLController.go:186`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_skls/uploadBatchSKLController.go#L186) atau `uploadSatuanIjazahController.go`) memanggil helper Go [`backend/helper/scanOCR.go`](file:///D:/arsip-digital_gemini/backend/helper/scanOCR.go).
  2. Helper Go membaca variabel lingkungan `OCR_PYTHON_PATH` dan `OCR_SCRIPT_PATH` (fallback default: `<RootDir>/ocr_engine/main_controller.py`).
  3. Helper mengeksekusi subprocess sistem: `exec.Command(pythonPath, ocrScriptPath, filePath)`.
  4. Entry point Python aktual adalah [`backend/ocr_engine/main_controller.py:main()`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py) (`CONFIRMED`).
  5. Script mengekstrak teks via [`backend/ocr_engine/utils.py`](file:///D:/arsip-digital_gemini/backend/ocr_engine/utils.py) menggunakan PyMuPDF dan binarisasi gambar Pytesseract.
  6. Fungsi `detect_jenjang(raw_text)` mengidentifikasi tipe dokumen (`MA`, `MTS`, `SMA`, `SKL_MTS`).
  7. Pemrosesan didelegasikan ke modul parser khusus di dalam [`backend/ocr_engine/modules/`](file:///D:/arsip-digital_gemini/backend/ocr_engine/modules/):
     * `scan_ocr_ma.py` (Madrasah Aliyah)
     * `scan_ocr_mts.py` (Madrasah Tsanawiyah)
     * `scan_ocr_sma.py` (Sekolah Menengah Atas)
     * `scan_ocr_skl_mts.py` (Surat Keterangan Lulus MTs)
  8. Data hasil ekstraksi distandarisasi oleh fungsi `standardize_output()`, dicetak sebagai JSON string ke stdout, dan di-unmarshal oleh Go helper ke struct `models.OCRResult`.
* **Klarifikasi Bukti Berkas `scanOcr.py`:**
  * Berkas mandiri bernama `scanOcr.py` **TIDAK DITEMUKAN (`NOT FOUND`)** pada checkout repositori saat ini.
  * Berdasarkan **Owner-Provided Context**, nama `scanOcr.py` merujuk pada berkas script OCR sebelum proses modularisasi dilakukan. Riwayat commit rename tidak dapat dipastikan secara mekanis (*CANNOT BE DETERMINED*) karena ketiadaan riwayat VCS Git lokal.
* **Arsitektur Pemrosesan Latar Belakang (*Background Processing*):**
  * Batch upload ZIP dieksekusi secara in-process melalui goroutine lokal (`go processBatchAsync(...)`).
  * Progres batch disimpan di Redis dengan key `batch_progress:<id>` dan masa berlaku TTL 1 jam.
  * Paket [`backend/worker`](file:///D:/arsip-digital_gemini/backend/worker) (`batchWorker.go`, `batchFileHandler.go`, `retentionCleaner.go`) dan antrean `RedisBatchJobQueue` berstatus *dead code* (tidak dipanggil oleh server).
  * **Arah Jangka Panjang Owner (OWNER-Q-002):** Arsitektur masa depan diarahkan untuk mengaktifkan kembali worker/backend terpisah khusus menangani batch upload arsip volume besar.
* **Cakupan Multi-Jenjang (OWNER-Q-009):** Perluasan OCR ke jenjang pendidikan lain merupakan target jangka panjang; kemampuan teknis multi-jenjang pada engine Python saat ini berstatus **OPEN / MEMERLUKAN VERIFIKASI TEKNIS LEBIH LANJUT**.

---

## 14. Feature Map

| ID Fitur | Modul Sistem | Rute Halaman | Status Implementasi | Klasifikasi Bukti | Catatan & Deviasi Operasional |
|:---:|---|---|:---:|:---:|---|
| **FT-01** | Dashboard & Profil | `/home` | **PARTIAL** | `CONFIRMED` | Profil dan role termuat via UserContext; kartu statistik arsip kosong karena controller backend tidak mengembalikan properti `stats`. |
| **FT-02** | Arsip Ijazah CRUD | `/arsip_ijazah` | **PARTIAL** | `CONFIRMED` | Listing, filter, search, view PDF berfungsi. Hapus massal di UI mem-bypass backend batch; export Excel dilakukan client-side. |
| **FT-03** | Upload Ijazah Satuan | Modal di `/arsip_ijazah` | **WORKING** | `CONFIRMED` | Upload form multipart, ekstraksi OCR subprocess, dan validasi duplikat NISN/No Ijazah berfungsi end-to-end. |
| **FT-04** | Upload Ijazah Batch | Modal di `/arsip_ijazah` | **WORKING** | `CONFIRMED` | Upload ZIP + Excel, goroutine in-process, polling progres batch Redis TTL 1 jam. |
| **FT-05** | Legacy Upload Ijazah | `/upload_ijazah` | **LEGACY REDIRECT** | `CONFIRMED` | Rute navigasi lama; me-redirect seketika ke `/arsip_ijazah`. |
| **FT-06** | Trash & Restore Ijazah | `/trash_ijazah` | **WORKING** | `CONFIRMED` | Soft delete ijazah, pemindahan file ke folder Trash di Dropbox, restore data, dan permanent delete. |
| **FT-07** | Riwayat Perubahan Ijazah | `/riwayat_ijazah` | **WORKING** | `CONFIRMED` | Audit trail perubahan field record ijazah tercatat di tabel `log_perubahan_ijazahs`. |
| **FT-08** | Arsip SKL CRUD | `/arsip_skl` | **PARTIAL** | `CONFIRMED` | Listing dan download jalan. Hapus permanen menghasilkan HTTP 404 (route mismatch); tombol restore di UI tidak memiliki endpoint backend. |
| **FT-09** | Upload SKL Batch | `/upload_skl` | **WORKING** | `CONFIRMED` | Upload ZIP + Excel dan ekstraksi OCR SKL berjalan via goroutine dan Redis tracking. |
| **FT-10** | Berkas Siswa Aktif | `/berkas_siswa` | **PARTIAL** | `CONFIRMED` | Listing berkas per kelas dan upload multi-file jalan. Hapus dokumen satuan dikomentari di backend (`authRoutes.go:275-276`). |
| **FT-11** | Berkas Siswa Arsip | `/berkas_siswa_arsip` | **WORKING** | `CONFIRMED` | Tampilan read-only dokumen arsip siswa yang telah lulus pasca-rollover. |
| **FT-12** | Rollover Tahun Ajaran | Modal di `/berkas_siswa` | **WORKING** | `CONFIRMED` | Pemindahan tingkat kelas (7 $\rightarrow$ 8 $\rightarrow$ 9) dan pengarsipan siswa kelas 9 lulus. |
| **FT-13** | Master Siswa CRUD | `/master_siswa` | **WORKING** | `CONFIRMED` | Pengelolaan data pokok siswa, filter kelas/tahun, dan import file Excel. |
| **FT-14** | Master Kelas CRUD | `/master_kelas` | **BROKEN (404)** | `CONFIRMED` | Backend controller lengkap, namun rute proxy Next.js `/api/master/kelas` belum dibuat. |
| **FT-15** | Master Tahun Ajaran | `/master_tahun` | **BROKEN (405/404)** | `CONFIRMED` | Proxy BFF hanya mendukung `GET`. Operasi `POST` menghasilkan HTTP 405; `PUT`/`DELETE` menghasilkan HTTP 404. |
| **FT-16** | Riwayat Gagal Upload | `/riwayat_gagal` | **WORKING** | `CONFIRMED` | Pemantauan error upload batch dan pembersihan record log kegagalan. |
| **FT-17** | Manajemen User | `/users` | **PARTIAL** | `CONFIRMED` | Listing dan update user jalan. Endpoint register di backend memiliki mismatch prefix ganda `/api/api/register`. |
| **FT-18** | Pengaturan Storage | `/settings` | **BROKEN (404)** | `CONFIRMED` | UI memanggil `/api/settings` yang tidak ada di Next.js BFF proxy. |
| **FT-19** | Backup & Restore DB | `/backup_restore` | **BROKEN (404)** | `CONFIRMED` | Tautan sidebar ada, namun halaman frontend `/backup_restore` dan proxy BFF belum dibuat. |
| **FT-20** | Modul Surat Menyurat | Placeholder Sidebar | **PLACEHOLDER** | `CONFIRMED` | Tautan sidebar `href="#"`; belum ada implementasi (future scope per OWNER-Q-004). |
| **FT-21** | Modul Raport Siswa | Placeholder Sidebar | **PLACEHOLDER** | `CONFIRMED` | Tautan sidebar `href="#"`; belum ada implementasi (future scope per OWNER-Q-004). |
| **FT-22** | Modul Buku Induk | Placeholder Sidebar | **PLACEHOLDER** | `CONFIRMED` | Tautan sidebar `href="#"`; belum ada implementasi (future scope per OWNER-Q-004). |

---

## 15. User Flows

```
[Alur Autentikasi Pengguna]
Browser -> Form Login -> BFF Proxy /api/auth/login -> Backend POST /api/login
        -> Validasi Bcrypt Cost 14 & Generate JWT 24h -> Set Cookie HttpOnly token -> Redirect /home

[Alur Upload Arsip Ijazah / SKL Batch]
User Admin -> Unggah ZIP + Excel -> BFF /api/{ijazah,skl}/upload_batch
           -> Validasi Header & Format -> Ekstraksi Temp Directory
           -> Launch Goroutine in-process:
              ├── PyMuPDF Text Extract & OCR Preprocessing
              ├── Parsing Regex Jenjang (MA/MTS/SMA/SKL)
              ├── Matching Nama & NISN ke Spreadsheet Excel
              ├── Upload Berkas Fisik ke Dropbox API
              ├── Simpan Record ke MySQL (arsip_ijazahs / skls)
              └── Update Progress ke Redis (TTL 1 Jam)
           -> Polling Frontend /api/{ijazah,skl}/batch_status/:id (setiap 2000ms)
           -> Event reloadArsip selesai -> Tampilkan data di tabel

[Alur Penghapusan & Siklus Hidup Arsip]
Soft Delete -> Pindahkan file ke folder /Trash/ di Dropbox -> Set deleted_at di MySQL
Restore     -> Pindahkan file kembali ke folder aktif Dropbox -> Set deleted_at = NULL
Permanent   -> Hapus file fisik di Dropbox -> Eksekusi DB Unscoped().Delete()
```

---

## 16. Current Implementation Status

Berdasarkan audit komprehensif, sistem **BELUM SIAP PRODUKSI (*NOT PRODUCTION-READY*)** karena:
1. **Fragmentasi Integrasi Antarmuka:** Pengaturan storage (`/settings`), pengelolaan master kelas (`/master_kelas`), dan backup database (`/backup_restore`) gagal total diakses via web karena missing proxies dan halaman frontend yang belum dibuat.
2. **Postur Keamanan Terkompromi Kritis:** Ditemukannya kerentanan eksekusi file arbitrer (Zip Slip), paparan kunci privat dan token jangka panjang dalam plaintext di repositori, serta ketiadaan origin whitelist pada CORS middleware.
3. **Anti-Pattern Pemrosesan Data:** Penghapusan batch di antarmuka web mem-bypass endpoint atomik backend dan menggunakan perulangan serial HTTP dari browser yang rentan putus koneksi di tengah jalan.
4. **Keandalan Background Job:** Batch upload arsip volume besar bergantung pada goroutine in-process lokal tanpa antrean persisten terkelola; crash pada proses Go mematikan seluruh job yang sedang berjalan.

---

## 17. Incomplete Features

1. **Next.js BFF Route Handlers yang Belum Dibuat:**
   * `frontend/src/app/api/settings/route.js` (GET & POST) $\rightarrow$ Pengaturan active storage provider via UI terputus.
   * `frontend/src/app/api/master/kelas/route.js` (CRUD) $\rightarrow$ Pengelolaan master kelas via UI terputus.
   * `frontend/src/app/api/master/tahun/route.js` (Handler POST belum ada; `[id]/route.js` untuk PUT/DELETE belum ada).
2. **Halaman Frontend yang Belum Dibuat:**
   * `frontend/src/app/(dashboard)/backup_restore/page.jsx` $\rightarrow$ Tautan di sidebar menghasilkan HTTP 404.
3. **Endpoint Backend yang Dinonaktifkan:**
   * Penghapusan dokumen satuan Berkas Siswa dinonaktifkan dengan komentar kode pada [`backend/routes/authRoutes.go:275-276`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L275-L276).
4. **Handler Backend yang Hilang:**
   * Tombol aksi restore SKL pada komponen UI memanggil `/api/skl/restore/:id` yang tidak memiliki rute proxy dan endpoint Gin backend.

---

## 18. Known Bugs

1. **SKL Permanent Delete Route Mismatch (HTTP 404):**
   * Proxy `frontend/src/app/api/skl/delete/permanent/[id]/route.js:14` memanggil `${BACKEND_URL}/api/skl/delete/permanent/${id}`.
   * Registrasi backend pada `backend/routes/authRoutes.go:162` adalah `/api/admin/skl/permanent/delete/:id`.
2. **Double Prefix pada Registrasi Admin (HTTP 404):**
   * Backend `backend/routes/authRoutes.go:88-89` mendefinisikan subgrup `apiAdmin := api.Group("/api")`, menghasilkan URL: `POST /api/api/register`.
   * Proxy `frontend/src/app/api/users/add/route.js` memanggil `/api/register`.
3. **Data Stale pada Update File Ijazah:**
   * Pada penggantian file ijazah di [`updateIjazahController.go:346-351`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/updateIjazahController.go#L346-L351), respons JSON mengembalikan `LinkDrive: existing.LinkDrive` (URL lama), bukan URL file baru hasil upload.
4. **Kegagalan Penyimpanan ID File pada Soft Delete Ijazah:**
   * Pada [`deleteIjazahController.go:106-112`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L106-L112), jika update `DriveFileID` baru gagal tersimpan, error diabaikan dan eksekusi tetap lanjut ke soft delete, mengakibatkan record DB menunjuk ke path file lama yang sudah dipindah.

---

## 19. Technical Debt

Inventarisasi lengkap seluruh **28 butir hutang teknis terkonfirmasi (TD-001 s.d. TD-028)** hasil audit Phase 14:
* **Keamanan & Kredensial (TD-001, TD-023, TD-024):** Mismatch prefix register `/api/api/register`, miskonfigurasi CORS dynamic reflection di `cors.go`, paparan rahasia di `env_copy` dan pencetakan private key ke stdout di `uploadToDrive.go`.
* **Routing & API Proxy (TD-002, TD-003, TD-004, TD-008, TD-013, TD-014):** Missing proxies ijazah (delete-batch, download/zip/excel), mismatch rute permanent delete SKL, endpoint hapus berkas siswa dikomentari, proxy restore berkas siswa paralel loop, tombol aksi SKL broken, missing proxies settings & master kelas/tahun.
* **Anti-Pattern & Konkurensi (TD-005, TD-006, TD-007, TD-009, TD-018, TD-020):** Desinkronisasi DB vs cloud pada soft delete, risiko file yatim cloud pada permanent delete, non-atomic cloud I/O dalam transaksi DB rollover, unmanaged in-process goroutines untuk batch ZIP/OCR, stale URL update ijazah, perulangan serial HTTP bulk delete di client (`ijazahActionHandler.js`).
* **Skema Database & GORM (TD-016, TD-017, TD-026, TD-027):** Atribut `uniqueIndex` pada `berkas_siswas.induk`, kolom legacy `wali_kelas`, ketiadaan konfigurasi connection pool `sql.DB` di `db.go`, drift nama tabel log upload antara DDL dump vs model GORM.
* **Dead Code & Leftovers (TD-010, TD-011, TD-015, TD-021, TD-022, TD-025, TD-028):** Paket `backend/worker` dan `RedisBatchJobQueue` tidak pernah dipanggil, placeholder link sidebar (`href="#"`), hardcoded array jabatan guru di UI, bypass SheetJS client-side untuk ekspor Excel, 11 file duplikat peninggalan OS (`page copy.jsx`, dll), port listener `:8084` hardcoded di `main.go`, blank identifier `_ = config.DB.Create(&log)` membuang error pencatatan audit log.

---

## 20. Security Findings

* **Celah Keamanan Kritis (*Critical Severity*):**
  1. **Zip Slip / Arbitrary File Write (SEC-UPLD-01):** [`backend/helper/unzip.go:23-31`](file:///D:/arsip-digital_gemini/backend/helper/unzip.go#L23-L31) mengekstrak arsip ZIP tanpa validasi batas direktori tujuan (`filepath.Join` tanpa sanitasi), memungkinkan penulisan file arbitrer di luar folder temporary (RCE risk).
  2. **Paparan Kredensial Produksi di Git (SEC-SECR-01 s.d. 03):** File [`backend/env_copy`](file:///D:/arsip-digital_gemini/backend/env_copy) memuat plaintext RSA Private Key GCP 2048-bit, Refresh Token Dropbox, Password Database, dan JWT Secret 90 karakter. Kredensial juga dicetak ke stdout terminal saat upload di [`uploadToDrive.go:74-80`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L74-L80).
  3. **Miskonfigurasi CORS (SEC-CORS-01):** [`backend/middleware/cors.go:16-23`](file:///D:/arsip-digital_gemini/backend/middleware/cors.go#L16-L23) memantulkan (*reflect*) header `Origin` sembarang dan menyetel `Access-Control-Allow-Credentials: true` tanpa whitelist domain terpercaya.
* **Celah Keamanan Tinggi (*High Severity*):**
  1. **Hardcoded Superuser Seed (SEC-AUTH-03):** [`backend/main.go:29-37`](file:///D:/arsip-digital_gemini/backend/main.go#L29-L37) menyuntikkan akun superuser otomatis dengan password default statis jika database kosong.
  2. **Ketiadaan Rate Limiting pada Login (SEC-AUTH-04):** Endpoint `POST /api/login` rentan brute-force tanpa batas percobaan.
  3. **Ketiadaan Revokasi Token Backend (SEC-AUTH-02):** Token JWT 24 jam tetap aktif di backend setelah pengguna logout di browser.
* **Kontrol Keamanan Positif Terkonfirmasi:** Enkripsi password menggunakan bcrypt cost 14, parameterized queries GORM melindungi dari SQL Injection langsung, dan otorisasi role diverifikasi langsung ke tabel database `users`.

---

## 21. Legacy / Deprecated Areas

1. **Rute Navigasi Legacy:** Halaman `/upload_ijazah` merupakan sisa navigasi lama yang saat ini hanya me-redirect ke `/arsip_ijazah`.
2. **Berkas Salinan Pengembang (11 File):** `uploadSKLSatuanController copy.txt`, `page copy.jsx`, `page copy 2.jsx`, `UploadBatchSKLForm copy.jsx`, `exportLogExcel copy.js`, `arsip_berkas_siswa copy.css`, `docusaurus.config copy.js`, `sidebars copy.js`, `env_copy`, `env copy.local`, `struktur_folder.txt`.
3. **Kolom Legacy Basis Data:** Kolom `wali_walas`, `nama_wali_kelas`, `no_hp`, `nip_niy` pada tabel `wali_kelas` yang ada di dump MySQL namun sudah tidak digunakan di struct GORM.
4. **Arsitektur Antrean Terisolasi:** Seluruh paket `backend/worker` (`batchWorker.go`, `batchFileHandler.go`, `retentionCleaner.go`) dan antrean `RedisBatchJobQueue`.
5. **Driver Penyimpanan Deprecated:** Helper `uploadToDrive.go` dan `uploadToIDCloudHost.go` yang telah diarahkan untuk dihapus/disederhanakan pada masa depan sesuai keputusan Project Owner.

---

## 22. Important Dependencies

* **Prasyarat Mutlak Startup Backend Go (TMB-007):**
  1. MySQL Server aktif (`config.ConnectDB()` $\rightarrow$ panic jika gagal).
  2. Redis Server aktif (`config.ConnectRedisClient()` $\rightarrow$ log peringatan dan dependensi batch progress).
  3. Variabel lingkungan `JWT_SECRET` terdefinisi dan tidak kosong (panic jika kosong).
* **Dependensi Eksekusi OCR Subprocess (TMB-013, TMB-014):**
  1. Python runtime interpreter (dikonfigurasi via `OCR_PYTHON_PATH`).
  2. Library Python: PyMuPDF, Pillow, Pytesseract, pdf2image, opencv-python, numpy.
  3. Biner sistem Tesseract OCR terpasang pada host sistem operasi.
  4. Script entry point [`backend/ocr_engine/main_controller.py`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py) (dikonfigurasi via `OCR_SCRIPT_PATH`).
* **Dependensi Operasional Pencadangan (TMB-023):**
  1. Biner CLI native `mysqldump` dan `mysql` harus tersedia pada sistem PATH untuk menjalankan controller backup/restore.

---

## 23. Things That Must Not Be Forgotten

Konsolidasi formal lengkap seluruh **30 Butir Temuan Krusial (TMB-001 s.d. TMB-030)** hasil validasi Master Phase 19:
* **TMB-001:** DDL dump `arsip_digital_backup.sql` adalah skema baseline historis; backend mengandalkan GORM `AutoMigrate` pada 18 model saat startup tanpa tool migrasi terpisah.
* **TMB-002:** Enkripsi password wajib mempertahankan Bcrypt Cost 14.
* **TMB-003:** Token JWT menggunakan masa berlaku flat 24 jam dan backend Go bersifat stateless tanpa mekanisme blacklist token internal.
* **TMB-004:** Arsitektur otentikasi ganda: Cookie HttpOnly di sisi Next.js BFF diterjemahkan menjadi Bearer JWT ke backend Go.
* **TMB-005:** Hierarki role (`superuser`, `admin`, `guru`, `siswa`) diverifikasi melalui query langsung ke tabel `users` pada setiap request API.
* **TMB-006:** Fungsi `SeedSuperuser()` di `main.go` otomatis membuat akun superuser default dengan kredensial statis hardcoded jika database kosong.
* **TMB-007:** Backend Go mewajibkan ketersediaan koneksi MySQL, Redis, dan `JWT_SECRET` non-kosong saat boot; kegagalan memicu fatal exit.
* **TMB-008:** Port listener server Go di-hardcode ke `:8084` di `main.go:153` tanpa membaca environment variable.
* **TMB-009:** Inisialisasi GORM di `config/db.go` tidak mengonfigurasi batas pool koneksi `sql.DB` (`SetMaxOpenConns`).
* **TMB-010:** Fungsi `backend/helper/unzip.go:23-31` memiliki celah Zip Slip / Arbitrary File Write karena mengekstrak file tanpa validasi batasan direktori tujuan.
* **TMB-011:** Abstraksi penyimpanan multi-provider di kode mendukung Dropbox, Google Drive, dan IDCloudHost mock; Dropbox ditetapkan sebagai default setting dan diarahkan sebagai provider produksi utama oleh Owner.
* **TMB-012:** Backend menyediakan alur CLI OAuth interaktif untuk inisialisasi token Dropbox (`main.go dropbox-oauth`).
* **TMB-013:** Path executable Python dan skrip OCR di-hardcode ke lingkungan Linux `/home/jipau/arsip-digital/...` di `main.go:91` dan `env_copy`.
* **TMB-014:** Arsitektur OCR adalah jembatan subprocess: [`backend/helper/scanOCR.go`](file:///D:/arsip-digital_gemini/backend/helper/scanOCR.go) memanggil entry point [`backend/ocr_engine/main_controller.py`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py) yang mendispatch ke modul-modul di `backend/ocr_engine/modules/`.
* **TMB-015:** Pemrosesan batch ZIP dan ekstraksi OCR saat ini berjalan di dalam goroutine in-process lokal unmanaged (`go func()`).
* **TMB-016:** Seluruh package `backend/worker` dan konstanta antrean `RedisBatchJobQueue` berstatus dead code tanpa pemanggil aktif di server.
* **TMB-017:** Status progres batch disimpan sementara di Redis dengan TTL 1 jam sebelum hasil akhir dicatat permanen ke database.
* **TMB-018:** Kredensial sensitif live (RSA key, Dropbox token, JWT secret, DB pass) tersimpan dalam plaintext di `backend/env_copy`, dan potongan private key dicetak ke stdout saat runtime upload.
* **TMB-019:** Rute Next.js BFF proxy `/api/settings` dan `/api/master/kelas` belum dibuat, memicu HTTP 404 pada antarmuka web.
* **TMB-020:** Terdapat ketidakcocokan segmen URL pada rute permanent delete SKL dan prefix ganda `/api/api/register` pada registrasi admin.
* **TMB-021:** Hapus massal ijazah di UI mengeksekusi perulangan serial HTTP dari browser (`ijazahActionHandler.js`), mem-bypass batch endpoint backend.
* **TMB-022:** Ekspor Excel ijazah diproses via SheetJS di memori klien, mem-bypass proxy backend fiktif.
* **TMB-023:** Controller backup/restore mengeksekusi biner native `mysqldump` dan `mysql` secara langsung via CLI dengan hardcoded user `root` dan tidak membersihkan file dump sementara di `os.TempDir()`.
* **TMB-024:** Halaman frontend `/backup_restore` tidak ada di repositori (Next.js 404 Not Found) meskipun tautan sidebar tersedia.
* **TMB-025:** Menu sidebar Raport Siswa, Surat Menyurat, dan Buku Induk mengarah ke `href="#"` tanpa halaman implementasi.
* **TMB-026:** Terjadi schema drift penamaan tabel log upload antara dump DDL (`log_gagal_upload_*`) dan struct GORM (`log_upload_*`).
* **TMB-027:** Model GORM `berkas_siswa.go` menetapkan `uniqueIndex` pada kolom `induk`, berisiko crash saat AutoMigrate jika ada nomor induk kosong atau ganda.
* **TMB-028:** Tabel `wali_kelas` di dump fisik menyimpan kolom legacy yang sudah tidak terpetakan di model GORM.
* **TMB-029:** Jika penghapusan file di cloud storage gagal pada delete permanen, database tetap menghapus metadata, meninggalkan file yatim di cloud.
* **TMB-030:** Service rollover berkas siswa meng-hardcode penyimpanan ke Dropbox (`if storageKey != "DROPBOX" continue`) dan mengeksekusi I/O cloud di dalam blok transaksi MySQL.

---

## 24. Owner Decisions Required

Konsolidasi formal **9 Keputusan & Arah Kebijakan Project Owner (OWNER-Q-001 s.d. OWNER-Q-009)**:

* **OWNER-Q-001 (Provider Cloud Storage Produksi Final):**
  * *Keputusan:* **Dropbox** ditetapkan sebagai provider cloud storage produksi utama yang dimaksudkan (*intended primary production provider*).
  * *Arah Kebijakan:* Implementasi dan konfigurasi provider lain (Google Drive dan IDCloudHost mock) direncanakan untuk dihapus/disederhanakan pada fase implementasi mendatang. *Catatan audit: Tidak ada penghapusan berkas driver yang dilakukan selama masa audit.*
* **OWNER-Q-002 (Arah Arsitektur Pemrosesan Latar Belakang):**
  * *Keputusan:* Arsitektur jangka panjang diarahkan menggunakan **backend/worker terpisah**, terutama untuk menangani proses upload batch arsip volume besar.
* **OWNER-Q-003 (Peran dan Hak Akses Siswa):**
  * *Keputusan:* Portal mandiri siswa untuk mengakses dan mengunduh ijazah/SKL merupakan **visi produk jangka panjang**; fokus pengembangan saat ini diprioritaskan untuk kebutuhan operasional tata usaha sekolah.
* **OWNER-Q-004 (Cakupan Menu Non-Inti Sidebar):**
  * *Keputusan:* Menu Raport Siswa, Surat Menyurat, dan Buku Induk dikonfirmasi sebagai **cakupan produk masa depan** yang memang direncanakan. Tindakan jangka pendek adalah menyembunyikan tautan placeholder dari antarmuka aktif.
* **OWNER-Q-005 (Bentuk Pengelolaan Master Kelas & Tahun Ajaran):**
  * *Status:* **OPEN DECISION / BELUM FINAL**.
  * *Keputusan Konseptual:* Pengelolaan via UI terpisah bukan kebutuhan utama saat ini; konsep direncanakan untuk diubah atau disederhanakan dengan data kelas/tahun mengikuti data siswa yang diunggah. Bentuk akhir mekanisme pengelolaannya belum diputuskan secara final.
* **OWNER-Q-006 (Mekanisme Backup & Restore Database):**
  * *Status:* **OPEN DECISION / BELUM FINAL**.
  * *Keputusan Konseptual:* Mendukung mekanisme otomatis/sistem (skrip terjadwal) dan kendali manual oleh pengguna yang berwenang (Administrator). Detail antarmuka pengguna di web dan batasan hak akses detail belum diputuskan secara final.
* **OWNER-Q-007 (Kebijakan Registrasi Akun Pengguna):**
  * *Keputusan:* Alur registrasi diarahkan terpusat pada pembuatan akun oleh **Administrator sekolah**. Pendaftaran mandiri secara publik (*public self-registration*) bukan model yang dituju.
* **OWNER-Q-008 (Kebijakan Retensi & Pemusnahan Otomatis):**
  * *Status:* **OPEN DECISION / BELUM FINAL**.
  * *Keputusan Konseptual:* Mendukung retensi manual dan otomatis; otomasi retensi dengan pra-notifikasi sebelum pemusnahan disetujui. Durasi ~30 hari atau 1 semester merupakan kandidat/contoh periode; durasi final dan aturan pengecualian arsip abadi belum diputuskan secara final.
* **OWNER-Q-009 (Cakupan Format OCR Dokumen):**
  * *Status:* **OPEN DECISION / MEMERLUKAN VERIFIKASI TEKNIS LEBIH LANJUT**.
  * *Keputusan Konseptual:* Dukungan OCR multi-jenjang pendidikan (lintas jenjang SD, SMP, SMA, SMK) merupakan target jangka panjang. Kemampuan teknis parsing multi-jenjang pada engine Python aktual ([`backend/ocr_engine/main_controller.py`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py)) masih memerlukan verifikasi dan benchmarking teknis lebih lanjut.

---

## 25. Development Roadmap

Sintesis rencana remediasi sistem bertingkat dari dokumen resmi [`docs/project-map/16-future-roadmap.md`](file:///D:/arsip-digital_gemini/docs/project-map/16-future-roadmap.md):
* **Status Implementasi:** **NOT STARTED / PENDING OWNER AUTHORIZATION** (Seluruh paket di bawah berstatus `ROADMAP CANDIDATE` dan tidak mengotorisasi perubahan kode secara sepihak).

1. **Fase P0: Critical Security & Secret Revocation**  
   * Pencabutan dan rotasi seluruh kredensial terekspos di konsol penyedia (Google Cloud, Dropbox, DB, JWT Secret).  
   * Patch kerentanan Zip Slip pada [`backend/helper/unzip.go`](file:///D:/arsip-digital_gemini/backend/helper/unzip.go) menggunakan `filepath.Clean` dan verifikasi prefix.  
   * Pengetatan middleware CORS di [`backend/middleware/cors.go`](file:///D:/arsip-digital_gemini/backend/middleware/cors.go) dengan menghapus reflection dan menerapkan trusted origin whitelist.  
   * Penghapusan seed akun superuser hardcoded otomatis di `main.go`.  
   * Penerapan rate limiting pada endpoint login untuk mitigasi brute-force.
2. **Fase P1: Runtime Stability, Configuration & Storage Unification**  
   * Dinamisasi port binding server Go melalui pembacaan variabel lingkungan `PORT`.  
   * Konfigurasi batas pool koneksi MySQL `sql.DB` di `backend/config/db.go`.  
   * Parameterisasi path binary Python OCR via environment variable.  
   * Pemantapan Dropbox sebagai provider tunggal; isolasi driver Google Drive dan IDCloudHost mock untuk dihapus pada fase implementasi.  
   * Mitigasi file yatim di cloud dengan memverifikasi penghapusan cloud sebelum penghapusan record database.  
   * Pembersihan 11 berkas salinan peninggalan pengembang (`*.copy.*`).
3. **Fase P2: Database Integrity & GORM Model Normalization**  
   * Rekonsiliasi penamaan tabel log upload (`log_gagal_upload_*` vs `log_upload_*`).  
   * Penyelarasan indeks kolom `induk` pada model `berkas_siswa.go`.  
   * Pembersihan kolom legacy pada tabel `wali_kelas`.  
   * Transisi bertahap ke migration tooling terkelola (skrip migrasi berurutan).
4. **Fase P2: API Contract Alignment & BFF Proxy Completion**  
   * Pembuatan proxy Next.js BFF `/api/settings` dan kelengkapan method `/api/master/tahun`.  
   * Koreksi route mismatch hapus permanen SKL dan penghapusan prefix ganda `/api/api/register`.  
   * Migrasi aksi hapus massal client-side di UI ke endpoint batch atomik backend.
5. **Fase P3: Decoupled Background Worker & Queue Architecture**  
   * Pemisahan pemrosesan batch ZIP dan OCR dari HTTP server utama ke antrean Redis persisten.  
   * Reaktivasi dan modularisasi paket `backend/worker` terpisah dengan status tracking job yang tangguh.
6. **Fase P3: Operational Reliability, Backup & Health Probes**  
   * Implementasi liveness/readiness probe (`/healthz`, `/ready`) dan OS signal graceful shutdown.  
   * Pembenahan backup/restore (antarmuka admin terproteksi, pembersihan otomatis berkas dump di `os.TempDir()`).
7. **Fase P4: Data Retention & Automated Lifecycle Management**  
   * Pembangunan scheduler auto-purge terkelola dipadukan dengan alur notifikasi peringatan pra-retensi.
8. **Fase P4: UX Alignment & Master Data Simplification**  
   * Menyembunyikan tautan placeholder non-aktif di sidebar navigasi.  
   * Redesain penyederhanaan tata kelola data kelas/tahun ajaran mengikuti unggahan data siswa.  
   * Pemulihan kartu statistik dashboard pada `/home` dan penyediaan API master jabatan guru.
9. **Fase P5: Strategic Product Evolution (Long-Term Scope)**  
   * Pengembangan portal mandiri siswa untuk download ijazah/SKL berotentikasi mandiri.  
   * Benchmarking dan ekspansi template engine OCR untuk blangko lintas jenjang pendidikan.  
   * Pengembangan modul lanjutan Raport Siswa, Surat Menyurat, dan Buku Induk.

---

## 26. Repository Navigation Guide

Panduan navigasi praktis bagi software engineer untuk menelusuri repositori:

```
D:\arsip-digital_gemini/
├── frontend/                                   # Lapisan Klien & BFF Next.js 15
│   ├── src/app/(dashboard)/                    # Halaman-halaman antarmuka pengguna aktif
│   │   ├── arsip_ijazah/                       # Modul utama arsip ijazah (CRUD, modal upload, trash)
│   │   ├── arsip_skl/                          # Modul arsip SKL (listing, upload batch)
│   │   ├── berkas_siswa/                       # Modul berkas operasional siswa & modal rollover
│   │   ├── master_siswa/                       # Data pokok siswa & import spreadsheet
│   │   ├── users/                              # Manajemen akun staf dan role
│   │   └── home/                               # Dashboard metrik & profil pengguna
│   ├── src/app/api/                            # 73 Route Handler Next.js BFF API Proxy
│   │   ├── auth/                               # Proxy login, logout, sesi
│   │   ├── ijazah/                             # Proxy CRUD, upload batch, export ijazah
│   │   ├── skl/                                # Proxy CRUD, upload batch SKL
│   │   └── berkas-siswa/                       # Proxy berkas siswa & rollover
│   ├── src/context/                            # Global Context Providers (User, Upload, Sidebar)
│   └── src/utils/                              # Utilitas komunikasi API client (config.js, exportExcel.js)
│
├── backend/                                    # Lapisan Server API Go/Gin (:8084)
│   ├── main.go                                 # Server bootstrap, AutoMigrate 18 model, seed superuser
│   ├── routes/
│   │   ├── routes.go                           # Registrasi rute publik (login)
│   │   └── authRoutes.go                       # Registrasi rute terproteksi JWT & role zones
│   ├── middleware/                             # Auth JWT, Role Checker, CORS
│   ├── controllers/                            # HTTP Handlers per domain logika bisnis
│   │   ├── arsip_ijazahs/                      # Kontroler upload satuan/batch, update, delete, trash ijazah
│   │   ├── arsip_skls/                         # Kontroler upload satuan/batch, update, delete SKL
│   │   ├── berkas_siswa/                       # Kontroler berkas aktif, arsip, trash, dan rollover
│   │   └── backupController.go                 # Kontroler download dump & restore database native CLI
│   ├── models/                                 # 18 Model Struct GORM (arsip_ijazahs.go, skl.go, dll)
│   ├── services/                               # Logika transaksi domain (berkas_siswa_rollover.go)
│   ├── helper/                                 # Utilitas sistem & storage dispatch
│   │   ├── scanOCR.go                          # Jembatan subprocess Go ke Python OCR engine
│   │   ├── uploadToDropbox.go                  # Helper integrasi Dropbox API aktif
│   │   ├── uploadToDrive.go                    # Helper Google Drive (deprecated)
│   │   ├── uploadToIDCloudHost.go              # Helper IDCloudHost S3 mock (deprecated)
│   │   └── unzip.go                            # Utilitas ekstraksi arsip ZIP (lokasi celah Zip Slip)
│   ├── ocr_engine/                             # Mesin Subprocess Python OCR
│   │   ├── main_controller.py                  # Python Entry Point aktual & dispatcher jenjang
│   │   ├── utils.py                            # Ekstraksi teks PyMuPDF & preprocessing Pytesseract
│   │   └── modules/                            # Modul parser regex (scan_ocr_ma, scan_ocr_mts, dll)
│   └── worker/                                 # Paket daemon worker terisolasi (dead code saat ini)
│
├── docs/project-map/                           # Dokumen Resmi Master Project Audit (Phase 0 s.d. 22)
│   ├── AUDIT_PROGRESS.md                       # Buku log checkpoint resmi audit
│   ├── 01-project-history.md                   # Sejarah rekonstruksi evolusi sistem
│   ├── 14-technical-debt.md                    # Inventarisasi 28 butir hutang teknis
│   ├── 15-security-review.md                   # Laporan audit postur keamanan sistem
│   ├── 16-future-roadmap.md                    # Rencana remediasi dan roadmap pengembangan P0–P5
│   └── 17-master-project-map.md                # Dokumen Master Project Map ini
│
├── arsip_digital_backup.sql                    # Dump fisik MySQL 8.0 snapshot 21 Desember 2025
└── backup.sh                                   # Skrip rsync cadangan WSL host
```

---

## 27. Evidence / Traceability

> [!NOTE]
> **STATUS KETERTELUSURAN:** Bukti-bukti hulu (*upstream traceability*) yang terdaftar di bawah ini didasarkan pada hasil audit kode sumber statis Phase 0–21. Pelaksanaan audit formal **Master Phase 23 — Traceability** masih berstatus tertunda (*pending*) dan akan memetakan matriks bukti secara exhaustif pada fase berikutnya.

| Komponen / Klaim Sistem | Sumber Berkas Repositori | Keterangan & Nomor Baris Bukti | Status Bukti |
|---|---|---|:---:|
| **Identitas Proyek** | [`backend/go.mod:1`](file:///D:/arsip-digital_gemini/backend/go.mod#L1), [`backup.sh:28`](file:///D:/arsip-digital_gemini/backup.sh#L28) | Modul `arsip-digital/backend`; rsync `--exclude '.git'`. | `CONFIRMED` |
| **Versi Runtime** | [`frontend/package.json:12`](file:///D:/arsip-digital_gemini/frontend/package.json#L12), [`backend/go.mod:3`](file:///D:/arsip-digital_gemini/backend/go.mod#L3) | Next.js 15.5.2, React 19.1.0, Go 1.24.0. | `CONFIRMED` |
| **Enkripsi Bcrypt Cost 14** | [`backend/controllers/authController.go:61`](file:///D:/arsip-digital_gemini/backend/controllers/authController.go#L61) | `bcrypt.GenerateFromPassword(..., 14)`. | `CONFIRMED` |
| **JWT Stateless 24 Jam** | [`backend/controllers/authController.go:161`](file:///D:/arsip-digital_gemini/backend/controllers/authController.go#L161) | Token expiry disetel `time.Now().Add(time.Hour * 24)`. | `CONFIRMED` |
| **AutoMigrate 18 Model** | [`backend/main.go:101-120`](file:///D:/arsip-digital_gemini/backend/main.go#L101-L120) | `config.DB.AutoMigrate(allModels...)`. | `CONFIRMED` |
| **Snapshot 17 Tabel** | [`arsip_digital_backup.sql:20-628`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L20) | Dump MySQL 8.0 snapshot 21 Desember 2025. | `CONFIRMED` |
| **Celah Zip Slip** | [`backend/helper/unzip.go:23-31`](file:///D:/arsip-digital_gemini/backend/helper/unzip.go#L23-L31) | Ekstraksi tanpa pembersihan path `filepath.Clean`. | `CONFIRMED` |
| **Paparan Kredensial** | [`backend/env_copy:6-14`](file:///D:/arsip-digital_gemini/backend/env_copy#L6), [`uploadToDrive.go:74-80`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L74-L80) | Plaintext RSA private key, refresh token, pencetakan stdout. | `CONFIRMED` |
| **CORS Dynamic Reflection** | [`backend/middleware/cors.go:16-23`](file:///D:/arsip-digital_gemini/backend/middleware/cors.go#L16-L23) | Pantulan header origin sembarang + credentials true. | `CONFIRMED` |
| **Superuser Default Seed** | [`backend/main.go:29-37`](file:///D:/arsip-digital_gemini/backend/main.go#L29-L37) | `SeedSuperuser()` otomatis dengan password statis hardcoded. | `CONFIRMED` |
| **Go-Python OCR Bridge** | [`backend/helper/scanOCR.go:34-40`](file:///D:/arsip-digital_gemini/backend/helper/scanOCR.go#L34-L40) | `exec.Command(pythonPath, ocrScriptPath, filePath)`. | `CONFIRMED` |
| **Entry Point OCR Aktual** | [`backend/ocr_engine/main_controller.py:78`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py#L78) | Fungsi `main()` Python menerima path file dan mendispatch. | `CONFIRMED` |
| **Modul Parser OCR** | [`backend/ocr_engine/modules/`](file:///D:/arsip-digital_gemini/backend/ocr_engine/modules/) | Modul `scan_ocr_ma.py`, `scan_ocr_mts.py`, dll. | `CONFIRMED` |
| **Status Berkas scanOcr.py** | Pencarian repositori menyeluruh | Berkas fisik `scanOcr.py` tidak ditemukan pada repositori saat ini. | `NOT FOUND` |
| **Riwayat Rename scanOcr.py** | Konsultasi Project Owner (Batch 25A-1) | Berkas masa lalu pra-modularisasi di-rename ke modul modules/. | `OWNER CONTEXT` |
| **Komit Git Riwayat Rename** | Pemeriksaan VCS repositori lokal | Metadata Git tidak tersedia; riwayat commit tidak dapat dipastikan. | `CANNOT BE DETERMINED` |
| **Dropbox Provider Utama** | Keputusan Owner Phase 20 (Batch 22B) | Dropbox ditetapkan sebagai intended primary production provider. | `OWNER DECISION` |
| **Arah Arsitektur Worker** | Keputusan Owner Phase 20 (Batch 22) | Arah jangka panjang worker terpisah untuk batch upload. | `OWNER DECISION` |
| **Durasi Retensi Definitif** | Keputusan Owner Phase 20 (Batch 22) | Periode ~30 hari/1 semester adalah contoh; durasi final belum ada. | `OPEN DECISION` |
| **Mekanisme UI Kelas/Tahun** | Keputusan Owner Phase 20 (Batch 22) | Konsep disederhanakan mengikuti siswa; bentuk final belum ada. | `OPEN DECISION` |
| **Detail UI/Hak Akses Backup** | Keputusan Owner Phase 20 (Batch 22) | Mendukung otomasi & manual; detail UI & hak akses belum final. | `OPEN DECISION` |
| **Verifikasi OCR Multi-Jenjang**| Keputusan Owner Phase 20 (Batch 22) | Evaluasi teknis kemampuan multi-jenjang scanOCR belum final. | `OPEN DECISION` |

---

## 28. Audit Completion Status

* **Status Keseluruhan Master Audit:** **REMEDIATED & COMPLETED (Batch 11 — 15)**
* **Rekapitulasi Milestone Audit & Engineering Remediation:**
  * Master Phase 0 s.d. 16: `COMPLETED` (Pemetaan modul, API, database, storage, integrasi, hutang teknis, keamanan, dan runbook operasional).
  * Master Phase 17: `COMPLETED` (Rekonstruksi sejarah evolusi proyek di `01-project-history.md`).
  * Master Phase 18: `COMPLETED (Model C)` (Rekonstruksi tujuan sistem arsip digital sekolah).
  * Master Phase 19: `COMPLETED (Model C)` (Validasi 30 butir temuan krusial *Things That Must Not Be Forgotten*).
  * Master Phase 20: `COMPLETED (Model C)` (Konsolidasi 9 keputusan dan arah kebijakan Project Owner).
  * Master Phase 21: `COMPLETED` (Penyusunan dokumen resmi `16-future-roadmap.md`).
  * Master Phase 22: `DOCUMENTED IN THIS MASTER PROJECT MAP` (Dokumen ini merangkum seluruh peta proyek ke dalam 28 bab wajib).
  * **Batch 11 (DONE):** Auto-seeding Master Kelas & Tahun Ajaran transaksional dari unggahan Berkas Siswa; normalisasi relasi foreign key `kelas_id`.
  * **Batch 12 (DONE):** Halaman Pengaturan Master Data (`/settings/master`) 3 tab (Tahun Ajaran, Kelas+Wali, Statistik); perbaikan API-001 (Register double prefix) & API-005 (SKL Delete Permanent path); aktivasi Trash SKL (API-010); penguncian CORS Whitelist ketat.
  * **Batch 13 (DONE):** Sanitasi driver MySQL migration `0009_fix_enum.go` (pemisahan statement prepare/execute & pengecekan constraint duplikat).
  * **Batch 14 (DONE):** Dashboard Statistik Arsip (`/dashboard` & `/home`) dengan agregasi endpoint `GET /api/dashboard/stats`, grafik Recharts (Donut Ijazah/SKL, Bar Kelengkapan, Trend Upload 7 Hari, Alert Kelas Tanpa Wali), serta Ekspor Excelize server-side format `.xlsx`.
  * **Batch 15 (DONE):** Rate Limiter `SEC-RATE-01` (Login 5/m/IP, Global API 60/m/IP, respon 429), Sistem Audit Trail `TD-AUDIT-01`/`SEC-AUDIT-01` (model `AuditLog`, async goroutine + `recover()`, controller, proxy BFF, dan viewer `/settings/audit`), Security Status Card, serta pembuatan Root `README.md`.
* **Hasil Verifikasi Kualitas Sistem (Quality Gates):**
  * Backend Go: `go vet ./...` ➡️ **PASS** (0 warning). Server running `:8084` clean.
  * Frontend Next.js: `npm run build` ➡️ **PASS** (64 pages static/dynamic compiled successfully, 0 error).
* **Kepatuhan Tata Kelola Retensi:** Berkas `backend/env_copy`, `frontend/env copy.local`, `api_backup_old`, dan pola `*copy*` tetap **dipertahankan (RETAINED PER OWNER)** sebagai baseline komparasi historis.
