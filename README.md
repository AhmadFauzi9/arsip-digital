# 📚 ARSIP DIGITAL — Sistem Manajemen Dokumen Digital & Rombel Sekolah

Sistem informasi manajemen arsip digital berbasis web untuk tata kelola dokumen sekolah (Ijazah, SKL, Dokumen Berkas Siswa/KK, Rombongan Belajar, dan Data Guru) dengan arsitektur **Go (Gin + GORM)** di sisi backend dan **Next.js 15 (React 19 + App Router)** di sisi frontend.

---

## 🚀 Panduan Menjalankan Aplikasi (Getting Started)

### 1. Prasyarat Lingkungan (Prerequisites)
- **Go:** Versi 1.22 atau 1.24+
- **Node.js:** Versi 18+ atau 20+ (Rekomendasi Node 20 / 22 LTS) & npm
- **Database:** MySQL 8.0+ (Nama DB default: `arsip_digital`)
- **Redis:** (Opsional) Redis server pada port 6379 untuk cache & rate limiter (fallback ke in-memory token bucket jika Redis tidak aktif).

### 2. Konfigurasi Basis Data (.env)
Pastikan MySQL service berjalan dan buat database:
```sql
CREATE DATABASE IF NOT EXISTS arsip_digital;
```

Konfigurasi berkas `backend/.env`:
```env
PORT=8084
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=arsip_digital
JWT_SECRET=rahasia-kunci-jwt-arsip-digital-super-aman-2026
REDIS_ADDR=127.0.0.1:6379
FRONTEND_URL=http://localhost:3000
```

Konfigurasi berkas `frontend/.env.local`:
```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_BACKEND_URL=http://localhost:8084
BACKEND_URL=http://localhost:8084
```

### 3. Menjalankan Backend (Go Engine)
```bash
cd backend
go mod tidy
go run main.go
```
*Server Go akan otomatis menjalankan AutoMigrate skema tabel dan melakukan auto-seed akun superuser jika database kosong.*  
Output sukses:
```
[GIN-debug] Listening and serving HTTP on :8084
```

### 4. Menjalankan Frontend (Next.js Application)
```bash
cd frontend
npm install
npm run dev
```
Buka browser di `http://localhost:3000`.

---

## 🔐 Kredensial Superuser Default (Initial Access)

Saat database pertama kali diinisialisasi, sistem secara otomatis men-seed akun administratif utama:

| Parameter | Akun Development | Akun Seeder Default |
|---|---|---|
| **Username** | `Jipau` | `superuser` |
| **Password** | `jipau` | `superuser123` |
| **Role** | `superuser` / `admin` | `superuser` |
| **Status Akun** | Aktif | Aktif |

> [!IMPORTANT]
> Segera perbarui password default atau kelola pengguna tambahan melalui menu **Settings > Access Management** setelah instalasi produksi pertama.

---

## 🌟 Ringkasan Fitur & Roadmap Rekayasa (Batch 1 - 15)

Aplikasi telah melalui siklus perbaikan teknis (*Technical Debt Remediation & Feature Hardening*) secara menyeluruh dari Batch 1 hingga Batch 15:

### 🛡️ Keamanan & Infrastruktur (Batch 1 - 6, 12, 15)
- **CORS Hardening:** Whitelist ketat asal domain terpercaya (`localhost:3000`, `localhost:3001`, `FRONTEND_URL`), bebas eksploitasi origin reflection.
- **Zip Slip Mitigation:** Sanitasi `filepath.Clean` pada unzipper file batch arsip untuk mencegah serangan path traversal dan arbitrary file write.
- **Rate Limiting (SEC-RATE-01):** Pembatasan brute-force pada endpoint `POST /api/login` (5 percobaan/menit per IP) dan limiter global API (60 req/menit per user/IP) dengan respon standar HTTP 429.
- **Audit Trail & Security Logs (TD-AUDIT-01):** Engine pencatatan riwayat terpusat untuk setiap aksi mutasi sensitif (upload, update, delete, restore, permanent delete, ekspor excel, dan login).
- **Session Management:** Cookie otentikasi HttpOnly dengan enkripsi JWT, proteksi CSRF same-origin defense, dan validasi role berbasis database real-time.

