# Ringkasan Proyek (Project Overview)

## Ruang Lingkup Audit dan Kebijakan Bukti

Dokumen ini disusun berdasarkan checkout repositori pada `D:\arsip-digital`, yang diinspeksi pada tanggal 2026-09-19. Kode sumber, konfigurasi, dependensi, skema basis data, dan data bersifat read-only untuk audit ini. Hanya direktori `docs/project-map/` yang menjadi ruang penulisan.

Klasifikasi bukti yang digunakan di seluruh audit:

- **TERKONFIRMASI** — didukung langsung oleh kode sumber/konfigurasi/skema aktif saat ini.
- **TERINDIKASI** — didukung oleh bukti repositori yang kuat namun belum lengkap.
- **BELUM DAPAT DIPASTIKAN** — bukti yang tersedia belum dapat membedakan alternatif-alternatif yang memungkinkan.
- **TIDAK DITEMUKAN** — tidak ditemukan setelah pemeriksaan yang relevan; ini bukan bukti ketiadaan di luar checkout repositori ini.

## Identitas Repositori

- **Nama proyek:** ARSIP DIGITAL (TERKONFIRMASI dari modul Go `arsip-digital/backend`, nama direktori, dan label dokumentasi yang ada).
- **Root repositori untuk audit ini:** `D:\arsip-digital` (TERKONFIRMASI).
- **Riwayat Git:** **TIDAK DITEMUKAN pada checkout ini.** `git status` dan `git log` keduanya melaporkan bahwa direktori ini bukan repositori Git. Oleh karena itu, kesimpulan historis harus didasarkan pada berkas fisik yang ada di checkout, bukan pada riwayat commit.

## Struktur Tingkat Atas

| Path | Tujuan yang Teramati | Perlakuan Audit |
|---|---|---|
| `frontend/` | Aplikasi web Next.js, halaman, API route handlers, komponen UI, aset | Dalam lingkup |
| `backend/` | HTTP API Go/Gin, model GORM, kontroler, middleware, helper storage/OCR, worker | Dalam lingkup |
| `documentation/` | Situs dokumentasi Docusaurus yang ada termasuk Markdown turunan kode sumber | Dalam lingkup sebagai bukti historis/dokumentasi; tidak mengungguli kode sumber runtime aktif |
| `arsip_digital_backup.sql` | Dump MySQL, snapshot skema/data historis | Dalam lingkup untuk pemetaan basis data; tidak pernah di-restore atau dieksekusi |
| `backup.sh`, `collect_scripts.sh`, `setup_venv.sh`, `requirements.txt` | Skrip operasional/pengembang dan dependensi Python | Dalam lingkup |
| `struktur_folder.txt` | Snapshot struktur berkas sebelumnya | Bukti pendukung saja |
| `docs/project-map/` | Dokumentasi khusus audit | Output audit yang dapat ditulis (*writable*) |

## Rekonstruksi Awal Tujuan Sistem

**TERINDIKASI:** Aplikasi ini merupakan sistem pengarsipan digital berorientasi sekolah. Bukti mencakup modul backend dan rute frontend untuk `ijazah`, `skl`, `berkas_siswa`, roll-over tingkat/kelas, pengarsipan, trash/restore, log unggahan, dan data master sekolah. Institusi spesifik, kebijakan operasional yang dimaksudkan, dan target pengguna produksi definitif belum dapat dikonfirmasi pada tahap awal ini.

## Snapshot Teknologi Runtime Terkonfirmasi

| Lapisan | Bukti | Teknologi Aktual yang Teramati |
|---|---|---|
| Frontend | `frontend/package.json` | Next.js 15.5.2, React 19.1.0, JavaScript, ESLint, SheetJS/xlsx |
| Backend | `backend/go.mod`, `backend/main.go` | Go 1.24, Gin 1.10.1, GORM 1.30.0 |
| Basis Data | `backend/go.mod`, `backend/main.go` | Driver MySQL GORM; migrasi otomatis GORM saat startup server |
| Autentikasi | `backend/go.mod`, registrasi rute | Library JWT dan bcrypt; middleware Gin/zona peran (implementasi menunggu peninjauan lanjutan) |
| Cache/status | `backend/go.mod`, `backend/main.go` | Dependensi Redis dan inisialisasi koneksi (penggunaan menunggu peninjauan lanjutan) |
| Berkas/storage | dependensi dan berkas helper | Dropbox SDK, Google API, dan helper IDCloudHost tersedia; provider aktif belum diverifikasi |
| OCR | `backend/ocr_engine/` | Aplikasi Python OCR tersedia; pemanggilan aktif belum diverifikasi |

