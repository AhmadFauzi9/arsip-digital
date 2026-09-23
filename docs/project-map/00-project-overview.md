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

## Pengecualian Eksplisit dari Pembacaan Luas

Tidak ada artefak `node_modules`, `.next`, `vendor`, `dist`, `build`, cache, direktori temporer, atau artefak dependensi ter-generate yang dibaca secara luas. Berkas-berkas tersebut hanya akan diinspeksi jika bukti kode sumber secara spesifik memerlukannya.

## Berkas Bukti (Evidence)

- `frontend/package.json`
- `backend/go.mod`
- `backend/main.go`
- `backend/routes/routes.go`
- `backend/routes/authRoutes.go`
- inventaris tingkat atas dari `rg --files`
