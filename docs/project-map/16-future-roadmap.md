# Development Roadmap & System Remediation Plan

Audit Phase: **Master Phase 21 — Development Roadmap**  
Authoritative Source: [`# MASTER PROJECT AUDIT & MAPPING 2.txt`](file:///D:/arsip-digital_gemini/%23%20MASTER%20PROJECT%20AUDIT%20&%20MAPPING%202.txt) (Lines 1137–1165)  
Repository Source: `D:\arsip-digital_gemini`  
Document Status: **FORMALIZED BY AUDIT PHASE — STRICT READ-ONLY AUDIT**  
Implementation Status: **NOT STARTED — PENDING OWNER AUTHORIZATION**  

---

## 1. Executive Roadmap Overview & Guiding Principles

Dokumen ini memetakan rencana perbaikan sistem (*system remediation*) dan peta jalan pengembangan (*development roadmap*) tingkat tinggi untuk aplikasi **Arsip Digital**. Dokumen ini disusun secara eksklusif berdasarkan sintesis temuan audit teknis statis, inventarisasi hutang teknis, evaluasi postur keamanan, penelusuran sejarah evolusi sistem, butir-butir krusial yang tidak boleh dilupakan (*Things That Must Not Be Forgotten*), serta konsolidasi keputusan strategis Project Owner pada Master Phase 17 hingga 20.

> [!IMPORTANT]
> **ROADMAP TINGKAT TINGGI, BUKAN RENCANA IMPLEMENTASI LANGSUNG:**  
> Dokumen ini berfungsi sebagai panduan strategis dan arsitektural. Dokumen ini **BUKAN** merupakan persetujuan (*approval*) untuk langsung memulai modifikasi kode sumber, perubahan konfigurasi, atau eksekusi database. Seluruh implementasi aktual memerlukan persetujuan eksplisit dan jadwal kerja terpisah dari Project Owner paska-penyelesaian Master Project Audit.

### Prinsip Panduan Roadmap (*Guiding Principles*):

1. **Safety First (Keamanan & Integritas Data Diutamakan):**  
   Perbaikan celah keamanan kritis (penutupan paparan rahasia, mitigasi kerentanan Zip Slip, pengetatan CORS) dan pengamanan integritas data transaksi harus diselesaikan sebelum penambahan fitur baru atau refactoring kosmetik.
2. **Evidence-Based Planning (Perencanaan Berbasis Bukti Nyata):**  
   Setiap pekerjaan yang dijadwalkan memiliki keterlacakan langsung (*traceability*) ke baris kode sumber, file konfigurasi, definisi DDL database, atau keputusan Project Owner yang tervalidasi.
3. **Owner Decision Boundaries (Kepatuhan terhadap Batasan Pemilik Proyek):**  
   Arah produk dan arsitektur yang telah ditetapkan Project Owner (Dropbox sebagai provider tunggal, worker terpisah untuk batch upload, fokus administrasi sekolah) mengikat struktur roadmap. Parameter yang belum difinalisasi tetap dijaga statusnya sebagai keputusan terbuka (*open decisions*).
4. **Dependency-Aware Sequencing (Urutan Kerja Sadar Ketergantungan):**  
   Pekerjaan dikelompokkan ke dalam tingkatan logis (P0 hingga P5) berdasarkan prasyarat teknis fondasional: fondasi keamanan dan runtime mendasari perbaikan API, yang kemudian mendasari arsitektur worker dan penyempurnaan UI.
5. **No Speculative Projections (Ketiadaan Estimasi Fiktif):**  
   Roadmap ini tidak mencantumkan tanggal kalender, target deadline, estimasi hari/jam kerja (*man-days*), alokasi biaya, maupun estimasi ukuran tim karena variabel-variabel tersebut berada di luar cakupan bukti repository dan belum ditetapkan oleh Project Owner.

---

## 2. Upstream Audit Inputs & Decision Constraints

Peta jalan ini mengonsolidasikan dan mengunci masukan dari empat fase audit hulu:

### 2.1. Rekonsiliasi Phase 17: Project History & Evolution
* Berdasarkan berkas [`docs/project-map/01-project-history.md`](file:///D:/arsip-digital_gemini/docs/project-map/01-project-history.md), sistem berevolusi dalam 7 fase (Agustus 2025 s.d. Desember 2025), diawali dari modul Ijazah madrasah/sekolah, lalu diperluas ke modul SKL dan Berkas Siswa.
* Tidak ditemukannya metadata `.git` (dikecualikan oleh parameter `backup.sh`) dan ketiadaan migration tooling berurutan (bergantung pada GORM AutoMigrate) menuntut roadmap menyertakan normalisasi skema dan pencatatan baseline database yang disiplin.

### 2.2. Rekonsiliasi Phase 18: Project Intent Reconstruction
* Intent utama aplikasi terkonfirmasi sebagai platform digitalisasi, validasi OCR, penyimpanan terpusat, dan penatausahaan arsip kelulusan serta berkas operasional siswa bagi tenaga administrasi sekolah.

### 2.3. Rekonsiliasi Phase 19: Things That Must Not Be Forgotten (30 Butir TMB)
* Roadmap mengintegrasikan seluruh 30 batasan teknis krusial, termasuk:
  * Keharusan menjaga enkripsi password bcrypt cost 14 (TMB-002).
  * Batasan arsitektur autentikasi ganda: Cookie BFF Next.js $\leftrightarrow$ Bearer JWT Go tanpa endpoint logout di backend (TMB-003, TMB-004).
  * Ketergantungan mutlak startup backend terhadap koneksi aktif MySQL, Redis, dan JWT Secret (TMB-007).
  * Mitigasi kerentanan Zip Slip pada ekstraksi arsip ZIP (TMB-010).
  * Alur interaktif CLI OAuth Dropbox (`main.go dropbox-oauth`) (TMB-012).
  * Durasi TTL progres batch di Redis selama 1 jam sebelum difinalisasi ke MySQL (TMB-017).
  * Pencegahan file yatim di cloud storage akibat kegagalan operasi cloud yang diabaikan (TMB-029).

### 2.4. Rekonsiliasi Phase 20: 9 Keputusan & Arah Kebijakan Project Owner (Q001 s.d. Q009)
* **OWNER-Q-001 (Storage Provider Produksi):** Dropbox ditetapkan sebagai satu-satunya provider cloud storage produksi utama. Driver Google Drive dan IDCloudHost mock diarahkan untuk dihapus pada fase implementasi mendatang. *Batasan audit: Tidak ada penghapusan kode pada saat audit.*
* **OWNER-Q-002 (Arsitektur Worker):** Arsitektur jangka panjang menggunakan backend/worker terpisah yang diprioritaskan untuk pemrosesan upload batch arsip.
* **OWNER-Q-003 (Portal Mandiri Siswa):** Akses mandiri siswa untuk mengunduh ijazah/SKL merupakan visi jangka panjang; fokus jangka pendek adalah kebutuhan administrasi sekolah.
* **OWNER-Q-004 (Menu Non-Inti Sidebar):** Modul Raport Siswa, Surat Menyurat, dan Buku Induk merupakan cakupan masa depan.
* **OWNER-Q-005 (Master Kelas & Tahun Ajaran):** Pengelolaan terpisah via UI bukan kebutuhan utama saat ini; konsep direncanakan diubah/disederhanakan mengikuti data siswa yang diunggah. Bentuk akhir pengelolaannya belum difinalisasi.
* **OWNER-Q-006 (Mekanisme Backup & Restore):** Mendukung otomasi berbasis skrip sistem dan kendali manual oleh administrator berwenang. Detail antarmuka dan hak akses belum difinalisasi.
* **OWNER-Q-007 (Manajemen Pengguna):** Registrasi mandiri publik ditiadakan; seluruh pembuatan akun dikelola terpusat oleh Administrator sekolah.
* **OWNER-Q-008 (Retensi Data):** Otomasi retensi dengan pra-notifikasi disetujui; periode ~30 hari atau 1 semester merupakan kandidat/contoh; durasi final dan aturan pengecualian belum difinalisasi.
* **OWNER-Q-009 (Cakupan OCR):** Kemampuan OCR multi-jenjang merupakan target jangka panjang; kemampuan teknis `scanOcr.py` memerlukan verifikasi teknis lebih lanjut.

---

## 3. Evidence & Governance Classification

Seluruh komponen dalam roadmap ini diklasifikasikan secara ketat menurut taksonomi bukti baku proyek:

| Klasifikasi Bukti | Definisi Tata Kelola | Penerapan dalam Dokumen Roadmap |
|---|---|---|
| **FACT / CONFIRMED** | Fakta terverifikasi langsung dari pembacaan kode sumber, konfigurasi, skema, atau routing. | Kerentanan Zip Slip, kebocoran secret di `env_copy`, missing BFF proxies, route mismatch, port hardcoded `:8084`, ketiadaan connection pool. |
| **OWNER DECISION** | Keputusan atau arah kebijakan strategis yang diberikan secara eksplisit oleh Project Owner. | Penetapan Dropbox, arahan penghapusan Google Drive/IDCloudHost, pemisahan worker jangka panjang, penutupan registrasi publik. |
| **INFERRED / INDICATED** | Kesimpulan teknis berdasar indikasi kuat namun memerlukan validasi lingkungan runtime. | Risiko file yatim di cloud, risiko koneksi MySQL habis (*too many connections*), potensi timeout eksekusi client-side loop. |
| **OPEN DECISION** | Aspek arsitektur, parameter, atau kebijakan bisnis yang sengaja belum diputuskan secara final oleh Owner. | Angka final durasi retensi (Q008), detail UI & hak akses backup (Q006), bentuk final tata kelola kelas/tahun (Q005), verifikasi OCR multi-jenjang (Q009). |
| **ROADMAP CANDIDATE** | Usulan paket pekerjaan teknis yang disusun secara terstruktur untuk diajukan ke Project Owner. | Seluruh paket fase remediasi (P0 s.d. P5) yang menunggu otorisasi implementasi resmi. |

---

## 4. Remediation Phase 1: Critical Security & Secret Revocation (P0)

> [!CAUTION]
> **STATUS:** `ROADMAP CANDIDATE` (Temuan: `FACT / CONFIRMED` & `OWNER DECISION`)  
> **TUJUAN:** Menutup celah eksploitasi fatal dan mengamankan aset kredensial sistem sebelum aplikasi diakses pengguna secara luas. Tidak ada kode yang diubah pada fase audit ini.

### 4.1. Paket Remediasi Kredensial & Secrets (SEC-SECR-01 s.d. SEC-SECR-03, TMB-018)
* **Kondisi Aktual:** File [`backend/env_copy`](file:///D:/arsip-digital_gemini/backend/env_copy) menyimpan plaintext RSA Private Key 2048-bit Google Service Account, Refresh Token Dropbox, Password Database MySQL, dan JWT Secret 90 karakter. Potongan kunci privat juga dicetak ke terminal stdout saat runtime upload di [`backend/helper/uploadToDrive.go:74-80`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L74-L80).
* **Kandidat Tindakan Remediasi:**
  1. Melakukan pencabutan (*revocation*) dan pembuatan ulang (*rotation*) seluruh kredensial pada portal penyedia (Google Cloud Console, Dropbox App Console, database server lokal/VPS).
  2. Menghapus baris pencetakan kredensial ke stdout pada helper upload.
  3. Memastikan file `.env`, `*env_copy*`, dan file kredensial lokal diabaikan secara ketat oleh `.gitignore`.
  4. Menyediakan template konfigurasi bersih (`.env.example`) tanpa nilai rahasia riil.

### 4.2. Patch Kerentanan Zip Slip / Arbitrary File Write (SEC-UPLD-01, TD-010, TMB-010)
* **Kondisi Aktual:** Fungsi [`backend/helper/unzip.go:23-31`](file:///D:/arsip-digital_gemini/backend/helper/unzip.go#L23-L31) mengekstrak file arsip ZIP langsung ke `filepath.Join(destDir, file.Name)` tanpa validasi batas folder, memungkinkan path traversal (`../../`) yang dapat menimpa file biner atau konfigurasi sistem.
* **Kandidat Tindakan Remediasi:**
  1. Menerapkan sanitasi path menggunakan `filepath.Clean` dan verifikasi bahwa path tujuan akhir diawali dengan path direktori target menggunakan `strings.HasPrefix`.
  2. Menolak proses ekstraksi jika terdeteksi indikasi path traversal.

### 4.3. Pengetatan CORS Middleware (SEC-CORS-01, TD-023)
* **Kondisi Aktual:** Middleware [`backend/middleware/cors.go:16-23`](file:///D:/arsip-digital_gemini/backend/middleware/cors.go#L16-L23) memantulkan (*reflect*) header `Origin` request sembarang dan menyetel `Access-Control-Allow-Credentials: true` tanpa whitelist.
* **Kandidat Tindakan Remediasi:**
  1. Menghapus dynamic reflection origin.
  2. Menerapkan verifikasi eksplisit terhadap daftar domain terpercaya (*trusted origins whitelist*) yang dibaca dari variabel lingkungan `CORS_ALLOWED_ORIGINS`.

### 4.4. Penghapusan Hardcoded Superuser Default Seed (SEC-AUTH-03, TMB-006)
* **Kondisi Aktual:** Fungsi [`backend/main.go:29-37`](file:///D:/arsip-digital_gemini/backend/main.go#L29-L37) secara otomatis menyuntikkan akun superuser default dengan kredensial statis hardcoded jika tabel pengguna kosong.
* **Kandidat Tindakan Remediasi:**
  1. Menghapus pemanggilan `SeedSuperuser()` otomatis saat boot.
  2. Menggantikannya dengan utilitas CLI terisolasi untuk inisialisasi awal akun administrator pertama kali dengan password dinamis yang dimasukkan via terminal.

### 4.5. Pengamanan Endpoint Otentikasi (SEC-AUTH-04, SEC-AUTH-02)
* **Kondisi Aktual:** Endpoint `POST /api/login` tidak memiliki rate limiting; backend tidak memiliki mekanisme blacklist token JWT saat logout (hanya pembersihan cookie di sisi frontend).
* **Kandidat Tindakan Remediasi:**
  1. Menambahkan middleware rate limiting pada endpoint login untuk mencegah brute-force.
  2. Menyediakan endpoint backend `/api/logout` yang mencatat token JWT aktif ke blacklist berbasis Redis dengan TTL sesuai sisa masa berlaku token.

---

## 5. Remediation Phase 2: Runtime Stability, Configuration & Storage Unification (P1)

> [!NOTE]
> **STATUS:** `ROADMAP CANDIDATE` (Temuan: `FACT / CONFIRMED`, `OWNER DECISION`, & `INFERRED`)  
> **TUJUAN:** Memastikan kestabilan runtime proses Go, fleksibilitas konfigurasi deployment, serta unifikasi penyimpanan cloud ke Dropbox.

### 5.1. Dinamisasi Port Binding & Konfigurasi Host (TD-025, TMB-008)
* **Kondisi Aktual:** Port listener backend di-hardcode ke `:8084` pada [`backend/main.go:153`](file:///D:/arsip-digital_gemini/backend/main.go#L153).
* **Kandidat Tindakan Remediasi:**
  1. Memodifikasi inisialisasi server agar membaca variabel lingkungan `PORT` atau `APP_PORT` dengan fallback default `:8084`.

### 5.2. Konfigurasi Pool Koneksi Database MySQL (TD-026, TMB-009)
* **Kondisi Aktual:** Inisialisasi GORM pada [`backend/config/db.go:13-33`](file:///D:/arsip-digital_gemini/backend/config/db.go#L13-L33) tidak menyetel batas pool koneksi `sql.DB`, berisiko memicu MySQL *Error 1040: Too many connections* saat beban tinggi.
* **Kandidat Tindakan Remediasi:**
  1. Memperoleh instance `*sql.DB` dari GORM dan mengonfigurasi `SetMaxOpenConns`, `SetMaxIdleConns`, dan `SetConnMaxLifetime`.

### 5.3. Parameterisasi Lingkungan Python OCR (TD-012, TMB-013)
* **Kondisi Aktual:** Path executable Python dan skrip OCR di-hardcode ke lingkungan Linux spesifik (`/home/jipau/arsip-digital/...`) pada [`backend/controllers/arsip_skls/uploadBatchSKLController.go:36-37`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_skls/uploadBatchSKLController.go#L36-L37) dan `backend/env_copy`.
* **Kandidat Tindakan Remediasi:**
  1. Membaca path Python binary dan direktori script OCR dari environment variable (`PYTHON_PATH`, `OCR_SCRIPT_PATH`).

### 5.4. Unifikasi Storage ke Dropbox & Deprecate Driver Lain (OWNER-Q-001, TMB-011)
* **Kondisi Aktual:** Sistem memiliki helper multi-storage (Google Drive, Dropbox, IDCloudHost mock). Owner menetapkan Dropbox sebagai provider produksi utama dan mengarahkan penghapusan provider lainnya pada fase mendatang.
* **Kandidat Tindakan Remediasi (Implementasi Mendatang):**
  1. Memfokuskan helper storage aktif hanya pada [`backend/helper/uploadToDropbox.go`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDropbox.go).
  2. Mengisolasi dan menghapus file driver Google Drive (`uploadToDrive.go`) dan IDCloudHost mock (`uploadToIDCloudHost.go`) secara terencana.
  3. Menyederhanakan skema tabel `settings` dan menghapus opsi multi-provider yang tidak terpakai dari backend dan frontend.

### 5.5. Mitigasi Risiko Berkas Yatim di Cloud Storage (TD-006, TMB-029)
* **Kondisi Aktual:** Pada penghapusan permanen ijazah ([`deleteIjazahController.go:248-254`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L248-L254)), jika penghapusan fisik di cloud storage gagal, error diabaikan dan database tetap menghapus record, meninggalkan file yatim di cloud.
* **Kandidat Tindakan Remediasi:**
  1. Memvalidasi keberhasilan penghapusan fisik di cloud storage sebelum mengeksekusi penghapusan record di database, atau mencatat file yang gagal dihapus ke antrean retry pembersihan.

### 5.6. Pembersihan Berkas Artefak Duplikat Pengembang (TD-022)
* **Kondisi Aktual:** Terdapat 11 file salinan peninggalan pengembang (`*.copy.*`, `*.txt`) yang mengotori repositori.
* **Kandidat Tindakan Remediasi:**
  1. Menghapus 11 berkas duplikat yang tidak aktif tersebut pada fase cleanup implementasi.

---

## 6. Remediation Phase 3: Database Integrity & GORM Model Normalization (P2)

> [!NOTE]
> **STATUS:** `ROADMAP CANDIDATE` (Temuan: `FACT / CONFIRMED` & `INFERRED`)  
> **TUJUAN:** Menyelaraskan perbedaan skema antara model GORM dan dump fisik database MySQL, serta menjamin stabilitas migrasi.

### 6.1. Rekonsiliasi Penamaan Tabel Log Upload (TD-027, TMB-026)
* **Kondisi Aktual:** DDL dump MySQL ([`arsip_digital_backup.sql:181, 214`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql#L181)) menggunakan nama `log_gagal_upload_file_ijazahs` dan `log_gagal_upload_file_skls`, sedangkan model GORM ([`backend/models/log_upload.go`](file:///D:/arsip-digital_gemini/backend/models/log_upload.go)) memetakan ke `log_upload_file_ijazahs` dan `log_upload_file_skls`.
* **Kandidat Tindakan Remediasi:**
  1. Menyelaraskan metode `TableName()` pada model GORM agar konsisten dengan tabel fisik, atau menyediakan migrasi rename tabel yang aman.

### 6.2. Penyelarasan Indeks Kolom `induk` Berkas Siswa (TD-016, TMB-027)
* **Kondisi Aktual:** DDL dump mendefinisikan kolom `induk` dengan indeks biasa, namun struct GORM [`backend/models/berkas_siswa.go:18`](file:///D:/arsip-digital_gemini/backend/models/berkas_siswa.go#L18) menandainya sebagai `uniqueIndex`. Keberadaan nomor induk ganda atau string kosong berisiko memicu crash pada AutoMigrate.
* **Kandidat Tindakan Remediasi:**
  1. Menyelaraskan tag GORM agar sesuai dengan batasan bisnis (apakah unik per siswa aktif atau non-unik untuk arsip riwayat).

### 6.3. Pembersihan Kolom Legacy Tabel `wali_kelas` (TD-017, TMB-028)
* **Kondisi Aktual:** Tabel `wali_kelas` di DDL dump menyimpan kolom legacy (`wali_walas`, `nama_wali_kelas`, `no_hp`, `nip_niy`) yang sudah tidak ada di struct GORM.
* **Kandidat Tindakan Remediasi:**
  1. Menyusun skrip database migration terkontrol untuk merapikan skema fisik tanpa merusak integritas data historis.

### 6.4. Transisi ke Migration Tooling Terkelola (TMB-001)
* **Kondisi Aktual:** Sistem bergantung mutlak pada GORM `AutoMigrate` yang berjalan setiap kali backend dijalankan.
* **Kandidat Tindakan Remediasi:**
  1. Memperkenalkan tooling migrasi berurutan (seperti `golang-migrate` atau skrip SQL versi) untuk deployment staging/produksi agar perubahan skema dapat di-rollback dan terprediksi.

---

## 7. Remediation Phase 4: API Contract Alignment & BFF Proxy Completion (P2)

> [!NOTE]
> **STATUS:** `ROADMAP CANDIDATE` (Temuan: `FACT / CONFIRMED`)  
> **TUJUAN:** Memperbaiki broken features pada UI dengan melengkapi proxy Next.js BFF yang hilang, memperbaiki ketidakcocokan segmen URL, dan mengeliminasi anti-pattern perulangan client-side.

### 7.1. Implementasi Missing BFF Proxies (TD-014, TMB-019)
* **Kondisi Aktual:** Halaman UI memanggil rute proxy BFF yang belum dibuat sehingga menghasilkan respons HTTP 404:
  * Pengaturan Storage: [`frontend/src/app/api/settings/route.js`](file:///D:/arsip-digital_gemini/frontend/src/app/api/settings) tidak ada (memanggil backend `SettingsController`).
  * Master Tahun: [`frontend/src/app/api/master/tahun/route.js`](file:///D:/arsip-digital_gemini/frontend/src/app/api/master/tahun/route.js) hanya mendukung `GET`; handler `POST`, `PUT`, `DELETE` tidak ada (menghasilkan HTTP 405/404).
* **Kandidat Tindakan Remediasi:**
  1. Membuat handler proxy `/api/settings` (GET & POST).
  2. Melengkapi handler `POST`, `PUT`, `DELETE` pada proxy `/api/master/tahun` dan rute dinamisnya.

### 7.2. Koreksi Ketidakcocokan Segmen URL & Prefix (TD-001, TD-003, TMB-020)
* **Kondisi Aktual:**
  * Penghapusan Permanen SKL: Proxy [`frontend/src/app/api/skl/delete/permanent/[id]/route.js`](file:///D:/arsip-digital_gemini/frontend/src/app/api/skl/delete/permanent/%5Bid%5D/route.js) memanggil `${BACKEND_URL}/api/skl/delete/permanent/${id}`, sedangkan Gin backend meregistrasikan `/api/admin/skl/permanent/delete/:id`.
  * Registrasi Pengguna: Backend [`backend/routes/authRoutes.go:88-89`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L88-L89) mendefinisikan prefix ganda `/api/api/register`, sedangkan proxy memanggil `/api/register`.
* **Kandidat Tindakan Remediasi:**
  1. Menyelaraskan URL target proxy SKL dengan endpoint Gin kanonikal.
  2. Menghapus nesting prefix ganda pada subgrup admin di backend Gin.

### 7.3. Eliminasi Anti-Pattern Client-Side Looping (TD-020, TMB-021)
* **Kondisi Aktual:** Hapus massal ijazah di UI [`frontend/src/utils/ijazahActionHandler.js:214-222`](file:///D:/arsip-digital_gemini/frontend/src/utils/ijazahActionHandler.js#L214-L222) mengeksekusi perulangan serial request `DELETE` satu per satu dari browser, mem-bypass endpoint batch backend `POST /api/admin/ijazah/delete/batch`.
* **Kandidat Tindakan Remediasi:**
  1. Memodifikasi handler UI agar mengirimkan seluruh array ID dalam satu request atomik ke endpoint batch backend.

### 7.4. Sinkronisasi Ekspor Excel & Pemulihan Endpoint Berkas Siswa (TD-004, TD-021, TMB-022)
* **Kondisi Aktual:** Ekspor Excel ijazah mem-bypass proxy backend fiktif dan diproses via SheetJS di memori klien; endpoint hapus satuan berkas siswa dinonaktifkan di backend via komentar kode.
* **Kandidat Tindakan Remediasi:**
  1. Memutuskan kontrak kanonikal ekspor Excel (apakah distandarkan di backend atau dipelihara di klien dengan penanganan paginasi).
  2. Menentukan status endpoint hapus satuan berkas siswa sesuai kebutuhan operasional.

---

## 8. Remediation Phase 5: Decoupled Background Worker & Queue Architecture (P3)

> [!NOTE]
> **STATUS:** `ROADMAP CANDIDATE` (Temuan: `FACT / CONFIRMED` & `OWNER DECISION`)  
> **TUJUAN:** Memenuhi arahan Project Owner (OWNER-Q-002) untuk memisahkan pemrosesan batch upload arsip volume besar ke proses worker terpisah yang tahan gangguan (*resilient*).

### 8.1. Dekopel Pemrosesan Batch dari HTTP Server Utama (TD-009, TMB-015)
* **Kondisi Aktual:** Upload batch ZIP dan ekstraksi OCR dieksekusi melalui goroutine in-process lokal unmanaged (`go processBatchAsync(...)`). Jika server crash atau di-restart, seluruh pekerjaan yang sedang berjalan mati seketika dan status batch menggantung di database/Redis.
* **Kandidat Tindakan Remediasi:**
  1. Mengalihkan pengiriman job batch dari eksekusi goroutine in-process ke antrean pesan persisten di Redis.

### 8.2. Reaktivasi & Modularisasi Paket `backend/worker` (TD-010, TMB-016)
* **Kondisi Aktual:** Seluruh package [`backend/worker`](file:///D:/arsip-digital_gemini/backend/worker) (`batchWorker.go`, `batchFileHandler.go`, `retentionCleaner.go`) dan antrean `RedisBatchJobQueue` berstatus dead code tanpa pemanggil aktif.
* **Kandidat Tindakan Remediasi:**
  1. Membangun kembali package worker menjadi aplikasi daemon/worker terpisah (`cmd/worker/main.go`).
  2. Mengimplementasikan consumer antrean Redis yang mengelola lifecycle job (`queued`, `processing`, `completed`, `failed`), retry mechanism, dan supervisor error reporting.

---

## 9. Remediation Phase 6: Operational Reliability, Backup & Health Probes (P3)

> [!NOTE]
> **STATUS:** `ROADMAP CANDIDATE` (Temuan: `FACT / CONFIRMED`, `OWNER DECISION`, & `INFERRED`)  
> **TUJUAN:** Meningkatkan kemampuan observabilitas sistem, penanganan shutdown yang aman, serta pembenahan fungsionalitas backup & restore database (OWNER-Q-006).

### 9.1. Implementasi Health Check Probes & Graceful Shutdown
* **Kondisi Aktual:** Backend Go tidak memiliki endpoint liveness/readiness probe; proses langsung dihentikan secara instan saat menerima sinyal tanpa menyelesaikan request yang sedang berjalan (*ungraceful shutdown*).
* **Kandidat Tindakan Remediasi:**
  1. Menambahkan endpoint `GET /healthz` dan `GET /ready` pada backend Go untuk memantau konektivitas MySQL dan Redis.
  2. Menerapkan penanganan sinyal OS (`SIGINT`, `SIGTERM`) menggunakan `signal.Notify` dan `http.Server.Shutdown(ctx)`.

### 9.2. Pembenahan Mekanisme Backup & Restore Database (TD-011, TMB-023, TMB-024)
* **Kondisi Aktual:**
  * Sidebar frontend memiliki link `/backup_restore`, namun halaman frontend tidak ada (`404 Not Found`).
  * Backend [`backupController.go`](file:///D:/arsip-digital_gemini/backend/controllers/backupController.go) mengeksekusi biner native `mysqldump` dan `mysql` secara langsung via `exec.Command` dengan user hardcoded `root`.
  * Berkas dump SQL sementara yang dibuat di `os.TempDir()` tidak dihapus secara otomatis paska-eksekusi.
* **Kandidat Tindakan Remediasi:**
  1. Membangun halaman antarmuka `/backup_restore` di frontend dan proxy BFF terkait dengan otorisasi terbatas hanya untuk role Administrator berwenang.
  2. Menghapus hardcoding user `root` pada perintah CLI dengan membaca kredensial dari konfigurasi database aktif.
  3. Menerapkan pembersihan otomatis (*cleanup*) untuk berkas dump sementara di `os.TempDir()` menggunakan blok `defer os.Remove(...)`.
  4. Mendukung opsi eksekusi pencadangan terjadwal berbasis skrip sistem di host/container (sesuai arahan OWNER-Q-006).

---

## 10. Remediation Phase 7: Data Retention & Automated Lifecycle Management (P4)

> [!NOTE]
> **STATUS:** `ROADMAP CANDIDATE / OPEN DECISION DEPENDENT` (Temuan: `OWNER DECISION` & `OPEN DECISION`)  
> **TUJUAN:** Mengimplementasikan siklus hidup dokumen dan retensi otomatis sesuai arahan Project Owner (OWNER-Q-008).

### 10.1. Perancangan Layanan Auto-Purge Terjadwal
* **Kondisi Aktual:** Logika retensi pada `retentionCleaner.go` berstatus dead code; tidak ada scheduler aktif yang mengeksekusi pemusnahan dokumen kadaluwarsa.
* **Kandidat Tindakan Remediasi:**
  1. Membangun cron runner/scheduler terkelola (di dalam proses worker) yang secara berkala memeriksa arsip yang melewati batas masa retensi.

### 10.2. Implementasi Alur Pra-Notifikasi Sebelum Pemusnahan
* **Kondisi Aktual:** Sesuai keputusan OWNER-Q-008, Project Owner menghendaki adanya pemberitahuan terlebih dahulu sebelum dokumen dimusnahkan secara permanen.
* **Kandidat Tindakan Remediasi:**
  1. Mengembangkan mekanisme pencatatan status "Menunggu Pemusnahan" (*Pending Purge*) pada database.
  2. Menampilkan daftar notifikasi peringatan pra-retensi pada dashboard administrator.
  3. Menjalankan penghapusan fisik di Dropbox dan database hanya setelah masa tenggang pemberitahuan terpenuhi tanpa adanya pembatalan dari admin.

---

## 11. Remediation Phase 8: UX Alignment & Master Data Simplification (P4)

> [!NOTE]
> **STATUS:** `ROADMAP CANDIDATE / OPEN DECISION DEPENDENT` (Temuan: `OWNER DECISION` & `OPEN DECISION`)  
> **TUJUAN:** Menyelaraskan antarmuka pengguna dengan kenyataan fungsional sistem dan menyederhanakan pengelolaan data master (OWNER-Q-004, OWNER-Q-005).

### 11.1. Pembersihan Navigasi Shell (Sidebar) (TD-011, TMB-025)
* **Kondisi Aktual:** Sidebar [`frontend/src/components/Sidebar.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/Sidebar.jsx) memuat link placeholder `href="#"` (Surat Menyurat, Raport Siswa 7/8/9, Buku Induk) yang belum memiliki implementasi dan membingungkan pengguna akhir.
* **Kandidat Tindakan Remediasi:**
  1. Menyembunyikan atau menonaktifkan link placeholder dari navigasi aktif hingga modul tersebut dijadwalkan untuk dikembangkan.

### 11.2. Penyederhanaan Konsep Master Kelas & Tahun Ajaran (OWNER-Q-005)
* **Kondisi Aktual:** Halaman mandiri `/master_kelas` dan `/master_tahun` terputus dari backend karena missing proxy; Owner menyatakan UI mandiri terpisah bukan kebutuhan utama saat ini dan mengarahkan agar konsep disederhanakan mengikuti input data siswa.
* **Kandidat Tindakan Remediasi:**
  1. Merancang ulang aliran data kelas dan tahun ajaran agar di-generate atau disinkronkan secara otomatis dari data siswa yang diunggah.
  2. Menghindari pengembangan form manajemen kelas/tahun standalone yang kaku, sambil menunggu penetapan bentuk final dari Project Owner.

### 11.3. Pemulihan Statistik Dashboard & Master Jabatan (TD-015)
* **Kondisi Aktual:** Kartu statistik ringkasan dokumen di `/home` tidak tampil karena backend controller `GetUserProfile` tidak mengembalikan properti `stats`; pilihan jabatan guru di form registrasi masih menggunakan array hardcoded statis.
* **Kandidat Tindakan Remediasi:**
  1. Memodifikasi controller backend untuk menghitung dan mengembalikan metrik arsip riil ke antarmuka dashboard.
  2. Menyediakan endpoint backend untuk menyajikan master jabatan guru dari database.

---

## 12. Strategic Product Evolution: Long-Term Scope (P5)

> [!NOTE]
> **STATUS:** `STRATEGIC SCOPE / FUTURE PRODUCT ROADMAP` (Temuan: `OWNER DECISION` & `OPEN DECISION`)  
> **TUJUAN:** Mengakomodasi visi masa depan Project Owner yang dijadwalkan paska-penyelesaian stabilisasi sistem inti.

### 12.1. Portal Mandiri Siswa (Student Self-Service Portal) (OWNER-Q-003)
* **Deskripsi Visi:** Memberikan hak akses mandiri bagi siswa untuk masuk ke sistem dan mengunduh ijazah serta SKL mereka secara langsung.
* **Kebutuhan Pengembangan Masa Depan:**
  1. Desain antarmuka publik/khusus bagi siswa dengan otentikasi nomor induk/NISN.
  2. Penegakan otorisasi dokumen ketat agar siswa hanya dapat melihat dan mengunduh dokumen miliknya sendiri (mencegah IDOR).

### 12.2. Ekspansi Engine OCR Multi-Jenjang Pendidikan (OWNER-Q-009)
* **Deskripsi Visi:** Memperluas kemampuan ekstraksi otomatis OCR agar tidak terbatas pada madrasah (MA/MTS), melainkan mencakup jenjang SD, SMP, SMA, dan SMK secara komprehensif.
* **Kebutuhan Pengembangan Masa Depan:**
  1. Melakukan benchmark teknis dan verifikasi performa terhadap engine [`scanOcr.py`](file:///D:/arsip-digital_gemini/backend/ocr_engine/scanOcr.py).
  2. Menambahkan template regular expression dan segmentasi bounding box untuk format blangko ijazah berbagai jenjang pendidikan.

### 12.3. Pengembangan Modul Pelengkap Sekolah (OWNER-Q-004)
* **Deskripsi Visi:** Mengembangkan modul administrasi sekolah lanjutan yang saat ini berstatus placeholder:
  1. Modul Raport Siswa (Semester ganjil/genap kelas 7, 8, 9).
  2. Modul Penatausahaan Surat Menyurat (Surat Masuk / Surat Keluar).
  3. Modul Buku Induk Siswa (Buku Induk, Kleper, Leger).

---

## 13. Comprehensive Dependency Matrix & Execution Order

Urutan eksekusi antar tema pekerjaan didasarkan pada ketergantungan teknis dan prasyarat arsitektural:

```mermaid
flowchart TD
    subgraph P0 ["Fase P0: Keamanan & Sanitasi Kritis"]
        P0_1["1. Rotasi Secret & Kredensial\n(SEC-SECR)"]
        P0_2["2. Patch Zip Slip\n(SEC-UPLD-01)"]
        P0_3["3. Pengetatan CORS & Hapus Seed\n(SEC-CORS, SEC-AUTH)"]
    end

    subgraph P1 ["Fase P1: Runtime, Konfigurasi & Storage"]
        P1_1["4. Port Dinamis & DB Pool\n(Config Runtime)"]
        P1_2["5. Unifikasi Storage Dropbox\n(Deprecate GDrive/IDCloudHost)"]
        P1_3["6. Cegah File Yatim Cloud\n(Cloud Delete Safe)"]
    end

    subgraph P2 ["Fase P2: Skema DB & Kontrak API BFF"]
        P2_1["7. Rekonsiliasi Skema & Indeks\n(Table Name, Berkas Siswa)"]
        P2_2["8. Lengkapi Missing BFF Proxies\n(Settings, Master Tahun)"]
        P2_3["9. Fix Route Mismatch & Client Loop\n(SKL Delete, Atomic Batch)"]
    end

    subgraph P3 ["Fase P3: Worker Terpisah & Keandalan Operasional"]
        P3_1["10. Dekopel Batch ke Worker\n(Redis Queue & Worker Package)"]
        P3_2["11. Health Probes & Graceful Shutdown\n(Observability)"]
        P3_3["12. Pembenahan Backup & Restore\n(Cleanup os.TempDir, UI Admin)"]
    end

    subgraph P4 ["Fase P4: Retensi & Penyempurnaan UX"]
        P4_1["13. Otomasi Retensi & Pra-Notifikasi\n(Scheduled Purge)"]
        P4_2["14. Bersihkan Placeholder Sidebar\n(Hide Inactive Menus)"]
        P4_3["15. Redesain Tata Kelola Kelas/Tahun\n(Follow Student Upload)"]
    end

    subgraph P5 ["Fase P5: Visi Jangka Panjang"]
        P5_1["16. Portal Mandiri Siswa\n(Ijazah/SKL Self-Service)"]
        P5_2["17. Evaluasi OCR Multi-Jenjang\n(Validasi Teknis scanOcr.py)"]
        P5_3["18. Modul Lanjutan\n(Raport, Surat, Buku Induk)"]
    end

    P0_1 --> P1_1
    P0_2 --> P3_1
    P0_3 --> P2_2
    P1_1 --> P1_2
    P1_2 --> P2_2
    P1_3 --> P2_3
    P2_1 --> P2_2
    P2_2 --> P2_3
    P2_3 --> P3_1
    P3_1 --> P4_1
    P3_2 --> P4_1
    P3_3 --> P4_2
    P4_1 --> P5_1
    P4_2 --> P4_3
    P4_3 --> P5_1
    P3_1 --> P5_2
```

### Matriks Ketergantungan Antar Paket Pekerjaan:

| Paket Pekerjaan | Prasyarat Wajib (*Prerequisites*) | Komponen yang Bergantung (*Dependents*) | Ketergantungan Keputusan Owner |
|---|---|---|---|
| **P0: Keamanan Kritis** | Tidak ada (dapat dieksekusi pertama kali) | Fondasi untuk seluruh fase berikutnya | Otorisasi rotasi kredensial |
| **P1: Runtime & Storage** | P0 (Kredensial baru tersedia) | P2 (API & Database) | Arahan single-provider Dropbox (OWNER-Q-001) |
| **P2: Database & API BFF** | P1 (Storage Dropbox stabil) | P3 (Worker & Operasional) | Selesai (Rute & skema berbasis bukti) |
| **P3: Worker Terpisah** | P0 (Zip slip aman), P2 (Endpoint siap) | P4 (Scheduler Retensi), P5 (OCR) | Arahan worker terpisah (OWNER-Q-002) |
| **P3: Backup & Restore** | P1 (Kredensial DB aman) | Operasional pemeliharaan | Detail UI & hak akses admin (OWNER-Q-006) |
| **P4: Otomasi Retensi** | P3 (Worker antrean aktif) | P5 (Siklus hidup arsip stabil) | **Open Decision:** Durasi retensi & grace period (OWNER-Q-008) |
| **P4: Redesain Kelas/Tahun** | P2 (BFF terhubung) | Input data siswa | **Open Decision:** Bentuk final penyederhanaan UI (OWNER-Q-005) |
| **P5: Portal Siswa** | P0–P4 (Sistem stabil & terisolasi) | Rilis pengguna publik | Arah produk jangka panjang (OWNER-Q-003) |
| **P5: OCR Multi-Jenjang** | P3 (Worker siap menampung beban) | Pemrosesan dokumen tambahan | **Open Decision:** Hasil benchmarking teknis (OWNER-Q-009) |

---

## 14. Open Owner Decisions & Architectural Deferrals

Empat area keputusan strategis dan parameter operasional sengaja dicatat berstatus **TERBUKA (*OPEN / NOT FINAL*)** dan tidak boleh ditentukan secara sepihak oleh pelaksana teknis:

1. **Durasi Retensi Final & Kebijakan Pengecualian (OWNER-Q-008):**
   * *Status:* **OPEN DECISION / BELUM FINAL**.
   * *Konteks:* Project Owner menyetujui otomasi retensi dengan pra-notifikasi sebelum pemusnahan. Periode ~30 hari atau 1 semester yang tercatat dalam audit hanya merupakan kandidat/contoh periode. Durasi hari/bulan definitif serta aturan pengecualian arsip abadi (*permanent preservation*) belum diputuskan secara final.
2. **Detail Antarmuka & Hak Akses Backup/Restore (OWNER-Q-006):**
   * *Status:* **OPEN DECISION / BELUM FINAL**.
   * *Konteks:* Project Owner menghendaki dukungan ganda (otomasi terjadwal via skrip/sistem dan opsi eksekusi mandiri oleh administrator). Namun, rancangan detail antarmuka pengguna di web, batasan hak akses granular, dan skenario download dump ke klien belum diputuskan secara final.
3. **Bentuk Akhir Pengelolaan Master Kelas & Tahun Ajaran (OWNER-Q-005):**
   * *Status:* **OPEN DECISION / BELUM FINAL**.
   * *Konteks:* Project Owner menegaskan bahwa pengelolaan via UI terpisah bukan kebutuhan utama saat ini dan konsepnya akan diubah atau disederhanakan mengikuti input siswa. Namun, apakah UI mandiri tersebut akan dihapus sepenuhnya atau digantikan oleh komponen selektor inline belum ditetapkan secara final.
4. **Verifikasi Teknis Kemampuan OCR Multi-Jenjang (OWNER-Q-009):**
   * *Status:* **OPEN DECISION / BELUM FINAL**.
   * *Konteks:* Cakupan multi-jenjang merupakan visi produk jangka panjang. Namun, klaim kemampuan teknis parsing blangko multi-jenjang pada [`scanOcr.py`](file:///D:/arsip-digital_gemini/backend/ocr_engine/scanOcr.py) masih memerlukan pengujian benchmarking teknis aktual sebelum diimplementasikan ke produksi.

---

## 15. Implementation Governance & Safety Boundary

Untuk menjaga kepatuhan tata kelola proyek yang ketat, dokumen roadmap ini menetapkan batasan keamanan mutlak:

* **TIDAK MENGOTORISASI PERUBAHAN SOURCE CODE:** Dokumen ini tidak memberikan izin untuk mengedit, menambah, atau memodifikasi file kode sumber Go, Next.js, Python, atau script lainnya.
* **TIDAK MENGOTORISASI PERUBAHAN DATABASE:** Dokumen ini tidak mengizinkan eksekusi DDL, DML, migration, atau perubahan skema pada database MySQL.
* **TIDAK MENGOTORISASI ROTASI KREDENSIAL:** Pencatatan kebutuhan rotasi kredensial pada dokumen ini tidak mengizinkan modifikasi file `.env` atau `backend/env_copy` saat ini.
* **TIDAK MENGOTORISASI PENGHAPUSAN STORAGE DRIVER:** Meskipun Owner telah mengarahkan penghapusan Google Drive dan IDCloudHost mock di masa depan, penghapusan fisik file driver dilarang keras dilakukan selama fase audit ini.
* **TIDAK MENGOTORISASI AKTIVASI ATAU PEMINDAHAN WORKER:** Package `backend/worker` dan antrean Redis tidak boleh diaktifkan atau dipindahkan pada sesi audit.
* **TIDAK MENGOTORISASI DEPLOYMENT:** Dokumen ini tidak mengizinkan build kontainer, deployment staging, atau rilis produksi.
* **MEMERLUKAN PERSETUJUAN TERPISAH:** Seluruh tindakan perbaikan teknis yang tercantum dalam fase P0 hingga P5 wajib menunggu persetujuan resmi dan penugasan batch implementasi terpisah dari Project Owner.

---

## 16. Roadmap Status

* **Discovery Phase 21:** `COMPLETE`
* **Roadmap Document (`16-future-roadmap.md`):** `FORMALIZED BY AUDIT PHASE`
* **Implementation State:** `NOT STARTED`
* **Owner Open Decisions:** `REMAIN OPEN / PENDING OWNER SPECIFICATION`
* **Audit Source Code Governance:** `STRICT READ-ONLY`