## Arsitektur Fitur Terkini (Batch 11 - 15 Remediated)

```mermaid
flowchart TD
    subgraph S1 ["1. Client Request & Proteksi Rate Limiting"]
        Req["Pengguna / Admin Mengirim Request (Upload / Mutasi / Login)"]
        RL{"RateLimiter Middleware\n(Redis / In-Memory)\n5 Login/m, 60 Global API/m"}
        Req --> RL
        RL -- Melebihi Batas --> E429["HTTP 429 Too Many Requests\n('Terlalu banyak permintaan...')"]
        RL -- Lolos --> AuthChk{"AuthMiddleware\n& RBAC Role Verification"}
    end

    subgraph S2 ["2. Unggahan & Auto-Seed Master Data"]
        AuthChk -- Terverifikasi --> UpCtrl["Upload Controller\n(Berkas Siswa / Ijazah / SKL)"]
        UpCtrl --> AutoSeed["Auto-Seed Master Data Engine\n(master_kelas & master_tahun_ajarans)"]
        AutoSeed --> SaveDB[("MySQL Database Transaction\n(Simpan Dokumen & FK kelas_id)")]
    end

    subgraph S3 ["3. Audit Trail Logging Asynchronous"]
        SaveDB -. Goroutine Non-Blocking .-> AuditLog["LogAudit Helper (recover protected)\n(User, Action, Module, IP, Target, Detail)"]
        AuditLog --> InsertAudit[("Tabel audit_logs")]
    end

    subgraph S4 ["4. Agregasi Dashboard & Pemantauan Real-Time"]
        DashReq["Akses Klien (/dashboard & /home)"]
        DashReq --> DashStats["DashboardStats Controller Engine\n(Agregasi Siswa, Rombel, Trend 7 Hari)"]
        SaveDB -. Data Baru .-> DashStats
        DashStats --> DashUI["Visualisasi Interaktif (Recharts)\n& Security Status Card"]
        InsertAudit -. Riwayat Mutasi .-> AuditUI["Viewer Log Audit (/settings/audit)"]
    end
```

### 1. Upload & Auto-Seed Master Data (Batch 11 & 12)
Alur unggahan berkas siswa secara otomatis mengekstrak informasi tingkat dan rombel kelas (misal: "7A") serta tahun ajaran. Jika data master belum ada di tabel `master_kelas` atau `master_tahun_ajarans`, sistem melakukan auto-seeding transaksional yang aman dan menautkan foreign key `kelas_id` secara otomatis.

### 2. Manajemen Master Data & Excel Export (Batch 12 - 14)
Halaman `/settings/master` menyediakan manajemen visual tabulasi untuk:
- Status aktif tahun ajaran (eksklusif 1 tahun aktif).
- Pemetaan wali kelas terhadap rombongan belajar.
- Ekspor spreadsheet server-side format `.xlsx` menggunakan library `xuri/excelize/v2`.

### 3. Dashboard Statistik & Visualisasi Real-Time (Batch 14)
Endpoint terpusat `/api/dashboard/stats` mengagregasi volume berkas terunggah, tren mingguan, status kelengkapan KK/Ijazah berkas siswa, serta alert dini kelas tanpa wali kelas, yang divisualisasikan dengan Recharts.

### 4. Proteksi Rate Limiting & Audit Trail (Batch 15 - SEC-RATE-01 & TD-AUDIT-01)
- **Rate Limiting:** Mencegah brute-force pada `POST /api/login` (5 percobaan/menit) dan abuse pada seluruh endpoint API (60 req/menit) dengan fallback memori lokal jika Redis tidak aktif.
- **Audit Logging:** Seluruh mutasi berkas (CREATE, UPDATE, DELETE, RESTORE, PERMANENT_DELETE), ekspor data, dan login terekam secara non-blocking ke tabel `audit_logs` dan dapat dipantau di `/settings/audit`.

## Pengecualian Eksplisit dari Pembacaan Luas

Tidak ada artefak `node_modules`, `.next`, `vendor`, `dist`, `build`, cache, direktori temporer, atau artefak dependensi ter-generate yang dibaca secara luas. Berkas-berkas tersebut hanya akan diinspeksi jika bukti kode sumber secara spesifik memerlukannya.

## Berkas Bukti (Evidence)

- `frontend/package.json`
- `backend/go.mod`
- `backend/main.go`
- `backend/routes/routes.go`
- `backend/routes/authRoutes.go`
- inventaris tingkat atas dari `rg --files`

