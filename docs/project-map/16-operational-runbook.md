# 16. Operational Runbook & System Maintenance

> **Audit Context & Governance Notice**  
> **Target Dokumen:** `docs/project-map/16-operational-runbook.md`  
> **Audit Phase:** Batch 17 — Phase 16: Operational Runbook & System Maintenance  
> **Status Audit:** DOCUMENTATION-ONLY — VERIFIED REPOSITORY EVIDENCE  
> **Metode Pemeriksaan:** STRICT READ-ONLY STATIC CODE & CONFIGURATION INSPECTION  
> **Klasifikasi Bukti:** `TERKONFIRMASI` | `TERINDIKASI` | `BELUM DAPAT DIPASTIKAN` | `TIDAK DITEMUKAN`

---

## 1. Purpose

Dokumen ini mendokumentasikan prosedur operasional, karakteristik *runtime*, batas kegagalan (*failure boundaries*), dan perilaku pemulihan (*recovery behavior*) sistem `arsip-digital_gemini` semata-mata berdasarkan bukti kode sumber, file konfigurasi, definisi routing, dan skrip yang terdapat di dalam repositori.

Dokumen ini disusun sebagai catatan operasional berbasis bukti (*evidence-based runbook*) hasil inspeksi statis, dan **tidak mengklaim validasi runtime** pada skenario atau lingkungan di luar cakupan repositori. Dokumen ini bukan manual operasi produksi untuk infrastruktur eksternal (seperti container orchestrator, load balancer, atau daemon supervisor) yang tidak didefinisikan di dalam repositori proyek ini.

---

## 2. Scope & Evidence Boundary

Ruang lingkup dan batasan bukti yang mendasari penyusunan dokumen ini mencakup:
1. **Cakupan Repositori:** Seluruh kode sumber pada direktori `backend/` (Go, Python OCR), `frontend/` (Next.js App Router), skrip shell root (`backup.sh`, `setup_venv.sh`, `collect_scripts.sh`), file template lingkungan (`backend/env_copy`, `frontend/env copy.local`), skema DDL SQL (`arsip_digital_backup.sql`), serta seluruh dokumen audit yang telah diterbitkan pada `docs/project-map/`.
2. **Batasan Inspeksi Statis:**
   - Tidak ada proses runtime aplikasi (`go run`, `npm run dev/start`, Python interpreter) yang dieksekusi selama audit ini.
   - Tidak ada konektivitas aktif ke layanan cloud pihak ketiga (Dropbox API, Google Drive API, GCP IAM) yang dilakukan.
   - Tidak ada operasi modifikasi, migrasi skema, atau query terhadap basis data MySQL.
   - Tidak ada pengujian eksekusi pencadangan (*backup*) maupun pemulihan (*restore*) fisik yang dijalankan.
3. **Perlindungan Kerahasiaan & Data Pribadi:**
   - Seluruh nilai kunci rahasia (*JWT secret*, kunci privat RSA Service Account, refresh token OAuth2, password basis data, dan password default akun superuser) disamarkan (*strictly redacted*).
   - Nol Data Pribadi Siswa/Guru (*Personally Identifiable Information - PII*) yang direproduksi di dalam dokumen ini.
4. **Sistem Klasifikasi Bukti:**
   - **TERKONFIRMASI:** Didukung langsung oleh pembacaan kode sumber, deklarasi rute, handler controller, konfigurasi, atau skrip yang dapat diverifikasi secara statis.
   - **TERINDIKASI:** Didukung oleh pola kode atau struktur logika, namun manifestasi perilakunya di lingkungan produksi bergantung pada faktor eksternal.
   - **BELUM DAPAT DIPASTIKAN:** Ketersediaan atau perilakunya memerlukan lingkungan runtime aktif atau konektivitas pihak ketiga yang tidak dapat dibuktikan dari repositori semata.
   - **TIDAK DITEMUKAN:** Telah dicari secara sistematis pada repositori, namun implementasi atau bukti keberadaannya tidak ditemukan pada repositori yang diperiksa.

---

## 3. Operational Architecture Overview

Berdasarkan bukti repositori, topologi operasional sistem terdiri dari arsitektur *Backend-For-Frontend* (BFF) multi-tier:

```
+---------------------------------------------------------------------------------------------------+
|                                          CLIENT BROWSER                                           |
|                            (Antarmuka Pengguna / React 19 / Context API)                          |
+-------------------------------------------------+-------------------------------------------------+
                                                  | HTTP / JSON / Multipart Form-Data
                                                  v
+---------------------------------------------------------------------------------------------------+
|                                  NEXT.JS 15.5.2 BFF (:3000)                                       |
|  - Middleware: Pemeriksaan cookie 'token' dan 'last_seen'                                         |
|  - 73 API Proxy Routes (/src/app/api/**) mem-forward request ke Go Backend                        |
|  - Ketergantungan Runtime: Bergantung pada ketersediaan API Backend Go                            |
+-------------------------------------------------+-------------------------------------------------+
                                                  | HTTP / JSON (:8084 literal listen address)
                                                  v
+---------------------------------------------------------------------------------------------------+
|                                    GO 1.24 / GIN 1.10.1 BACKEND                                   |
|  - Startup Dependencies: MySQL 8.0, Redis 7, JWT_SECRET (Fatal exit jika salah satu gagal)        |
|  - Inisialisasi Boot: GORM AutoMigrate (18 model), SeedSuperuser(), Default storage_type setting  |
|  - Subprocess Execution: Python OCR CLI bridge (ScanOCR via exec.Command)                         |
|  - Background Processing: Goroutine in-process unmanaged (processBatchAsync)                      |
+---------+--------------------+--------------------+--------------------+--------------------------+
          |                    |                    |                    |
          v                    v                    v                    v
    +-----------+        +-----------+        +-----------+        +-----------+
    |   MySQL   |        |   Redis   |        |  Python   |        |   Cloud   |
    |    8.0    |        |     7     |        |    OCR    |        |  Storage  |
    |  (:3306)  |        |  (:6379)  |        | Subprocess|        | Providers |
    +-----------+        +-----------+        +-----------+        +-----------+
    | Relasional|        | Startup   |        | PyMuPDF / |        | - Dropbox |
    | GORM ORM  |        | Ping Wajib|        | Tesseract |        |   (Aktif) |
    | Connection|        | Ephemeral |        | Exec CLI  |        | - GDrive  |
    | Pool      |        | Status    |        | Venv Linux|        |   (SA Key)|
    | Unconfig. |        | TTL 1 Jam |        | Path      |        | - IDCloud |
    +-----------+        +-----------+        +-----------+        |   (Mock)  |
                                                                   +-----------+
```

