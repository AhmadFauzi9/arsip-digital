# Pemetaan Basis Data (Database Map)

## Status

**TERKONFIRMASI** — Audit skema basis data melalui perbandingan DDL `arsip_digital_backup.sql`, kode sumber model `backend/models/*.go`, dan penggunaan query pada controller telah selesai dilakukan.

## Runtime Basis Data Terkonfirmasi (Confirmed Database Runtime)

- **DBMS:** MySQL (TERKONFIRMASI: `gorm.io/driver/mysql` pada `backend/go.mod` dan `backend/config/db.go`).
- **Default koneksi:** pengguna `root`, host `localhost`, port `3306`, basis data `arsip-digital`; kata sandi default kosong jika nilai environment tidak diisi (`backend/config/db.go`).
- **Manajemen skema:** server melakukan GORM `AutoMigrate` pada saat startup untuk model yang terdaftar di `backend/main.go`. Tidak ditemukan folder migrasi eksplisit; ketergantungan penuh pada AutoMigrate.
- **Snapshot:** `arsip_digital_backup.sql` adalah dump statis tertanggal 2025-12-21. Skema ini memiliki perbedaan signifikan dengan model kode saat ini (drift).

## Inventarisasi Model ke Tabel (Model-to-Table Inventory)

| Model / Sumber | Tabel (Default/Eksplisit GORM) | Tabel Dump SQL Aktual | Penilaian (Assessment) |
|---|---|---|---|
| `ArsipIjazah` | `arsip_ijazahs` | `arsip_ijazahs` | Cocok. |
| `SKL` | `skls` | `skls` | Cocok. |
| `BerkasSiswa` | `berkas_siswas` | `berkas_siswas` | Cocok nama tabel, pergeseran (drift) kolom (lihat bawah). |
| `BerkasSiswaArsip` | `berkas_siswa_arsip` (explicit) | **TIDAK DITEMUKAN** | Model baru untuk fitur pengarsipan; belum ada di dump 2025-12. |
| `BerkasSiswaTrash` | `berkas_siswa_trashes` | **TIDAK DITEMUKAN** | Model baru untuk fitur sampah; belum ada di dump 2025-12. |
| `User` | `users` | `users` | Cocok. |
| `Guru` | `gurus` | `gurus` | Cocok. |
| `Siswa` | `siswas` | `siswas` | Cocok. |
| `MasterJabatan` | `master_jabatans` | `master_jabatans` | Cocok. |
| `MasterKelas` | `master_kelas` | `master_kelas` | **BATCH 11 RESTORED:** Memiliki `tingkat` (7,8,9), `nama_kelas`, `tahun_ajaran_id` (FK `master_tahun_ajarans`), `wali_kelas_id` (FK `gurus`). |
| `MasterTahunAjaran` | `master_tahun_ajarans` | `master_tahun_ajarans` | **BATCH 11 RESTORED:** Tabel master tahun ajaran dengan `kode` unik (e.g. `'2024/2025'`) dan `is_active`. |
| `WaliKelas` | `wali_kelas` | `wali_kelas` | Cocok nama tabel, pergeseran (drift) kolom besar (lihat bawah). |
| `Setting` | `settings` | `settings` | Cocok. |
| `LogPerubahanIjazah` | `log_perubahan_ijazahs` | `log_perubahan_ijazahs` | Cocok. |
| `LogUploadFileIjazah` | `log_upload_file_ijazahs` | `log_gagal_upload_file_ijazahs` | **REMEDIATED (TD-027):** Model menentukan TableName eksplisit. |
| `LogUploadFileSKL` | `log_upload_file_skls` | `log_gagal_upload_file_skls` | **REMEDIATED (TD-027):** Model menentukan TableName eksplisit. |
| `LogUploadBatchIjazah` | `log_upload_batch_ijazahs` | `log_upload_batch_ijazahs` | Cocok. |
| `LogUploadBatchSKL` | `log_upload_batch_skls` | `log_upload_batch_skls` | Cocok. |

## Relasi Antar-Tabel Terkonfirmasi (Confirmed Relationships)

