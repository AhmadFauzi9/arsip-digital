# Project History & Evolution

**Master Audit Phase:** Master Phase 17 — Project History / Evolution  
**Authoritative Plan:** [`# MASTER PROJECT AUDIT & MAPPING 2.txt`](file:///D:/arsip-digital_gemini/%23%20MASTER%20PROJECT%20AUDIT%20&%20MAPPING%202.txt) (Lines 1030–1068)  
**Target Repository:** `D:\arsip-digital_gemini`  
**Audit Governance Mode:** `STRICT READ-ONLY` (Analisis Statis & Rekonstruksi Bukti Repositori)  
**Tingkat Kepastian Bukti:** Menggunakan klasifikasi baku `TERKONFIRMASI`, `TERINDIKASI`, `BELUM DAPAT DIPASTIKAN`, dan `TIDAK DITEMUKAN`.

---

## 1. Scope & Evidence Basis

Dokumen ini merekonstruksi sejarah perkembangan, evolusi arsitektur, dinamika skema database, transisi dependensi, serta jejak artefak masa lalu dari proyek **Arsip Digital**. Rekonstruksi dilakukan secara independen tanpa bergantung pada asumsi pengembang, narasi motivasi subjektif, ataupun spekulasi niat tanpa dasar kode.

### Sumber Bukti Primer (*Evidence Sources*):
1. **Artefak Skrip Shell & Utilitas Operasional:**
   - [`backup.sh`](file:///D:/arsip-digital_gemini/backup.sh): Skrip pencadangan rsync WSL yang mendefinisikan direktori kerja asal dan pengecualian direktori.
   - [`setup_venv.sh`](file:///D:/arsip-digital_gemini/setup_venv.sh): Skrip inisialisasi lingkungan virtual Python, dependensi sistem OCR, dan regenerasi berkas konfigurasi.
   - [`collect_scripts.sh`](file:///D:/arsip-digital_gemini/collect_scripts.sh): Skrip agregasi kode sumber ke dalam berkas teks tunggal.
   - [`struktur_folder.txt`](file:///D:/arsip-digital_gemini/struktur_folder.txt): Hasil dump struktur pohon direktori proyek (318 berkas, 186 direktori).
2. **Artefak Database & Snapshot SQL:**
   - [`arsip_digital_backup.sql`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql): Dump fisik MySQL 8.0.44 tertanggal 21 Desember 2025 yang memuat DDL 17 tabel serta data historis dengan stempel waktu riil (Agustus 2025 hingga Desember 2025).
3. **Konfigurasi Git & Pengabaian Berkas (*Gitignore Files*):**
   - [`.gitignore`](file:///D:/arsip-digital_gemini/.gitignore), [`backend/.gitignore`](file:///D:/arsip-digital_gemini/backend/.gitignore), [`frontend/.gitignore`](file:///D:/arsip-digital_gemini/frontend/.gitignore), dan [`documentation/.gitignore`](file:///D:/arsip-digital_gemini/documentation/.gitignore).
4. **Dokumentasi Hidup Masa Lalu (*Historical Living Documentation*):**
   - Repositori Docusaurus pada folder [`documentation/`](file:///D:/arsip-digital_gemini/documentation), khususnya [`documentation/docs/Arsip-Digital/master_protocol_documentation.md`](file:///D:/arsip-digital_gemini/documentation/docs/Arsip-Digital/master_protocol_documentation.md) (Protokol Versi 2.0 tertanggal 22 Desember 2025) dan [`documentation/docs/Arsip-Digital/struktur_folder_dokumentasi.txt`](file:///D:/arsip-digital_gemini/documentation/docs/Arsip-Digital/struktur_folder_dokumentasi.txt).
5. **Artefak Transisional, Berkas Salinan (*Copy*), & Komentar Sumber Kode:**
   - Berkas cadangan penamaan OS (`*copy*`, `.txt` pengganti `.jsx`/`.go`), komentar pemeliharaan backward-compatibility, serta paket backend yang tidak terhubung ke rantai eksekusi aktif ([`backend/worker`](file:///D:/arsip-digital_gemini/backend/worker)).
6. **Manifest Dependensi:**
   - [`backend/go.mod`](file:///D:/arsip-digital_gemini/backend/go.mod), [`frontend/package.json`](file:///D:/arsip-digital_gemini/frontend/package.json), [`frontend/package-lock.json`](file:///D:/arsip-digital_gemini/frontend/package-lock.json), [`requirements.txt`](file:///D:/arsip-digital_gemini/requirements.txt), dan [`backend/ocr_engine/requirements.txt`](file:///D:/arsip-digital_gemini/backend/ocr_engine/requirements.txt).

---

## 2. Historical Evidence Availability

| Dimensi Bukti Sejarah | Ketersediaan di Repositori | Kategori Bukti | Deskripsi Temuan Faktual |
|---|---|---|---|
| **Direktori `.git`** | **TIDAK TERSEDIA** | `TIDAK DITEMUKAN` | Direktori `.git` tidak ditemukan pada root repositori maupun di seluruh tingkat subdirektori. Riwayat commit, nama committer, pesan commit, tag, dan branch tidak tersedia dalam scope checkout lokal ini. |
| **Penyebab Ketiadaan Git** | **TERSEDIA (Tersurat di Kode)** | `TERKONFIRMASI` | Berkas [`backup.sh:28`](file:///D:/arsip-digital_gemini/backup.sh#L28) memuat perintah rsync dengan parameter `--exclude '.git' ./ "$TARGET_DIR"`. Pencadangan dari host WSL ke direktori target (`/mnt/d/arsip-digital-backup`) memang secara eksplisit mengesampingkan folder metadata git. |
| **Changelog / Release Notes** | **TIDAK TERSEDIA** | `TIDAK DITEMUKAN` | Berkas `CHANGELOG.md`, `HISTORY.md`, atau `RELEASE_NOTES.md` tidak ditemukan di root, backend, frontend, maupun documentation. |
| **README Historis** | **PARSIAL (Default Boilerplate)** | `TERKONFIRMASI` | Tidak ada `README.md` pada root repositori maupun folder `backend/`. Berkas [`frontend/README.md`](file:///D:/arsip-digital_gemini/frontend/README.md) dan [`documentation/README.md`](file:///D:/arsip-digital_gemini/documentation/README.md) hanya memuat teks bawaan generator (`create-next-app` dan `Docusaurus`). |
| **Migration Tooling** | **TIDAK TERSEDIA** | `TIDAK DITEMUKAN` | Tidak ditemukan skrip migrasi berurutan (`001_init.sql`, Goose, Golang-Migrate, Flyway, dll). Migrasi skema berjalan otomatis saat runtime melalui GORM `AutoMigrate`. |
| **Snapshot Backup Database** | **TERSEDIA LENGKAP** | `TERKONFIRMASI` | Berkas [`arsip_digital_backup.sql`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql) berisi snapshot DDL lengkap dan rekaman data riil dari 17 tabel MySQL dengan stempel waktu eksekusi dump `2025-12-21 17:07:39`. |
| **Bukti Penggandaan / Salinan (*Copy*)** | **TERSEDIA (11 Berkas)** | `TERKONFIRMASI` | Ditemukan 11 artefak berkas duplikat yang mencerminkan fase draf/cadangan pengembang sebelum modifikasi kode dilakukan. |
| **Dokumentasi Hidup Arsitektur** | **TERSEDIA (Docusaurus Snapshot)** | `TERKONFIRMASI` | Berkas [`master_protocol_documentation.md`](file:///D:/arsip-digital_gemini/documentation/docs/Arsip-Digital/master_protocol_documentation.md) mendokumentasikan protokol penulisan teknis AI Gemini Versi 2.0 tertanggal 22 Desember 2025. |

---

## 3. Reconstructed Project Evolution

Berdasarkan rekaman data fisik pada tabel database MySQL ([`arsip_digital_backup.sql`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql)), catatan protokol dokumentasi, skrip otomatisasi lingkungan, dan struktur kode, evolusi proyek direkonstruksi ke dalam linimasa kronologis berikut:

```mermaid
flowchart TD
    A["Agustus 2025<br/>Inisiasi Database & User Pertama<br/>(User 'jipau' role admin)"] --> B["Oktober 2025<br/>Konfigurasi Storage & Master Data<br/>(Default Dropbox, Master Kelas, Master Tahun)"]
    B --> C["Awal Desember 2025<br/>Fokus Arsip Ijazah<br/>(Upload Ijazah Halaman Terpisah, OCR MA/MTS)"]
    C --> D["Pertengahan Desember 2025<br/>Ekspansi SKL & Berkas Siswa<br/>(Modul SKL, Berkas Siswa Kelas 7-D, Rollover)"]
    D --> E["21 Desember 2025<br/>Seeding Multi-Role & Dump Database<br/>(Superuser, Guru, mysqldump Ubuntu 24.04)"]
    E --> F["22 Desember 2025<br/>Living Documentation Protocol v2.0<br/>(Docusaurus Docs & Protokol AI Gemini)"]
    F --> G["14 Januari 2026<br/>Transfer Repositori ke Host Lokal<br/>(Filesystem Extracted to D:\arsip-digital_gemini)"]
    G --> H["September 2026<br/>Pelaksanaan Master Audit Proyek<br/>(Project Mapping, Security, Runbook, Evolution)"]
```

### Rincian Fase Evolusi Berdasarkan Bukti:

### Tahap 1: Inisiasi Fondasi & Autentikasi Inti (Agustus 2025)
- **Bukti Database:** Rekor pertama pada tabel `users` dibuat pada `2025-08-02 08:37:51.349` dengan username `jipau`, role `admin`, dan hash password bcrypt cost 14 ([`arsip_digital_backup.sql:577`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L577)).
- **Struktur Awal:** Fondasi server Go Gin dengan autentikasi berbasis JWT, middleware autentikasi, dan model pengguna dasar.

### Tahap 2: Pembentukan Master Data & Konfigurasi Penyimpanan (Oktober 2025)
- **Bukti Database:**
  - `2025-10-13 22:05:56.670`: Tabel `settings` diinisialisasi dengan konfigurasi pertama: `storage_type = 'DROPBOX'` ([`arsip_digital_backup.sql:468`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L468)).
  - `2025-10-19 s.d. 2025-10-20`: Pemasukan data awal pada tabel `master_kelas` (`XII IIS 1`, `XII MIPA 3`, `9A`) dan tabel `master_tahuns` (`2023-2024`, `2024-2025`, `2025-2026`) ([`arsip_digital_backup.sql:409, 438`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L409)).
- **Evolusi Modul:** Pengelolaan ruang kelas dan tahun ajaran mulai dipisahkan ke dalam tabel master tersendiri untuk mendukung filter arsip.

### Tahap 3: Implementasi Modul Utama Arsip Ijazah & OCR Awal (Awal Desember 2025)
- **Bukti Database:** Tabel `arsip_ijazahs` mulai menerima rekor dokumen kelulusan siswa sejak `2025-12-05 21:27:46` hingga `2025-12-19` ([`arsip_digital_backup.sql:57`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L57)).
- **Bukti Alur UI:** Pada awalnya, pengunggahan ijazah merupakan halaman navigasi mandiri (`/upload_ijazah`). Dokumen Docusaurus snapshot (`struktur_folder_dokumentasi.txt`) pada era ini hanya mencatat halaman `arsip_ijazah`, `home`, dan `upload_ijazah`.
- **Evolusi OCR:** Engine Python awal hanya menangani ekstraksi ijazah dengan modul madrasah/sekolah (`scan_ocr_ma`, `scan_ocr_mts`, `scan_ocr_sma`). Output fungsi OCR pada mulanya di-hardcode ke tipe `"IJAZAH"` ([`main_controller.py:61`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py#L61)).

### Tahap 4: Ekspansi Fitur SKL, Berkas Siswa, & Penataan UI (Pertengahan Desember 2025)
- **Bukti Database:**
  - `2025-12-15 16:52 s.d. 2025-12-19`: Data pertama tabel `skls` mulai diproses dan disimpan via Dropbox ([`arsip_digital_backup.sql:545`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L545)).
  - `2025-12-19 09:10:29`: Pemasukan massal data berkas siswa aktif kelas 7-D pada tabel `berkas_siswas` ([`arsip_digital_backup.sql:108`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L108)).
- **Perubahan Rute & Alur Unggah (TERKONFIRMASI):**
  - Halaman mandiri `/upload_ijazah` diubah menjadi rute pengalihan (*redirect*) ke `/arsip_ijazah`. Formulir unggah dipindahkan menjadi modal dialog di toolbar Arsip Ijazah ([`upload_ijazah/page.jsx:3-5`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/upload_ijazah/page.jsx#L3-L5)).
  - Modul SKL dibuat dengan mengadaptasi modul Ijazah (terbukti dari sisa kelas CSS `.upload-ijazah` di halaman `upload_skl/page.jsx`).
  - Penambahan modul ekstraksi OCR khusus SKL MTs ([`scan_ocr_skl_mts.py`](file:///D:/arsip-digital_gemini/backend/ocr_engine/modules/scan_ocr_skl_mts.py)) dan penghapusan hardcoded jenis dokumen pada controller OCR.
- **Implementasi Toolbar Tab Berkas Siswa:** Penambahan utilitas penanganan berkas berdasarkan tab ([`berkasSiswaActionHandler.js:657`](file:///D:/arsip-digital_gemini/frontend/src/utils/berkasSiswaActionHandler.js#L657)).

### Tahap 5: Multi-Role Testing, Seeding Otomatis, & Finalisasi Snapshot (21–22 Desember 2025)
- **Bukti Database:**
  - `2025-12-21 05:42:50`: Pembuatan akun `superuser` (`superuser@admin.com`) via fungsi otomatis `SeedSuperuser()` di [`main.go:20`](file:///D:/arsip-digital_gemini/backend/main.go#L20).
  - `2025-12-21 05:52:49`: Pembuatan akun `guru` (`guru@gmail.com`).
  - `2025-12-21 17:07:39`: Eksekusi pencadangan database native `mysqldump` pada Ubuntu 24.04 LTS menghasilkan berkas `arsip_digital_backup.sql`.
- **Bukti Dokumentasi:** Pembaruan Living Documentation Master Protocol v2.0 tertanggal 22 Desember 2025 ([`master_protocol_documentation.md:9`](file:///D:/arsip-digital_gemini/documentation/docs/Arsip-Digital/master_protocol_documentation.md#L9)).

### Tahap 6: Migrasi Lingkungan Host & Status Audit Saat Ini (Januari – September 2026)
- **Stempel Waktu Filesystem:** Seluruh berkas hasil backup disalin/diekstrak ke host Windows (`D:\arsip-digital_gemini`) pada 14 Januari 2026.
- **Periode Audit Master:** September 2026, repositori menjalani audit komprehensif 23 fase Master Plan tanpa mutasi kode sumber.

---

## 4. Architecture / Structure Evolution

Berdasarkan perbandingan antara snapshot masa lalu (`struktur_folder_dokumentasi.txt`, `setup_venv.sh`, `struktur_folder.txt`) dan kondisi repositori saat ini, evolusi arsitektur terbukti mengalami pergeseran struktural berikut:

### 4.1. Perubahan Navigasi: Halaman Mandiri Menjadi Modal Dialog
- **Keadaan Awal:** Fitur unggah ijazah beroperasi pada halaman mandiri `/upload_ijazah` dengan rute URL `src/app/upload-ijazah/` (kebab-case).
- **Keadaan Transisi:** Komentar pada [`upload_ijazah/page.jsx:3-5`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/upload_ijazah/page.jsx#L3-L5) membuktikan pemindahan UI ke dalam modal toolbar Arsip Ijazah (`uploadIjazahFormModal.jsx`), mempertahankan berkas lama murni untuk *backward-compatibility*.
- **Keadaan Terkini:** Pengguna mengunggah berkas ijazah langsung dari dalam halaman tabel `/arsip_ijazah`.

### 4.2. Arsitektur Pemrosesan Latar Belakang: Pemisahan Paket Worker vs Goroutine In-Process
- **Keberadaan Paket Worker Terisolasi:** Ditemukan paket [`backend/worker`](file:///D:/arsip-digital_gemini/backend/worker) yang memuat implementasi `batchWorker.go`, `batchFileHandler.go`, dan `retentionCleaner.go`.
- **Bukti Diskoneksi Arsitektur (TERKONFIRMASI):** Paket `backend/worker` **tidak pernah diimpor ataupun dipanggil** di seluruh berkas controller, rute, maupun `main.go`.
- **Realitas Eksekusi Aktif:** Pemrosesan batch unggah ijazah dan SKL secara nyata diimplementasikan menggunakan goroutine *in-process unmanaged* langsung di dalam controller (`uploadBatchIjazahController.go` dan `uploadBatchSKLController.go`), dengan pembaruan status berkala ke Redis dan pencatatan permanen ke MySQL.
- **Kesimpulan Evolusi:** Paket `backend/worker` merupakan arsitektur eksperimental/prototipe latar belakang atau rancangan pembersihan retensi yang belum pernah diintegrasikan ke alur runtime utama.

### 4.3. Restrukturisasi Struktur Rute Frontend (Next.js App Router)
- Bukti komentar berkas pada baris pertama berbagai komponen (misal: `// FILE: src/app/skl/page.jsx` pada [`arsip_skl/page.jsx:1`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/arsip_skl/page.jsx#L1)) membuktikan bahwa struktur rute frontend awalnya berada langsung di bawah `src/app/`, sebelum dikelompokkan ke dalam Route Groups `(auth)` dan `(dashboard)` untuk sentralisasi tata letak (*layout sharing*).

---

## 5. Technology / Dependency Evolution

### 5.1. Evolusi Lingkungan Virtual Python & Dependensi OCR
- **Migrasi Nama Virtualenv (TERKONFIRMASI):** Berkas [`setup_venv.sh:23-32`](file:///D:/arsip-digital_gemini/setup_venv.sh#L23-L32) memuat catatan perbaikan eksplisit: `# UBAH DISINI: Tambahkan titik didepan venv`, `# UBAH DISINI: Menggunakan .venv`. Lingkungan virtual Python diubah dari folder `venv/` menjadi folder tersembunyi `.venv/` guna menyelesaikan konflik pengabaian git dan error runtime 408.
- **Evolusi Pustaka OCR:**
  - Tahap Awal: Berkas [`setup_venv.sh:45-52`](file:///D:/arsip-digital_gemini/setup_venv.sh#L45-L52) dan [`backend/ocr_engine/requirements.txt`](file:///D:/arsip-digital_gemini/backend/ocr_engine/requirements.txt) mencatat 6 dependensi dasar: `pillow`, `pytesseract`, `pdf2image`, `packaging`, `PyMuPDF`, dan `opencv-python`.
  - Tahap Lanjutan: Berkas root [`requirements.txt`](file:///D:/arsip-digital_gemini/requirements.txt) membekukan 58 paket Python, menambahkan `easyocr 1.7.2`, `torch 2.9.1`, dan dependensi komputasi CUDA Nvidia. Meskipun dependensi tersebut terpasang di venv host, mesin inferensi aktif di [`main_controller.py`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py) tetap mengandalkan ekstraksi berbasis teks PyMuPDF (`fitz`) dan regex.

### 5.2. Evolusi Storage Provider
- **Penyedia Awal (TERKONFIRMASI):** Berdasarkan nilai bawaan tabel DDL (`DEFAULT 'dropbox'` pada `arsip_ijazahs` baris 43) dan rekor awal tabel `settings` (Oktober 2025), penyimpanan cloud utama yang diaktifkan pertama kali adalah **Dropbox**.
- **Penambahan Multi-Provider:** Backend Go memperluas fungsi penyimpanan dengan menambahkan abstraksi `storageHandler.go` yang mendukung **Google Drive** (`uploadToDrive.go`) dan **IDCloudHost** (`idCloudHost.go`).
- **Status IDCloudHost:** Implementasi IDCloudHost terbukti merupakan simulasi lokal (*local disk mock*) ke folder `/tmp/upload_idcloudhost/` dan bukan integrasi S3 cloud nyata.

---

## 6. Database / Schema Evolution

### 6.1. Skema Fisik vs Model GORM (Schema Drift Historis)
Perbandingan antara DDL [`arsip_digital_backup.sql`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql) dan definisi GORM [`backend/models`](file:///D:/arsip-digital_gemini/backend/models) membuktikan terjadinya evolusi skema yang belum termigrasi secara permanen di basis data cadangan:

1. **Perubahan Nama Tabel Log Upload (TERKONFIRMASI):**
   - Nama Tabel di Backup SQL: `log_gagal_upload_file_ijazahs` dan `log_gagal_upload_file_skls` ([`arsip_digital_backup.sql:181, 214`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L181)).
   - Nama Tabel di Model GORM Terkini: `log_upload_file_ijazahs` dan `log_upload_file_skls` ([`log_upload_file_ijazah.go`](file:///D:/arsip-digital_gemini/backend/models/log_upload_file_ijazah.go)).
   - *Indikasi:* Terjadi perluasan fungsi log dari yang semula hanya mencatat berkas "gagal" menjadi pencatat seluruh riwayat upload berkas satuan.
2. **Entitas Model Turunan Berkas Siswa:**
   - Model GORM mendefinisikan `BerkasSiswaArsip` dan `BerkasSiswaTrash` yang keduanya mengeksekusi override metode `TableName() string { return "berkas_siswas" }`. Hal ini menunjukkan strategi desain database yang tidak menambah tabel fisik baru, melainkan memanfaatkan kolom status dan soft delete GORM (`deleted_at`) pada satu tabel tunggal `berkas_siswas`.
3. **Ketiadaan Riwayat Migrasi Formal:**
   - Tidak ada catatan migrasi versi per versi. Sinkronisasi skema diandalkan sepenuhnya pada eksekusi otomatis `AutoMigrate` saat backend dijalankan.

---

## 7. Legacy / Transitional Components

Komponen transisional dan artefak warisan diklasifikasikan secara ketat berdasarkan bukti konkret:

### A. Confirmed Historical / Legacy Components (TERKONFIRMASI)
1. **Halaman Pengalihan `/upload_ijazah/page.jsx`:**
   - Bukti: Komentar langsung pada baris 1–6 menyatakan berkas dipertahankan semata-mata untuk *backward-compatibility* setelah antarmuka dipindahkan ke modal.
2. **Skrip Shell WSL (`backup.sh`, `setup_venv.sh`):**
   - Bukti: Berisi path Linux `/home/jipau/arsip-digital` dan konfigurasi rsync WSL `/mnt/d/`. Tidak dapat dieksekusi langsung pada command prompt Windows tanpa subsistem WSL/Bash.
3. **Snapshot Dokumentasi Docusaurus (`documentation/`):**
   - Bukti: Menggambarkan keadaan proyek per 22 Desember 2025 di mana hanya modul autentikasi dan ijazah yang terdokumentasi.

### B. Indicated Historical / Transitional Components (TERINDIKASI)
1. **Paket `backend/worker` (`batchWorker.go`, `retentionCleaner.go`):**
   - Indikasi: Dibuat sebagai konsep arsitektur background job dan pembersihan retensi berkas kedaluwarsa (3 bulan), namun tidak pernah dihubungkan ke server utama karena pengembang mengimplementasikan goroutine in-process.
2. **Komponen Form `_Force_Update.jsx`:**
   - Indikasi: [`UploadIjazahForm_Force_Update.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/arsip_ijazah/UploadIjazahForm_Force_Update.jsx) dan [`UploadSKLForm_Force_Update.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/arsip_skl/UploadSKLForm_Force_Update.jsx) merupakan varian formulir yang dibuat saat pengembang menguji coba penanganan pembaruan paksa berkas duplikat.
3. **Komponen `FloatingProgressBar_v2.jsx`:**
   - Indikasi: Varian alternatif progress bar dengan teks peringatan yang disederhanakan, namun urung dijadikan komponen default karena context tetap mengimpor `components/ui/FloatingProgressBar.jsx`.
4. **Berkas Ekstensi Salah `ViewDropdown.txt`:**
   - Indikasi: Komponen menu pratinjau dokumen siswa (`has_ijazah_depan`, `has_kk`, dll) yang tersimpan sebagai teks biasa, menunjukkan sisa draf pengkodean manual.

### C. Uncertain Historical Aspects (BELUM DAPAT DIPASTIKAN)
1. **Alasan Pengabaian Menu Placeholder (Raport, Buku Induk, Surat Menyurat):**
   - Tidak ada catatan dalam kode apakah menu tersebut dibatalkan, ditunda untuk fase pengembangan berikutnya, atau sekadar template tema awal.
2. **Penyebab Terputusnya Proxy Master Kelas, Master Tahun, dan Pengaturan Storage:**
   - Kode backend sudah selesai secara penuh, namun proxy Next.js BFF tidak dibuat. Tidak ada bukti apakah ini merupakan penghentian mendadak pekerjaan (*interrupted development*) atau kesalahan pendaftaran rute.

---

## 8. Feature / Module Evolution

| Modul Aplikasi | Status Kemunculan Awal | Kondisi Evolusi Terkini | Bukti Faktual Kode |
|---|---|---|---|
| **Autentikasi & Users** | Modul Fondasi (Agustus 2025) | Aktif & Lengkap (Multi-Role) | User `jipau` admin dibuat 2025-08-02. Multi-role `superuser` dan `guru` ditambahkan via `SeedSuperuser()` pada Desember 2025. |
| **Arsip Ijazah** | Modul Utama (Desember 2025) | Stabil & Terintegrasi Penuh | Berpindah dari halaman `/upload_ijazah` ke modal terintegrasi pada `/arsip_ijazah`. |
| **Arsip SKL** | Modul Tambahan (Desember 2025) | Berfungsi Sebagian (Minor 404) | Diadaptasi langsung dari modul Ijazah. Rute permanent delete mengalami diskrepansi path URL. |
| **Berkas Siswa** | Modul Tambahan (Desember 2025) | Berfungsi Sebagian | Data dimasukkan 2025-12-19. Fitur hapus satuan dikomentari di backend & UI. |
| **Master Kelas & Tahun** | Modul Data (Oktober 2025) | Terputus di UI (*Missing Proxy*) | Data tersimpan sejak Oktober 2025. Backend controller lengkap, namun proxy Next.js BFF tidak tersedia. |
| **Pengaturan Storage** | Modul Konfigurasi (Oktober 2025) | Terputus di UI (*Missing Proxy*) | Nilai Dropbox tersimpan di DB sejak Oktober 2025. Backend controller lengkap, proxy BFF belum dibuat. |
| **Backup & Restore** | Modul Tambahan Backend | Tidak Ada Halaman UI | Controller `backupController.go` lengkap mengeksekusi `mysqldump`, namun rute UI dan proxy Next.js tidak ada. |
| **Menu Placeholder** | Rencana Masa Depan | Belum Pernah Diimplementasi | Link Sidebar mengarah ke `href="#"` tanpa kode pendukung backend. |

---

## 9. Historical Artifacts Still Present

Daftar artefak fisik peninggalan masa lalu yang masih tersimpan di dalam repositori:

1. **11 Berkas Duplikat / Peninggalan OS:**
   - [`backend/controllers/arsip_skls/uploadSKLSatuanController copy.txt`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_skls/uploadSKLSatuanController%20copy.txt)
   - [`backend/env_copy`](file:///D:/arsip-digital_gemini/backend/env_copy)
   - [`documentation/docusaurus.config copy.js`](file:///D:/arsip-digital_gemini/documentation/docusaurus.config%20copy.js)
   - [`documentation/sidebars copy.js`](file:///D:/arsip-digital_gemini/documentation/sidebars%20copy.js)
   - [`frontend/src/app/(dashboard)/arsip_skl/page copy.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/arsip_skl/page%20copy.jsx)
   - [`frontend/src/app/(dashboard)/arsip_skl/page copy 2.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/arsip_skl/page%20copy%202.jsx)
   - [`frontend/src/components/arsip_skl/UploadBatchSKLForm copy.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/arsip_skl/UploadBatchSKLForm%20copy.jsx)
   - [`frontend/src/styles/arsip_berkas_siswa copy.css`](file:///D:/arsip-digital_gemini/frontend/src/styles/arsip_berkas_siswa%20copy.css)
   - [`frontend/src/utils/exportLogExcel copy.js`](file:///D:/arsip-digital_gemini/frontend/src/utils/exportLogExcel%20copy.js)
   - [`frontend/env copy.local`](file:///D:/arsip-digital_gemini/frontend/env%20copy.local)
   - [`frontend/src/components/ViewDropdown.txt`](file:///D:/arsip-digital_gemini/frontend/src/components/ViewDropdown.txt)
2. **Komentar Path Absolut Host WSL Linux:**
   - Tersebar pada [`main.go:91`](file:///D:/arsip-digital_gemini/backend/main.go#L91), [`backend/env_copy:128`](file:///D:/arsip-digital_gemini/backend/env_copy#L128), [`.gitignore:1`](file:///D:/arsip-digital_gemini/backend/.gitignore#L1), [`frontend/.gitignore:1`](file:///D:/arsip-digital_gemini/frontend/.gitignore#L1), dan [`setup_venv.sh:22`](file:///D:/arsip-digital_gemini/setup_venv.sh#L22) yang merujuk direktori pengembang asal `/home/jipau/arsip-digital/`.
3. **Dokumentasi Docusaurus Parsial:**
   - Direktori [`documentation/`](file:///D:/arsip-digital_gemini/documentation) yang ditinggalkan pada kondisi Desember 2025.

---

## 10. Confirmed Historical Facts (TERKONFIRMASI)

1. **TERKONFIRMASI:** Repositori saat ini tidak memuat riwayat Git (`.git` tidak ditemukan). Hal ini terjadi karena skrip pencadangan [`backup.sh:28`](file:///D:/arsip-digital_gemini/backup.sh#L28) secara eksplisit mengeksekusi parameter `--exclude '.git'`.
2. **TERKONFIRMASI:** Database MySQL proyek dicadangkan terakhir kali pada **21 Desember 2025 pukul 17:07:39** menggunakan biner native `mysqldump 10.13 Distrib 8.0.44` pada sistem operasi Linux Ubuntu 24.04 LTS ([`arsip_digital_backup.sql:1, 627`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L1)).
3. **TERKONFIRMASI:** Rekor data tertua di database berasal dari **2 Agustus 2025** (pembuatan akun admin `jipau`), diikuti konfigurasi storage Dropbox pada **13 Oktober 2025**, dan pemasukan data master pada **19–20 Oktober 2025**.
4. **TERKONFIRMASI:** Alur unggah Ijazah awalnya beroperasi pada halaman mandiri `/upload_ijazah` sebelum dialihkan secara permanen ke modal terpadu di dalam halaman `/arsip_ijazah` demi efisiensi antarmuka pengguna ([`upload_ijazah/page.jsx:1-6`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/upload_ijazah/page.jsx#L1-L6)).
5. **TERKONFIRMASI:** Engine OCR Python pada mulanya dirancang eksklusif untuk Ijazah dengan nilai luaran di-hardcode ke `"IJAZAH"`, kemudian diperbarui untuk mendukung Surat Keterangan Lulus (SKL) MTs ([`main_controller.py:61, 94`](file:///D:/arsip-digital_gemini/backend/ocr_engine/main_controller.py#L61)).
6. **TERKONFIRMASI:** Paket pemrosesan latar belakang [`backend/worker`](file:///D:/arsip-digital_gemini/backend/worker) terisolasi penuh dan tidak memiliki situs pemanggilan aktif (*active call sites*) dalam alur eksekusi aplikasi backend.
7. **TERKONFIRMASI:** Seluruh kode sumber dikembangkan dan diuji coba pada lingkungan Linux/WSL dengan direktori asal `/home/jipau/arsip-digital`, sebelum disalin ke direktori host Windows `D:\arsip-digital_gemini` pada **14 Januari 2026**.

---

## 11. Indicated Historical Facts (TERINDIKASI)

1. **TERINDIKASI:** Modul SKL dikembangkan setelah modul Ijazah stabil dengan menduplikasi struktur halaman dan komponen ijazah, dibuktikan dengan impor styling `upload-ijazah.css` dan pembungkus div kelas `upload-ijazah` pada formulir SKL.
2. **TERINDIKASI:** Terjadi pergeseran definisi skema tabel log dari penamaan awal `log_gagal_upload_file_*` di MySQL menjadi `log_upload_file_*` pada model GORM terkini untuk menampung riwayat keberhasilan upload.
3. **TERINDIKASI:** Komponen berakhiran `_Force_Update.jsx` dan `_v2.jsx` dibuat sebagai varian eksplorasi/penyempurnaan penanganan berkas dan tampilan progres, namun tidak dijadikan rujukan primer oleh antarmuka utama.

---

## 12. Unresolved Historical Questions (BELUM DAPAT DIPASTIKAN)

1. **BELUM DAPAT DIPASTIKAN:** Mengapa implementasi rute proxy Next.js BFF untuk modul Master Kelas, Master Tahun Ajaran, dan Pengaturan Storage tidak diselesaikan, padahal implementasi controller backend Go telah rampung dan siap pakai.
2. **BELUM DAPAT DIPASTIKAN:** Mengapa halaman UI untuk modul Backup & Restore (`/backup_restore`) belum dibuat pada frontend meskipun menunya telah dipasang pada navigasi Sidebar.
3. **BELUM DAPAT DIPASTIKAN:** Apakah pengabaian menu Raport Siswa, Surat Menyurat, dan Buku Induk merupakan pemotongan ruang lingkup proyek atau alokasi untuk fase pengembangan masa depan.

---

## 13. Historical Evidence Not Found (TIDAK DITEMUKAN)

1. **TIDAK DITEMUKAN:** Berkas riwayat commit Git, metadata branches, tags, dan author log.
2. **TIDAK DITEMUKAN:** Berkas `CHANGELOG.md` atau catatan rilis formal.
3. **TIDAK DITEMUKAN:** Berkas skrip migrasi skema database bertingkat (*step-by-step SQL migrations*).
4. **TIDAK DITEMUKAN:** Berkas README penjelasan arsitektur pada root repositori dan backend Go.

---

## 14. Limitations

1. **Ketiadaan Riwayat Commit Git:** Tidak adanya folder `.git` membatasi rekonstruksi perubahan mikro baris per baris. Kronologi hanya dapat dipetakan melalui stempel waktu database, snapshot dokumentasi tertanggal, dan rekaman skrip.
2. **Stempel Waktu Filesystem Seragam:** Salinan berkas pada direktori kerja Windows memiliki stempel waktu modifikasi yang seragam (`2026-01-14`), sehingga stempel waktu file sistem host hanya diperlakukan sebagai bukti sekunder waktu penyalinan data.
3. **Penolakan Spekulasi Niat:** Laporan ini secara ketat menolak merekonstruksi "alasan psikologis atau bisnis pengembang" tanpa adanya bukti teks eksplisit yang ditinggalkan di dalam repositori.

---

## 15. Cross-Phase References

- **Master Phase 3 & 5 (Frontend & API Map):** Menjelaskan 4 missing proxy routes dan status route mismatches yang berakar dari evolusi rute frontend ([`03-frontend-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/03-frontend-map.md), [`06-api-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/06-api-map.md)).
- **Master Phase 6 (Database Map):** Rincian perbandingan skema DDL fisik MySQL 21 Desember 2025 terhadap 18 model GORM ([`05-database-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/05-database-map.md)).
- **Master Phase 10 & 11 (Feature Status Matrix):** Pemetaan fungsional 17 modul aplikasi dan klasifikasi keterlaksanaannya ([`09-feature-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/09-feature-map.md), [`12-current-status.md`](file:///D:/arsip-digital_gemini/docs/project-map/12-current-status.md)).
- **Master Phase 15 (Technical Debt Inventory):** Inventarisasi 28 item hutang teknis termasuk berkas duplikat dan kode yang tidak dipanggil ([`14-technical-debt.md`](file:///D:/arsip-digital_gemini/docs/project-map/14-technical-debt.md)).
- **Master Phase 16 (Operational Runbook):** Validasi operasional runtime mengenai eksekusi native mysqldump, dependensi fatal Redis, dan AutoMigrate GORM ([`16-operational-runbook.md`](file:///D:/arsip-digital_gemini/docs/project-map/16-operational-runbook.md)).