### 📁 Manajemen Arsip Digital & Berkas Siswa (Batch 1 - 8)
- **Arsip Ijazah & SKL:** Unggah satuan, unggah arsip batch ZIP, ekstraksi latar belakang dengan worker status, preview dokumen in-browser, dan pengunduhan ZIP per rombel.
- **Arsip Berkas Siswa:** Pelacakan kelengkapan berkas siswa (Ijazah SD, Kartu Keluarga, Akta), filter per tingkat (Kelas 7, 8, 9), dan fitur arsip/kelulusan kelas 9.
- **Trash & Soft Delete Lifecycle:** Siklus hidup dokumen transparan (Soft Delete -> Trash Bin -> Restore -> Permanent Delete).

### 🏫 Relasi Data Master & Auto-Seed Minimalis (Batch 9 - 13)
- **Normalisasi Relasi Kelas & Tahun:** Skema tabel `master_kelas` dan `master_tahun_ajarans` terintegrasi dengan foreign key `kelas_id` dan `tahun_ajaran_id` (CASCADE / SET NULL).
- **Auto-Seeding Transaksional:** Unggahan dokumen siswa secara otomatis mendeteksi dan menginisialisasi master rombel kelas serta master tahun ajaran jika belum ada di database.
- **Halaman Pengaturan Master Data (`/settings/master`):**
  - Tab 1: Manajemen Tahun Ajaran & switch satu tahun ajaran aktif.
  - Tab 2: Penugasan Wali Kelas ke rombongan belajar.
  - Tab 3: Ringkasan statistik master data sekolah.
- **Ekspor Excelize Server-Side:** Unduh laporan master kelas & master tahun ajaran dalam format spreadsheet `.xlsx` menggunakan library Go `excelize/v2`.

### 📊 Dashboard Statistik & Monitoring (Batch 14 - 15)
- **Dashboard Global Real-Time (`/dashboard` & `/home`):**
  - 4 Kartu Metrik Utama: Total Siswa, Total Guru, Total Rombel Kelas, dan Tahun Ajaran Aktif.
  - Grafik Donut & Bar Status Unggah: Perbandingan berkas Ijazah & SKL terunggah vs belum, serta tingkat kelengkapan dokumen siswa.
  - Grafik Tren Unggah 7 Hari: Visualisasi interaktif volume berkas masuk mingguan berbasis Recharts.
  - Alert Penugasan: Deteksi otomatis kelas yang belum memiliki wali kelas aktif.
  - Kartu Integritas & Keamanan: Indikator live status Rate Limiter dan tautan langsung ke Audit Trail.
- **Halaman Log Audit (`/settings/audit`):**
  - Tampilan tabel kronologis aktivitas pengguna.
  - Filter interaktif berdasarkan Modul (SKL, IJAZAH, BERKAS_SISWA, MASTER_KELAS, MASTER_TAHUN, USER, AUTH).
  - Filter berdasarkan Aksi (CREATE, UPDATE, DELETE, RESTORE, PERMANENT_DELETE, EXPORT, LOGIN).
  - Pencarian fleksibel dan pagination dinamis (10, 20, 50, 100 entri per halaman).

---

## 📁 Struktur Direktori Utama

```
arsip-digital/
├── backend/
│   ├── config/              # Inisialisasi DB MySQL, Redis, & Environment
│   ├── controllers/         # Handler endpoint HTTP Gin (Auth, Master, Dashboard, Audit, dll)
│   ├── helper/              # Audit logger, ZIP extractor, Excel generator, uploader
│   ├── middleware/          # Rate limiter, Auth JWT, RBAC permission, CORS
│   ├── migrations/          # DDL migrasi skema database
│   ├── models/              # Model data GORM (User, Guru, MasterKelas, AuditLog, dll)
│   ├── routes/              # Registrasi route & endpoint mapping Gin
│   └── main.go              # Entrypoint server Go & database auto-migrate
├── frontend/
│   ├── src/app/             # Next.js App Router (Halaman & BFF API Routes)
│   │   ├── (dashboard)/     # Layout & Halaman Dashboard, Master, Audit, Arsip
│   │   └── api/             # BFF Proxy Handlers dengan session validation
│   ├── src/components/      # Komponen UI modular (Sidebar, Navbar, Table, Dashboard Widgets)
│   ├── src/context/         # React Context (UserContext, SidebarContext)
│   ├── src/styles/          # CSS modular & tema aplikasi
│   └── src/utils/           # Client/server auth helpers, API base configuration
└── docs/
    └── project-map/         # Dokumentasi audit, matriks teknis, dan roadmap 10 fitur
```

---

## 📜 Lisensi & Hak Cipta
Hak Cipta © 2026 Tim Pengembang Arsip Digital Sekolah. Seluruh hak cipta dilindungi undang-undang.