### Klasifikasi Ketergantungan Operasional
- **Prasyarat Mutlak Startup (Startup Mandatory Dependencies):** Basis data MySQL 8.0, server cache Redis 7, dan variabel `JWT_SECRET`. Ketiadaan salah satu dari ketiga komponen ini menyebabkan proses backend Go berhenti seketika (*fatal shutdown / panic*).
- **Ketergantungan Runtime (Runtime Dependencies):** Subproses Python OCR (dibutuhkan saat unggah berkas batch Ijazah dan SKL) serta konektivitas API pihak ketiga (Dropbox / Google Drive saat transaksi dokumen berlangsung).
- **Integrasi Eksternal Bersyarat (Conditional Storage Integration):** Pemilihan penyedia penyimpanan berkas aktif dibaca secara dinamis dari tabel `settings` (kunci `storage_type`) atau variabel lingkungan `DEFAULT_STORAGE_TYPE`.

---

## 4. Backend Startup & Bootstrapping

### 4.1. Prasyarat Variabel Lingkungan `JWT_SECRET`
- **Kode Sumber:** [`backend/main.go:74-76`](file:///D:/arsip-digital_gemini/backend/main.go#L74-L76)
  ```go
  if config.GetEnv("JWT_SECRET", "") == "" {
      panic("JWT_SECRET environment variable is not set or is empty.")
  }
  ```
- **Perilaku Operasional:** Backend Go memvalidasi keberadaan `JWT_SECRET` pada saat inisialisasi lingkungan. Jika variabel ini tidak disetel atau bernilai string kosong, aplikasi langsung memanggil `panic` dan proses terhenti. Nilai rahasia aktual tidak ditampilkan.

### 4.2. Ketergantungan Startup MySQL
- **Kode Sumber:** [`backend/config/db.go:37-40`](file:///D:/arsip-digital_gemini/backend/config/db.go#L37-L40), [`backend/main.go:79-82`](file:///D:/arsip-digital_gemini/backend/main.go#L79-L82)
  ```go
  // config/db.go
  DB, err = gorm.Open(mysql.Open(dsn), &gorm.Config{})
  if err != nil {
      log.Fatalf("Failed to connect to database: %v", err)
  }
  // main.go
  config.ConnectDB()
  if config.DB == nil {
      panic("Database connection failed!")
  }
  ```
- **Perilaku Operasional:** Server MySQL harus dalam keadaan aktif dan dapat menerima koneksi pada `host:port` yang ditentukan oleh DSN sebelum backend Go dinyalakan. Jika koneksi gagal, `config.ConnectDB()` memanggil `log.Fatalf` yang menghentikan proses backend dengan kode keluar non-nol (`os.Exit(1)`).

### 4.3. Ketergantungan Startup Redis
- **Kode Sumber:** [`backend/config/redis.go:55-60`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L55-L60)
  ```go
  pong, err := RedisClient.Ping(ctx).Result()
  if err != nil {
      log.Fatalf("GAGAL: Tidak dapat terhubung ke Redis di %s. Error: %v", redisAddr, err)
  }
  ```
- **Perilaku Operasional:** Server Redis wajib aktif saat bootstrap. Fungsi inisialisasi melakukan perintah `Ping` langsung ke server Redis. Jika server Redis luring (*offline*) atau menolak otentikasi, backend Go memanggil `log.Fatalf`, menghentikan server secara seketika. Redis merupakan prasyarat mutlak ketersediaan backend.

### 4.4. Eksekusi GORM AutoMigrate pada Startup
- **Kode Sumber:** [`backend/main.go:100-126`](file:///D:/arsip-digital_gemini/backend/main.go#L100-L126)
  ```go
  allModels := []any{
      &models.User{}, &models.Guru{}, &models.Siswa{}, &models.MasterJabatan{},
      &models.ArsipIjazah{}, &models.LogPerubahanIjazah{}, &models.LogUploadFileIjazah{},
      &models.LogUploadBatchIjazah{}, &models.MasterKelas{}, &models.MasterTahun{},
      &models.SKL{}, &models.Setting{}, &models.LogUploadFileSKL{},
      &models.LogUploadBatchSKL{}, &models.BerkasSiswa{}, &models.WaliKelas{},
      &models.BerkasSiswaArsip{}, &models.BerkasSiswaTrash{},
  }
  if err := config.DB.AutoMigrate(allModels...); err != nil {
      log.Fatalf("Migrasi gagal: %v", err)
  }
  ```
- **Perilaku Operasional:** Backend mengeksekusi GORM AutoMigrate terhadap 18 model yang didaftarkan pada setiap siklus startup aplikasi. GORM AutoMigrate secara otomatis membuat tabel yang belum ada serta menambahkan kolom atau indeks baru sesuai definisi model struct Go. Jika proses migrasi DDL menghasilkan error, backend memanggil `log.Fatalf` dan mematikan server.

### 4.5. Port Listen Backend Go
- **Kode Sumber:** [`backend/main.go:153`](file:///D:/arsip-digital_gemini/backend/main.go#L153)
  ```go
  r.Run(":8084")
  ```
- **Perilaku Operasional:** Alamat binding port backend di-hardcode ke literal `":8084"`. Server tidak membaca variabel lingkungan `PORT` atau `APP_PORT`. Port host `:8084` harus tersedia dan tidak sedang digunakan oleh proses lain agar server dapat mengikat soket jaringan.

### 4.6. Penanganan Lingkungan Interpreter Python (Dual Context)
- **Konteks 1 — Pengecekan Paket Pip saat Boot:**
  - **Kode Sumber:** [`backend/main.go:91-96`](file:///D:/arsip-digital_gemini/backend/main.go#L91-L96)
  - Backend mengeksekusi perintah CLI `exec.Command("/home/jipau/arsip-digital/.venv/bin/python", "-m", "pip", "list")`.
  - Jika path Linux tersebut tidak ditemukan (misalnya pada Windows host), blok penanganan error hanya mencetak pesan log: `fmt.Println("Error Python Check:", err)` dan **tidak menghentikan proses startup backend**.
- **Konteks 2 — Eksekusi Engine OCR saat Runtime:**
  - **Kode Sumber:** [`backend/helper/scanOCR.go:34-35`](file:///D:/arsip-digital_gemini/backend/helper/scanOCR.go#L34-L35)
  - Eksekusi OCR membaca variabel lingkungan:
    `pythonPath := config.GetEnv("OCR_PYTHON_PATH", "python3")`
    `ocrScriptPath := config.GetEnv("OCR_SCRIPT_PATH", filepath.Join(GetRootDir(), "ocr_engine", "main_controller.py"))`
  - Pada lingkungan selain path bawaan Linux, operator dapat mengonfigurasi `OCR_PYTHON_PATH` pada file `.env` agar mengarah ke interpreter Python host yang valid.
- **Skrip Penyiapan Lingkungan Debian/Ubuntu:**
  - **Kode Sumber:** [`setup_venv.sh:19-64`](file:///D:/arsip-digital_gemini/setup_venv.sh#L19-L64)
  - Skrip ini menyediakan alur pembuatan virtual environment `.venv` menggunakan Python 3.12, instalasi paket pip (`pillow`, `pytesseract`, `pdf2image`, `packaging`, `PyMuPDF`, `opencv-python`), serta instalasi paket native `tesseract-ocr`, `tesseract-ocr-ind`, dan `tesseract-ocr-eng` melalui manajer paket `apt-get`. Repositori tidak membuktikan apakah lingkungan produksi riil menggunakan skrip ini secara otomatis.

---

## 5. Frontend Runtime & BFF

- **Versi Framework:** [`frontend/package.json:11-16`](file:///D:/arsip-digital_gemini/frontend/package.json#L11-L16) mendefinisikan dependensi `next: "15.5.2"`, `react: "19.1.0"`, `react-dom: "19.1.0"`, dan `xlsx: "^0.18.5"`. File `package.json` tidak memiliki blok deklarasi `"engines"`.
- **Skrip Operasional:**
  - `npm run dev`: Menjalankan server Next.js mode pengembangan (`next dev`).
  - `npm run build`: Mengompilasi aplikasi ke bundle produksi (`next build`).
  - `npm run start`: Menjalankan server Next.js mode produksi (`next start`).
  - `npm run lint`: Menjalankan analisis statis kode (`eslint`).
- **Binding Port Default:** Server Next.js mengikat port default `:3000` (`http://localhost:3000`).
- **Ketergantungan Runtime terhadap Backend:** Frontend mengimplementasikan 73 rute proxy App Router (`frontend/src/app/api/**`) yang meneruskan request ke URL backend yang didefinisikan pada variabel lingkungan `BACKEND_URL` (default: `http://localhost:8084`). Jika backend Go luring, request proxy akan menghasilkan kegagalan koneksi (*fetch failure*) ke klien browser.

---

## 6. Database Backup Operations

### 6.1. Skrip Sinkronisasi Berkas Sistem (`backup.sh`)
- **Kode Sumber:** [`backup.sh:1-36`](file:///D:/arsip-digital_gemini/backup.sh#L1-L36)
- **Mekanisme:** Skrip bash yang mengeksekusi utilitas `rsync` dari lingkungan WSL/Linux:
  ```bash
  rsync -av --delete --delete-excluded \
  --no-perms --no-owner --no-group \
  --exclude 'node_modules' \
  --exclude '.next' \
  --exclude 'venv' \
  --exclude '.venv' \
  --exclude '.git' \
  ./ "$TARGET_DIR" # Target: /mnt/d/arsip-digital-backup
  ```
- **Batasan Operasional:** Skrip ini adalah sinkronisasi direktori berkas statis pada sistem berkas host dan **bukan pencadangan basis data MySQL**. Skrip ini tidak menghasilkan dump data relasional atau mengeksekusi perintah SQL apa pun.

### 6.2. Pencadangan Logikal Basis Data via Controller (`BackupDatabase`)
- **Kode Sumber:** [`backend/controllers/backupController.go:15-33`](file:///D:/arsip-digital_gemini/backend/controllers/backupController.go#L15-L33)
- **Mekanisme Eksekusi:**
  1. Backend membuat file target sementara:
     `backupPath := filepath.Join(os.TempDir(), fmt.Sprintf("arsip_backup_%d.sql", time.Now().Unix()))`
  2. Backend mengeksekusi biner eksternal melalui perintah sistem:
     `cmd := exec.Command("mysqldump", "-u", "root", "-p"+os.Getenv("DB_PASSWORD"), os.Getenv("DB_NAME"))`
  3. Output biner dialirkan langsung ke file target sementara.
  4. Berkas dikirimkan ke klien HTTP sebagai lampiran unduhan via Gin:
     `c.FileAttachment(backupPath, "arsip_backup.sql")`
- **Ketergantungan Eksternal:** Operasi ini membutuhkan biner `mysqldump` terpasang dan dapat ditemukan pada variabel lingkungan `PATH` sistem operasi host. Parameter pengguna MySQL di-hardcode ke pengguna `"root"`. Nilai password dan nama basis data dibaca dari environment.

### 6.3. Siklus Hidup Berkas Dump Sementara (*Temporary Dump Lifecycle*)
- **Temuan Bukti Kode:** Pada controller `BackupDatabase`, setelah pemanggilan `c.FileAttachment(backupPath, "arsip_backup.sql")`, **TIDAK DITEMUKAN** instruksi pembersihan berkas (seperti `defer os.Remove(backupPath)` atau penghapusan terjadwal).
- **Implikasi Operasional:** Setiap kali endpoint backup diakses oleh administrator, sebuah berkas dump SQL permanen baru akan tertinggal di direktori temporer sistem operasi (`os.TempDir()`). Pembersihan berkas-berkas dump ini memerlukan tindakan housekeeping manual oleh operator sistem.

---

## 7. Database Restore Operations

- **Kode Sumber:** [`backend/controllers/backupController.go:35-59`](file:///D:/arsip-digital_gemini/backend/controllers/backupController.go#L35-L59)
- **Mekanisme Eksekusi:**
  1. Menerima multipart file unggahan dari form field `"sql_file"`.
  2. Menyimpan file unggahan ke direktori temporer:
     `savePath := filepath.Join(os.TempDir(), file.Filename)`
  3. Menyiapkan perintah CLI eksternal:
     `cmd := exec.Command("mysql", "-u", "root", "-p"+os.Getenv("DB_PASSWORD"), os.Getenv("DB_NAME"))`
  4. Mengalirkan isi berkas yang diunggah langsung ke `cmd.Stdin` biner `mysql`.
  5. Menjalankan perintah via `cmd.Run()`.
- **Batasan Validasi:** Repositori tidak menunjukkan adanya validasi sintaks SQL, validasi integritas skema, maupun verifikasi versi sebelum isi file diteruskan ke command CLI `mysql`.
- **Pembersihan Berkas Unggahan Sementara:** **TIDAK DITEMUKAN** pemanggilan `os.Remove(savePath)` setelah eksekusi selesai, sehingga berkas SQL yang diunggah tetap berada di `os.TempDir()`.
- **Ketergantungan Eksternal:** Membutuhkan ketersediaan biner CLI `mysql` pada `PATH` host, dengan parameter user di-hardcode ke `"root"`.

---

## 8. Backup/Restore Authorization

- **Kode Sumber:** [`backend/routes/authRoutes.go:84-101`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L84-L101)
  ```go
  adminZone := protected.Group("/")
  adminZone.Use(middleware.RequireRoles("superuser", "admin"))
  {
      dashboard := adminZone.Group("/dashboard")
      dashboard.GET("/backup/download", controllers.BackupDatabase)
      dashboard.POST("/backup/restore", controllers.RestoreDatabase)
  }
  ```
- **Lapisan Otorisasi Terkonfirmasi:**
  - Grup rute `protected` mewajibkan token JWT yang valid melalui `middleware.AuthMiddleware()`.
  - Grup rute `adminZone` menerapkan filter peran `middleware.RequireRoles("superuser", "admin")` yang memvalidasi peran pengguna langsung ke tabel basis data `users`.
  - Endpoint `GET /api/dashboard/backup/download` dan `POST /api/dashboard/backup/restore` secara kode dilindungi oleh kedua lapisan middleware tersebut; peran guru atau siswa ditolak dengan kode status HTTP 403 Forbidden.

---

## 9. Frontend Backup/Restore Boundary

- **Tautan Navigasi Antarmuka:** File [`frontend/src/components/Sidebar.jsx:1010-1021`](file:///D:/arsip-digital_gemini/frontend/src/components/Sidebar.jsx#L1010-L1021) mendefinisikan elemen navigasi untuk pengguna admin/superuser:
  ```jsx
  <Link href="/backup_restore" className={isActive("/backup_restore") ? "active" : ""}>
      <span className="description">Backup & Restore</span>
  </Link>
  ```
- **Ketiadaan Implementasi Halaman & Proxy:**
  - File halaman `frontend/src/app/(dashboard)/backup_restore/page.jsx` **TIDAK DITEMUKAN** pada repositori.
  - File rute proxy Next.js BFF `frontend/src/app/api/dashboard/backup/...` **TIDAK DITEMUKAN** pada repositori.
- **Batas Inferensi Operasional:** Potensi kegagalan HTTP 404 saat navigasi diakses melalui browser merupakan inferensi statis dari tidak ditemukannya implementasi halaman dan rute proxy tersebut pada repositori. Pengujian runtime HTTP 404 tidak dilakukan dalam audit ini. Fitur backup dan restore saat ini hanya dapat diakses melalui interaksi API langsung ke backend Go.

---

## 10. Batch Processing & OCR Operations

- **Peluncuran Asinkron In-Process:** Pada controller unggah batch ijazah ([`uploadBatchIjazahController.go:136`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go#L136)) dan SKL ([`uploadBatchSKLController.go:136`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_skls/uploadBatchSKLController.go#L136)), pemrosesan batch berkas diluncurkan secara in-process menggunakan goroutine:
  `go processBatchAsync(...)` dan `go processBatchSKLAsync(...)`.
- **Ketiadaan Antrean Pesan Persisten:** Tidak ditemukan antrean pesan persisten aktif (seperti RabbitMQ, Kafka, atau worker daemon mandiri).
- **Status Package `backend/worker`:** Package `backend/worker` ([`batchWorker.go`](file:///D:/arsip-digital_gemini/backend/worker/batchWorker.go), [`batchFileHandler.go`](file:///D:/arsip-digital_gemini/backend/worker/batchFileHandler.go), [`retentionCleaner.go`](file:///D:/arsip-digital_gemini/backend/worker/retentionCleaner.go)) tidak memiliki *active call site* pada repositori yang diperiksa dan tidak terhubung ke alur eksekusi aplikasi yang aktif.
- **Penyimpanan Progres di Redis:** Selama iterasi pemrosesan berkas, fungsi `updateRedisProgress` menulis status progres ke Redis dengan kunci:
  `key := "batch_progress:" + batchID`
  dengan masa berlaku tetap (*TTL*): `1 * time.Hour`.
- **Pemisahan Progres Ephemeral vs Log Permanen:**
  - **State Redis (Ephemeral):** Menyimpan persentase, total berkas, berkas terproses, jumlah sukses, dan jumlah gagal untuk kebutuhan polling antarmuka pengguna selama maksimal 1 jam.
  - **State Database (Permanen):** Setelah seluruh iterasi goroutine selesai, sebuah baris rekapitulasi permanen ditulis ke tabel MySQL `log_upload_batch_ijazahs` atau `log_upload_batch_skls`, serta rincian per berkas dicatat ke `log_upload_file_ijazahs` atau `log_upload_file_skls`.

---

## 11. Batch Recovery & Failure Boundaries

### 11.1. Eksekusi In-Process & Risiko Terminasi
Pemrosesan batch berjalan di dalam ruang memori proses Go yang sama dengan server web HTTP. Jika proses backend Go dihentikan atau mengalami crash saat goroutine batch sedang berjalan, pemrosesan batch akan berhenti seketika. Tidak ada mekanisme otomatis pada aplikasi untuk mendeteksi atau melanjutkan batch yang terputus saat aplikasi dinyalakan kembali.

### 11.2. Kedaluwarsa State Progres Redis
Kunci status progres batch di Redis memiliki TTL 1 jam. Setelah 1 jam berlalu sejak pembaruan terakhir, data progres di Redis akan dihapus secara otomatis oleh server Redis. Namun, catatan rekapitulasi permanen yang telah berhasil ditulis ke database MySQL tetap tersimpan dan tidak terhapus oleh kedaluwarsanya kunci Redis.

### 11.3. Perilaku Endpoint Status Batch
- **Kode Sumber:** [`backend/controllers/statusBatchController.go:24-27`](file:///D:/arsip-digital_gemini/backend/controllers/statusBatchController.go#L24-L27)
  ```go
  val, err := config.RedisClient.Get(context.Background(), key).Result()
  if err == redis.Nil {
      c.JSON(http.StatusNotFound, gin.H{"error": "Batch ID tidak ditemukan atau sudah kadaluarsa"})
      return
  }
  ```
- Endpoint polling `CheckBatchStatus` hanya membaca state dari Redis. Jika kunci tidak ditemukan atau telah kedaluwarsa (`redis.Nil`), endpoint langsung mengembalikan respons HTTP 404 tanpa melakukan pengecekan cadangan (*fallback*) ke tabel riwayat batch di MySQL.

### 11.4. Pembersihan Direktori Batch Sementara
- Direktori kerja sementara dibuat pada jalur relatif `tmp/batch_ijazah/<batch_id>` atau `tmp/batch_skl/<batch_id>`.
- Pembersihan direktori didaftarkan menggunakan instruksi `defer os.RemoveAll(tempDir)`.
- **Batasan Semantik:** Sesuai karakteristik eksekusi Go, pemanggilan `defer` hanya dieksekusi jika fungsi keluar secara normal atau tertangkap oleh panic recovery. Penghentian proses secara mendadak (seperti sinyal `SIGKILL`, crash sistem operasi, atau pemadaman daya) tidak akan mengeksekusi blok `defer`, sehingga subdirektori batch sementara dapat tertinggal di dalam folder `tmp/`.

### 11.5. Ketiadaan Batas Waktu (*Timeout*) Subproses OCR
- **Kode Sumber:** [`backend/helper/scanOCR.go:40-48`](file:///D:/arsip-digital_gemini/backend/helper/scanOCR.go#L40-L48)
  ```go
  cmd := exec.Command(pythonPath, ocrScriptPath, filePath)
  // ...
  err := cmd.Run()
  ```
- Pemanggilan subproses Python menggunakan `exec.Command` biasa tanpa batasan waktu (*timeout*) atau pembatalan konteks (`exec.CommandContext` tidak digunakan). Perilaku proses jangka panjang tidak dapat dipastikan hanya dari inspeksi statis.

---

## 12. Cloud Storage Operational Boundaries

Sistem mengimplementasikan abstraksi multi-penyedia penyimpanan pada [`backend/helper/storageHandler.go`](file:///D:/arsip-digital_gemini/backend/helper/storageHandler.go):

### 12.1. Dropbox
- Menggunakan pustaka resmi `dropbox-sdk-go-unofficial/v6`.
- Membutuhkan parameter lingkungan `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, dan `DROPBOX_REFRESH_TOKEN`.
- **Alur Otorisasi CLI Bawaan:** Backend Go menyediakan subperintah CLI mandiri untuk inisialisasi atau pembaruan token:
  `go run main.go dropbox-oauth`
  yang mengeksekusi [`backend/helper/dropbox.go:StartDropboxOAuth`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go) untuk memandu operator memasukkan authorization code dari peramban dan menghasilkan refresh token baru.

### 12.2. Google Drive
- Menggunakan pustaka Google API Go SDK (`google.golang.org/api/drive/v3`).
- Membutuhkan kredensial Google Service Account dengan kunci privat RSA 2048-bit yang dibaca dari variabel lingkungan `GOOGLE_PRIVATE_KEY` dan `GOOGLE_CLIENT_EMAIL` (atau file JSON kredensial).
- Ketersediaan operasional bergantung pada validitas token service account dan kuota penyimpanan pada Google Workspace tujuan.

### 12.3. IDCloudHost (Simulasi Lokal)
- Berdasarkan pemeriksaan kode pada [`backend/helper/idCloudHost.go:39`](file:///D:/arsip-digital_gemini/backend/helper/idCloudHost.go#L39), implementasi ini bukan integrasi S3 cloud nyata, melainkan menulis berkas secara lokal ke path absolut `/tmp/upload_idcloudhost/`.

### 12.4. Karakteristik Desinkronisasi Penghapusan Berkas (Storage vs DB)
- **Kode Sumber:** [`backend/controllers/arsip_ijazahs/deleteIjazahController.go:248-255`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L248-L255)
  ```go
  if ijazah.DriveFileID != "" {
      if err := helper.DeleteFile(storageType, ijazah.DriveFileID); err != nil {
          log.Printf("Gagal hapus file ID %s dari %s: %v", ijazah.DriveFileID, storageType, err)
      }
  }
  if err := config.DB.Unscoped().Delete(&ijazah).Error; err != nil {
      // ...
  }
  ```
- **Klasifikasi Perilaku Kode (TERKONFIRMASI):** Jika fungsi `helper.DeleteFile` mengalami kegagalan (misalnya karena gangguan jaringan atau batas limitasi provider), error tersebut hanya dicatat ke log konsol dan controller tetap melanjutkan penghapusan permanen baris data di database (`DB.Unscoped().Delete`).
- **Klasifikasi Konsekuensi Operasional (TERINDIKASI):** Kondisi ini berpotensi menimbulkan file yatim (*orphaned files*) pada penyimpanan cloud penyedia eksternal tanpa adanya ID referensi yang tersisa di database aplikasi. Keberadaan file yatim riil di akun cloud pengguna bergantung pada riwayat kegagalan jaringan saat runtime.

---

## 13. Health Monitoring

### 13.1. Ketiadaan Endpoint Health Check Sistem
Pencarian sistematis terhadap endpoint pemeriksaan kesehatan standar industri (`/health`, `/healthz`, `/readiness`, `/liveness`, `/live`, `/ping`) pada backend Go dan rute API Next.js menghasilkan kesimpulan:
**TIDAK DITEMUKAN pada repository yang diperiksa.**
Aplikasi tidak menyediakan probe otomatis untuk orkestrator kontainer atau pemantau ketersediaan pihak ketiga.

### 13.2. Pembedaan Endpoint Sesi Ping Pengguna
Rute [`frontend/src/app/api/session/ping/route.js:8-27`](file:///D:/arsip-digital_gemini/frontend/src/app/api/session/ping/route.js#L8-L27) mengimplementasikan perpanjangan cookie sesi peramban pengguna (`last_seen`) dengan masa kedaluwarsa 30 menit. Endpoint ini semata-mata berfungsi untuk menjaga keaktifan sesi pengguna di sisi peramban dan bukan merupakan pemantau kesehatan infrastruktur sistem.

### 13.3. Ketiadaan Pemantauan Kapasitas Sistem
Pencarian terhadap mekanisme pemantauan kapasitas penyimpanan disk lokal, metrik penggunaan memori Redis, kapasitas tabel basis data MySQL, atau kuota cloud storage menghasilkan kesimpulan:
**TIDAK DITEMUKAN pada repository yang diperiksa.**
Pemeriksaan kapasitas lingkungan harus dilakukan melalui pemantauan infrastruktur host di luar aplikasi.

---

## 14. Logging & Observability

- **Format dan Saluran Output:** Seluruh pencatatan log pada backend Go menggunakan pustaka bawaan bahasa Go (`log.Printf`, `log.Println`, `fmt.Println`) yang dialirkan langsung ke terminal keluaran standar (`stdout` / `stderr`).
- **Ketiadaan Logging Terstruktur & Rotasi Internal:** Tidak ditemukan penggunaan pustaka logging terstruktur (format JSON) maupun pustaka internal untuk rotasi berkas log (seperti `lumberjack`). Pengelolaan rotasi log di tingkat sistem operasi atau kontainer berada di luar cakupan repositori.
- **Pencatatan Informasi Sensitif pada Log (Cross-Reference Phase 15 `SEC-CONF-03`):**
  - [`backend/helper/uploadToDrive.go:74-80`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L74-L80) mencetak potongan kredensial Google Service Account ke terminal saat proses unggah berlangsung.
  - [`backend/main.go:46`](file:///D:/arsip-digital_gemini/backend/main.go#L46) mencetak kata sandi akun superuser awal ke terminal saat proses penyemaian awal berhasil.
  - Dari perspektif operasional, operator yang memantau keluaran log server memiliki akses visual langsung terhadap data kredensial tersebut. Nilai aktual kredensial dirahasiakan dalam dokumen ini.

---

## 15. Maintenance & Scheduling

Pencarian menyeluruh terhadap mekanisme eksekusi tugas pemeliharaan terjadwal di dalam kode backend Go menghasilkan kesimpulan:
- Pustaka penjadwal cron (misal: `robfig/cron`) atau perulangan `time.Ticker`: **TIDAK DITEMUKAN pada repository yang diperiksa.**
- Fungsi pembersihan data kedaluwarsa [`CleanupExpiredIjazahs()`](file:///D:/arsip-digital_gemini/backend/worker/retentionCleaner.go#L13): Tidak ditemukan registrasi atau *active call site* pada repositori yang diperiksa.
- Seluruh tugas pemeliharaan berkala (pembersihan berkas sementara, pembersihan sampah soft-delete, dan rotasi kredensial) memerlukan tindakan operasional manual dari operator sistem.

---

## 16. Graceful Shutdown

Pencarian menyeluruh terhadap penanganan sinyal penghentian sistem operasi (`os.Interrupt`, `syscall.SIGINT`, `syscall.SIGTERM`, `signal.Notify`) maupun pemanggilan metode penghentian anggun (`http.Server.Shutdown(ctx)`) pada backend Go menghasilkan kesimpulan:
**TIDAK DITEMUKAN pada repository yang diperiksa.**
Server web diinisialisasi melalui pemanggilan langsung `r.Run(":8084")` yang berjalan secara memblokir (*blocking*). Penghentian proses server oleh sistem operasi atau operator akan menghentikan eksekusi secara langsung.

---

## 17. Dependency & Failure Matrix

Matriks ketergantungan dan perilaku kegagalan operasional berbasis bukti verifikasi:

| Component | Required Dependency | Evidence | Startup/Runtime Relevance | Failure Behavior | Recovery Status |
|---|---|---|:---:|---|---|
| **Next.js BFF** | Node.js, Go Backend | [`frontend/package.json`](file:///D:/arsip-digital_gemini/frontend/package.json), [`frontend/next.config.mjs`](file:///D:/arsip-digital_gemini/frontend/next.config.mjs) | Runtime | Request API proxy mengembalikan error / respons gagal ke peramban | **MANUAL OPERATIONAL ACTION** (Operator memastikan Go backend aktif kembali; pengguna me-refresh peramban) |
| **Go / Gin Backend** | MySQL 8.0, Redis 7, `JWT_SECRET` | [`backend/main.go:74-88`](file:///D:/arsip-digital_gemini/backend/main.go#L74-L88), [`backend/config/redis.go:56-60`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L56-L60) | Startup & Runtime | **Fatal Shutdown:** Proses Go langsung berhenti seketika via `log.Fatalf` atau `panic` | **NOT IMPLEMENTED / NOT FOUND** pada repositori (Memerlukan **MANUAL OPERATIONAL ACTION** untuk menyalakan dependensi dan me-restart biner Go) |
| **MySQL 8.0** | Storage Disk, Daemon Host | [`backend/config/db.go:12-42`](file:///D:/arsip-digital_gemini/backend/config/db.go#L12-L42), [`arsip_digital_backup.sql`](file:///D:/arsip-digital_gemini/arsip_digital_backup.sql) | Startup & Runtime | Backend Go berhenti saat boot; request query database gagal saat runtime | **NOT IMPLEMENTED / NOT FOUND** pada kode aplikasi (Pemulihan dikelola oleh daemon database eksternal) |
| **Redis 7** | Memory RAM, Daemon Host | [`backend/config/redis.go:56-60`](file:///D:/arsip-digital_gemini/backend/config/redis.go#L56-L60), [`uploadBatchIjazahController.go:402`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go#L402) | Startup & Runtime | Backend Go berhenti saat boot (`log.Fatalf`); data progres batch hilang jika Redis restart | **NOT IMPLEMENTED / NOT FOUND** pada repositori (Memerlukan **MANUAL OPERATIONAL ACTION** untuk me-restart layanan Redis) |
| **Python OCR Subprocess** | Python interpreter, PyMuPDF, Tesseract native | [`backend/main.go:91-96`](file:///D:/arsip-digital_gemini/backend/main.go#L91-L96), [`backend/helper/scanOCR.go:40-61`](file:///D:/arsip-digital_gemini/backend/helper/scanOCR.go#L40-L61), [`setup_venv.sh`](file:///D:/arsip-digital_gemini/setup_venv.sh) | Runtime | `ScanOCR` mengembalikan error; status pemrosesan berkas dicatat sebagai `GAGAL` di tabel log database | **IMPLEMENTED RECOVERY (Parsial):** Kegagalan diisolasi per berkas dan dicatat ke `log_upload_file_*`; pengulangan berkas memerlukan **MANUAL OPERATIONAL ACTION** |
| **Dropbox API** | Internet, OAuth2 Refresh Token | [`backend/helper/dropbox.go`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go), [`backend/main.go:57-68`](file:///D:/arsip-digital_gemini/backend/main.go#L57-L68) | Runtime | Operasi upload/unduh dokumen Dropbox gagal dengan pesan error | **IMPLEMENTED RECOVERY (CLI):** Subperintah CLI `go run main.go dropbox-oauth` tersedia untuk memperbarui token; eksekusinya adalah **MANUAL OPERATIONAL ACTION** |
| **Google Drive API** | Internet, GCP Service Account | [`backend/helper/uploadToDrive.go`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go), [`backend/env_copy:7-35`](file:///D:/arsip-digital_gemini/backend/env_copy#L7-L35) | Runtime | Operasi upload/unduh dokumen Google Drive gagal dengan pesan error | **NOT IMPLEMENTED / NOT FOUND** pada repositori (Memerlukan **MANUAL OPERATIONAL ACTION** untuk rotasi kredensial GCP) |
| **IDCloudHost (Mock)** | Sistem berkas direktori `/tmp` | [`backend/helper/idCloudHost.go:39`](file:///D:/arsip-digital_gemini/backend/helper/idCloudHost.go#L39) | Runtime | Operasi gagal jika direktori lokal `/tmp/upload_idcloudhost` tidak dapat ditulis | **NOT IMPLEMENTED / NOT FOUND** pada repositori |

---

## 18. Operational Procedures Supported by Repository

Prosedur operasional yang **didukung langsung oleh kode dan skrip** di repositori:

### 18.1. Prosedur Penyalaan Terurut (*Ordered Startup Sequence*)
1. Pastikan server MySQL 8.0 aktif dan dapat menerima koneksi pada port konfigurasi (default `:3306`).
2. Pastikan server Redis 7 aktif dan merespons perintah ping pada port konfigurasi (default `:6379`).
3. Pastikan file `.env` pada root backend memuat nilai `JWT_SECRET`, parameter koneksi basis data, dan konfigurasi Redis.
4. Jalankan backend Go:
   ```bash
   cd backend
   go run main.go
   ```
   *(Backend akan melakukan AutoMigrate 18 model dan memastikan akun superuser awal tersedia).*
5. Jalankan frontend Next.js:
   ```bash
   cd frontend
   npm run build && npm run start
   ```

### 18.2. Prosedur Pembaruan OAuth2 Token Dropbox (CLI Mode)
1. Buka terminal di direktori backend:
   ```bash
   cd backend
   go run main.go dropbox-oauth
   ```
2. Ikuti instruksi terminal untuk membuka URL otorisasi Dropbox pada peramban.
3. Berikan izin akses pada peramban dan salin *authorization code* yang dihasilkan.
4. Tempelkan authorization code ke terminal; CLI akan mencetak `refresh_token` baru.
5. Perbarui nilai `DROPBOX_REFRESH_TOKEN` pada file `.env` dan restart backend Go.

### 18.3. Prosedur Pencadangan Basis Data via HTTP Endpoint
1. Dapatkan token JWT dengan login sebagai pengguna ber-role `superuser` atau `admin`.
2. Kirimkan request HTTP GET ke endpoint backend:
   ```bash
   curl -X GET http://localhost:8084/api/dashboard/backup/download \
     -H "Authorization: Bearer <TOKEN_JWT_ADMIN>" \
     -o arsip_backup_manual.sql
   ```
3. Berkas SQL dump akan diunduh dan disimpan secara lokal.

### 18.4. Prosedur Pemulihan Basis Data via HTTP Endpoint
1. Siapkan berkas dump SQL yang valid.
2. Kirimkan request HTTP POST multipart ke endpoint backend:
   ```bash
   curl -X POST http://localhost:8084/api/dashboard/backup/restore \
     -H "Authorization: Bearer <TOKEN_JWT_ADMIN>" \
     -F "sql_file=@arsip_backup_manual.sql"
   ```
3. Periksa respons JSON dari server (`{"message": "Restore berhasil"}`).

### 18.5. Prosedur Pemantauan Progres Batch via HTTP Polling
1. Saat mengunggah batch berkas, simpan `batch_id` yang dikembalikan oleh respons awal.
2. Lakukan polling berkala (misal: setiap 2 detik) ke endpoint:
   ```bash
   curl -X GET http://localhost:8084/api/status/batch/<batch_id>
   ```
3. Polling dapat dilakukan selama maksimal 1 jam sejak batch dimulai (masa berlaku TTL Redis).

---

## 19. Manual Operator Actions

Tindakan operasional manual yang **wajib dilakukan oleh operator** karena ketiadaan mekanisme otomatisasi di dalam repositori:

1. **Pemeliharaan dan Housekeeping Direktori Sementara (`os.TempDir()`):**
   - Operator harus menjadwalkan pembersihan berkas `arsip_backup_*.sql` dan berkas unggahan restore yang tertinggal di direktori temporer sistem operasi.
2. **Pembersihan Direktori Batch Terbengkalai (`tmp/batch_*`):**
   - Jika server backend Go mengalami crash saat proses batch unggahan berlangsung, operator harus memeriksa dan menghapus folder sementara `tmp/batch_ijazah/<batch_id>` dan `tmp/batch_skl/<batch_id>` secara manual.
3. **Audit Berkas Gagal pada Unggahan Batch:**
   - Operator atau administrator harus memeriksa tabel database `log_upload_file_ijazahs` atau `log_upload_file_skls` (atau melalui antarmuka web `/riwayat_gagal`) untuk mencatat daftar berkas yang gagal diproses oleh OCR, dan meminta guru/staf melakukan unggah ulang secara manual.
4. **Penyesuaian Jalur Lingkungan Python di Windows:**
   - Jika backend Go dijalankan di host Windows, operator wajib mendefinisikan variabel lingkungan `OCR_PYTHON_PATH` dan `OCR_SCRIPT_PATH` pada file `.env` agar mengarah ke interpreter Python Windows yang memiliki modul PyMuPDF dan Tesseract.

---

## 20. Capabilities Not Found / Not Verifiable

### 20.1. TIDAK DITEMUKAN pada Repository yang Diperiksa
1. **Endpoint Health Checks Sistem:** Tidak ada rute `/health`, `/healthz`, `/readiness`, `/live`, atau endpoint inspeksi kesehatan sistem otomatis.
2. **Mekanisme Graceful Shutdown:** Tidak ada penanganan sinyal OS (`SIGINT`/`SIGTERM`) atau pemanggilan `http.Server.Shutdown`.
3. **Implementasi Halaman & Proxy Backup/Restore Frontend:** Tidak ada file halaman `/backup_restore` pada Next.js maupun rute proxy BFF terkait.
4. **Antrean Pekerjaan Persisten & Supervisor Worker:** Tidak ada antrean pesan terkelola aktif; seluruh package `backend/worker` tidak memiliki *active call site*.
5. **Pembersihan Berkas Sementara Otomatis:** Tidak ada fungsi otomatis yang membersihkan berkas dump SQL di `os.TempDir()` atau folder batch paska-crash.
6. **Pemantauan Kapasitas Sistem (*Capacity Monitoring*):** Tidak ada kode yang memantau kapasitas penyimpanan disk, memori Redis, atau kuota cloud storage.
7. **Penjadwal Pemeliharaan Berkala (*Schedulers / Cron*):** Tidak ada penggunaan scheduler berbasis kode di backend Go.
8. **Logging Terstruktur & Rotasi Berkas Log:** Tidak ada konfigurasi internal untuk format log JSON maupun rotasi berkas log otomatis.

### 20.2. BELUM DAPAT DIPASTIKAN dari Repository yang Diperiksa
1. **Ketersediaan Biner `mysqldump` & `mysql` pada PATH Host:** Keberhasilan eksekusi backup dan restore bergantung pada ketersediaan biner MySQL pada variabel environment `%PATH%` (Windows) atau `$PATH` (Linux) host runtime.
2. **Masa Berlaku Aktif Kredensial Penyedia Cloud:** Keabsahan refresh token Dropbox dan kunci privat Google Service Account yang tersimpan pada environment memerlukan uji koneksi langsung ke server penyedia eksternal.
3. **Ketersediaan dan Performa Native Tesseract OCR:** Keberhasilan parsing dokumen oleh engine OCR Python bergantung pada instalasi biner native Tesseract beserta paket bahasa (`ind`, `eng`) pada sistem operasi host.

---

## 21. Future Recommendations

> [!NOTE]  
> **REKOMENDASI MASA DEPAN — BELUM MERUPAKAN IMPLEMENTASI REPOSITORY**  
> Seluruh poin dalam bagian ini merupakan rekomendasi arsitektural untuk pengembangan masa depan dan **belum diimplementasikan** di dalam repositori saat ini. Poin-poin ini tidak boleh dianggap sebagai fitur yang sudah ada.

1. **Implementasi Endpoint Pemeriksaan Kesehatan (*Health Probes*):**
   - Menambahkan rute `/healthz` (liveness) dan `/ready` (readiness) pada backend Go yang menguji konektivitas ping ke MySQL dan Redis secara non-fatal.
2. **Penerapan Graceful Shutdown:**
   - Membungkus router Gin ke dalam instance `http.Server` standar, mendengarkan sinyal `os.Interrupt` dan `syscall.SIGTERM` menggunakan `signal.Notify`, serta memanggil `server.Shutdown(ctx)` dengan batas waktu tenggang (*timeout drain*).
3. **Konfigurasi Batas Sambungan Basis Data (*Connection Pooling*):**
   - Mengonfigurasi `sqlDB.SetMaxOpenConns(...)`, `sqlDB.SetMaxIdleConns(...)`, dan `sqlDB.SetConnMaxLifetime(...)` pada `backend/config/db.go` untuk mencegah kejenuhan koneksi MySQL.
4. **Pembangunan Halaman Antarmuka Backup & Restore:**
   - Menyediakan halaman UI `frontend/src/app/(dashboard)/backup_restore/page.jsx` dan rute proxy BFF Next.js terkait untuk mengaktifkan kembali tautan sidebar yang saat ini tidak memiliki implementasi.
5. **Modernisasi Arsitektur Worker & Antrean Persisten:**
   - Mengaktifkan kembali antrean pesan persisten (misal: Redis Streams / Celery / asynq) untuk menggantikan goroutine *unmanaged*, dilengkapi mekanisme *automatic retry* dan batas waktu eksekusi (*timeout*).
6. **Mekanisme Rekonsiliasi Penyimpanan Cloud:**
   - Menyusun skrip audit berkala yang membandingkan daftar file fisik di Dropbox / Google Drive dengan ID berkas di database MySQL untuk mengidentifikasi dan menghapus berkas yatim (*orphaned files*).
7. **Standarisasi Logging & Rotasi Berkas:**
   - Mengadopsi logging terstruktur berformat JSON (seperti `zerolog` atau `zap`) serta mengintegrasikan pustaka rotasi log internal (`lumberjack`) atau konfigurasi `logrotate` sistem host.

---

## 22. Cross-Reference to Previous Audit Phases

Hubungan temuan operasional Phase 16 dengan dokumen audit sebelumnya:
- **Phase 15 — Security Review ([`15-security-review.md`](file:///D:/arsip-digital_gemini/docs/project-map/15-security-review.md)):**
  - Temuan `MON-HLT-04` merujuk pada `SEC-CONF-03` (pencatatan kredensial pada log). Phase 16 mengevaluasi dampak operasionalnya (kredensial terlihat oleh operator pemantau log) tanpa mengubah asesmen keamanan Phase 15.
  - Temuan `BKP-OPS-04` merujuk pada `SEC-UPLD-01` terkait ketiadaan validasi berkas SQL sebelum eksekusi CLI.
- **Phase 14 — Technical Debt Review ([`14-technical-debt.md`](file:///D:/arsip-digital_gemini/docs/project-map/14-technical-debt.md)):**
  - Menyelaraskan temuan `TD-002` (dead code package `backend/worker`), `TD-003` (goroutine unmanaged), dan `TD-006` (desinkronisasi cloud storage vs database).
- **Phase 13 — Environment & Configuration Map ([`13-environment-configuration.md`](file:///D:/arsip-digital_gemini/docs/project-map/13-environment-configuration.md)):**
  - Menyelaraskan temuan hardcoded port `:8084` (`ENV-BIND-02`) dan ketergantungan variabel `JWT_SECRET` (`ENV-VAR-01`).
- **Phase 11 — Integration Points Map ([`11-integration-points.md`](file:///D:/arsip-digital_gemini/docs/project-map/11-integration-points.md)):**
  - Menyelaraskan pemetaan batas integrasi Go $\leftrightarrow$ Python subprocess dan Go $\leftrightarrow$ Redis.
- **Phase 9 — OCR & Background Map ([`09-ocr-background-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/09-ocr-background-map.md)):**
  - Menyelaraskan alur polling status batch dan siklus hidup subproses parsing dokumen.
- **Phase 8 — Storage Map ([`08-storage-map.md`](file:///D:/arsip-digital_gemini/docs/project-map/08-storage-map.md)):**
  - Menyelaraskan arsitektur dispatcher multi-provider penyimpanan berkas.

---

## 23. Audit Limitations

Penyusunan runbook ini dibatasi secara tegas oleh prinsip-prinsip berikut:
1. **Hanya Inspeksi Statis:** Seluruh temuan didasarkan pada penelusuran kode sumber dan file konfigurasi. Tidak ada pengujian dinamis yang dijalankan.
2. **Ketiadaan Validasi Runtime:**
   - Tidak ada pengujian proses boot atau shutdown nyata.
   - Tidak ada pengujian crash atau kegagalan koneksi Redis/MySQL secara simulasi runtime.
   - Tidak ada pengujian eksekusi biner `mysqldump` atau `mysql` yang dilakukan pada basis data fisik.
   - Tidak ada pengujian konektivitas riil ke API Dropbox atau Google Drive.
   - Tidak ada pengujian kinerja atau ketahanan pemrosesan OCR Python terhadap berbagai variasi dokumen PDF.
3. **Ketiadaan Akses ke Infrastruktur Produksi:** Konfigurasi tingkat sistem operasi host (seperti daemon systemd, alokasi memori kontainer Docker, aturan firewall, atau konfigurasi cron host) berada di luar batas repositori ini dan tidak diasumsikan keberadaannya.

---

## 24. Phase 16 Conclusion

Berdasarkan bukti statis yang telah diverifikasi secara ketat pada repositori `D:\arsip-digital_gemini`:
1. **Terkonfirmasi Ada:** Prosedur bootstrapping backend Go memiliki prasyarat kritis mutlak terhadap ketersediaan MySQL, Redis, dan `JWT_SECRET`; inisialisasi mengeksekusi GORM AutoMigrate (18 model) dan seeding superuser; endpoint pencadangan dan pemulihan basis data CLI native tersedia di backend dan dilindungi otorisasi JWT/role admin; pemantauan progres batch berkas menggunakan Redis dengan masa berlaku TTL 1 jam; serta mode CLI mandiri untuk otorisasi OAuth Dropbox tersedia pada kode sumber.
2. **Terkonfirmasi Tidak Ditemukan:** Repositori tidak memiliki endpoint health check sistem (`/healthz`), tidak memiliki mekanisme *graceful shutdown*, tidak memiliki implementasi halaman antarmuka web Next.js untuk Backup & Restore, tidak memiliki antrean pesan persisten aktif, tidak memiliki pembersihan berkas dump sementara otomatis, tidak memiliki pemantauan kapasitas penyimpanan, tidak memiliki scheduler/cron berbasis kode, dan tidak memiliki rotasi log internal.
3. **Belum Dapat Dipastikan:** Ketersediaan biner native `mysqldump`/`mysql` pada variabel environment `PATH` host serta validitas kredensial cloud eksternal memerlukan lingkungan runtime aktif untuk diverifikasi.
4. **Karakteristik Operasional:** Sebagian besar tugas pemulihan paska-kegagalan (*incident recovery*) dan pemeliharaan rutin saat ini bertumpu pada **tindakan manual operator (*manual operator actions*)** dan belum terotomatisasi di tingkat aplikasi.