- **User 1:1 Guru/Siswa:** Melalui `user_id` dengan `CASCADE` pada tingkat basis data (tag GORM & constraint SQL terkonfirmasi).
- **Guru M:N MasterJabatan:** Melalui tabel pivot `guru_jabatans`. SQL dump mengonfirmasi keberadaan tabel ini dengan foreign key ke `gurus(id)` dan `master_jabatans(id)`.
- **MasterKelas N:1 MasterTahunAjaran:** Melalui `tahun_ajaran_id` dengan `ON DELETE SET NULL ON UPDATE CASCADE` (`fk_master_kelas_tahun`).
- **MasterKelas N:1 Guru (Wali Kelas):** Melalui `wali_kelas_id` dengan `ON DELETE SET NULL ON UPDATE CASCADE` (`fk_master_kelas_wali`).
- **ArsipIjazah / SKL / BerkasSiswa N:1 MasterKelas:** Melalui `kelas_id` dengan `ON DELETE SET NULL ON UPDATE CASCADE` (`fk_ijazah_kelas`, `fk_skl_kelas`, `fk_berkas_kelas`).
- **Log Audit:** Entitas log (perubahan/upload) menyimpan `updated_by` atau `uploaded_by` sebagai ID (uint), namun tidak ditemukan foreign key eksplisit ke tabel `users` di SQL dump (terkonfirmasi sebagai *loose relationship*).

## Pergeseran Skema Terkonfirmasi (Confirmed Schema Drift)

Perbedaan antara `arsip_digital_backup.sql` (Dump) dan `backend/models/*.go` (Kode):

| Area | Dump SQL (2025-12) | Sumber Model Saat Ini | Penilaian (Assessment) |
|---|---|---|---|
| `berkas_siswas.induk` | `varchar(20)`, Index biasa | `uniqueIndex` | **CRITICAL DRIFT:** Jika database live memiliki duplikat nomor induk, `AutoMigrate` akan gagal saat mencoba membuat unique index ini. |
| `berkas_siswas.kelas` | `varchar(10)` | `varchar(20)` | **MINOR DRIFT:** Perubahan lebar kolom. |
| Kolom `wali_kelas` | Memiliki `wali_walas`, `nama_wali_kelas`, `no_hp`, `nip_niy` | Hanya `kelas`, `tahun_ajaran`, `jumlah_siswa`, `guru_id` | **MAJOR DRIFT:** Model kode telah direfaktorisasi untuk merujuk ke profil `Guru`. Kolom lama di dump bersifat redundan/legacy. |
| Nama Tabel Log | `log_gagal_upload_file_*` | `log_upload_file_*` (default) | **CONFIRMED MISMATCH:** Model `LogUploadFileIjazah/SKL` tidak menentukan `TableName()`. GORM akan mencari tabel tanpa kata "gagal". |
| `log_perubahan_ijazahs` | Tipe data `longtext` untuk hampir semua field | `string` (default GORM adalah `longtext`/`varchar(255)`) | Cocok secara fungsional. |
| Tabel Baru (New Tables) | Tidak ada `berkas_siswa_arsip/trash` | Terdefinisi sebagai model GORM | **NEW FEATURE:** Tabel ini kemungkinan besar belum ada di database pada saat dump dibuat. |

## Audit Penggunaan Query & Kontroler (Query & Controller Usage Audit)

- **Auth Profile:** `authController.go` menggunakan transaksi GORM untuk membuat `User` dan profil `Guru`/`Siswa` secara atomik.
- **Trash Berkas Siswa:** `deleteBerkasSiswaController.go` menggunakan transaksi manual untuk memindahkan data dari `berkas_siswas` ke `berkas_siswa_trashes` (Unscoped delete pada tabel aktif) untuk membebaskan constraint unik NISN/Induk.
- **Rollover:** `berkas_siswa_rollover.go` memindahkan data ke `berkas_siswa_arsip` (bulk insert) dan memperbarui `tahun_ajaran` pada tabel aktif menggunakan `Updates(map[string]any)`.
- **Settings:** `settingsController.go` mencari berdasarkan kolom `setting_key` (bukan ID) menggunakan `Where("key = ?", req.Key)`. **Catatan:** Model `Setting` memetakan field `Key` ke kolom `setting_key` via GORM tag.

## Peringatan Cadangan Data Sensitif (Sensitive Backup Warning)

**TERKONFIRMASI:** `arsip_digital_backup.sql` berisi data pribadi riil siswa (nama, tempat/tanggal lahir), referensi file provider, dan hash sandi bcrypt. Berkas ini tidak dieksekusi dan datanya tidak direproduksi dalam dokumen audit ini.

## Berkas Bukti (Evidence)

- `backend/config/db.go`
- `backend/main.go`
- `backend/models/*.go`
- `backend/controllers/**`
- `arsip_digital_backup.sql` (17 pernyataan `CREATE TABLE` dianalisis)

