---
sidebar_position: 1
title: Environment Setup
sidebar_label: .env
---

# 🛠️ Konfigurasi Environment

<Highlight color="#1a846dff">**File Path:** `backend/.env`</Highlight>

Dokumen ini menjelaskan secara detail setiap variabel lingkungan (_environment variables_) yang digunakan dalam file `.env`. File ini mengatur koneksi database, integrasi penyimpanan cloud (Dropbox/Google Drive), keamanan, dan pengaturan OCR.

:::danger PENTING
File `.env` berisi informasi sensitif seperti Password Database, API Keys, dan Private Keys. **Jangan pernah mengunggah file ini ke repositori publik.**
:::

## 1. Konfigurasi Database (MySQL)

Bagian ini mengatur koneksi aplikasi Backend (Go) ke server database MySQL.

```ini
############################################################
# CONFIGURASI DATABASE
############################################################
DB_HOST=localhost
DB_PORT=3306
DB_USER=jipau
DB_PASSWORD=J1pauG!ft123
DB_NAME=arsip-digital
```

**Penjelasan Detail:**

| Variabel       | Penjelasan                                  | Contoh                             |
| -------------- | ------------------------------------------- | ---------------------------------- |
| `DB_HOST=`     | Alamat IP atau hostname server MySQL.       | `localhost` atau `www.domain.com ` |
| `DB_PORT=`     | Port default MySQL.                         | `3306`                             |
| `DB_USER=`     | Username database atau tabel MySQL          | `root` atau `admin_sekolah`        |
| `DB_PASSWORD=` | Password database atau tabel MySQL          | `Rahasia!23`                       |
| `DB_NAME=`     | Nama database atau tabel yang telah dibuat. | `arsip-digital`                    |

---

## 2. Konfigurasi Redis (Caching)

Redis digunakan sebagai "Ingatan Jangka Pendek" (RAM) untuk menyimpan data sementara (caching) dan mengelola antrean pekerjaan latar belakang (background jobs), seperti proses upload massal.

```
############################################################
# CONFIGURASI REDIS
# Untuk koneksi ke server Redis (digunakan untuk caching)
############################################################
REDIS_ADDR=localhost:6379
# Jika menggunakan password, isi di bawah ini
# REDIS_PASSWORD=your_redis_password
# Nomor database Redis (default: 0)
# REDIS_DB=0
# Jumlah koneksi maksimal dalam pool (default: 10)
REDIS_POOL_SIZE=10
```

**Penjelasan Detail:**

| Variabel           | Penjelasan                                                                                                                                               | Contoh                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `REDIS_ADDR=`      | Alamat IP atau Alamat server Redis (Host:Port).                                                                                                          | `localhost:6379` atau `www.domain.com:6379 ` |
| `REDIS_PASSWORD=`  | Password Redis. Kosongkan jika berjalan di lokal tanpa password..                                                                                        | `""` (Kosong)                                |
| `REDIS_DB=`        | Index Database Redis. Redis memiliki 16 laci penyimpanan logis (0-15).                                                                                   | `0`                                          |
| `REDIS_POOL_SIZE=` | Jumlah maksimal koneksi yang dijaga tetap terbuka (Connection Pool). Semakin tinggi angkanya, semakin banyak proses upload simultan yang bisa ditangani. | `10`                                         |

:::info Tips
Jika Redis Anda berjalan di Docker standar tanpa konfigurasi khusus, biasanya tidak memerlukan password. Biarkan `REDIS_PASSWORD` dalam keadaan terkomentar (ada tanda #) atau kosong.
:::

---

## 3. Pemilihan Storage (Penyimpanan)

Aplikasi ini mendukung multi-storage. Tentukan penyimpanan utama di sini.

```
############################################################
# STORAGE TYPE DEFAULT
############################################################
DEFAULT_STORAGE_TYPE=DROPBOX
```

- Pilihan Valid: `DROPBOX`, `GOOGLE_DRIVE`, `IDCLOUDHOST`.
- Fungsi: Menentukan ke mana file Ijazah/SKL akan diupload pertama kali.

---

## 4. Dropbox Integration (OAuth 2.0)

### Dropbox Integration

Konfigurasi ini menggunakan **Refresh Token** (`DROPBOX_REFRESH_TOKEN`). Berbeda dengan Access Token biasa yang kedaluwarsa dalam 4 jam, token ini memungkinkan aplikasi backend untuk mengakses Dropbox kapan saja (Offline Access) tanpa perlu login ulang manual.

```
############################################################
# KONFIGURASI DROPBOX
############################################################
DROPBOX_APP_KEY=royygt49j3pco0o
DROPBOX_APP_SECRET=mv6ny81dg1magii
DROPBOX_REFRESH_TOKEN=oXdHm0s3AEsAAAAAAAAAAZFyPJFJc7yGgq9IKzzg0R9IF9cvplclx1SszFNsYKny
DROPBOX_ACCESS_TOKEN=
```

### Cara Membuat App di Dropbox Developers

Untuk integrasi dengan Dropbox anda perlu membuat aplikasi di Dropbox telebih dahulu dengan langka-langkah berikut ini:

1. Pergi ke [Dropbox Developers](https://www.dropbox.com/id/developers).
2. Klik Create App.
3. Choose an API → Pilih `Scoped access`.
4. Choose the type of access you need → Pilih `App folder`.
5. Name your app → Isi nama aplikasi Anda (misal: `ArsipDigital-Sekolah`).
6. Lalu tekan `Create app`.
7. Setelah aplikasi dibuat, masuk ke tab `Permissions` dan centang opsi berikut:
   - `files.content.write`
   - `files.content.read`
   - `files.metadata.write`
   - `files.metadata.read`
8. Klik **Submit** di bagian bawah untuk menyimpan perubahan permission.
9. Salin **App Key** dan **App Secret** dari tab Settings ke file `.env` Anda.
10. Setelah membuat aplikasi di Dropbox, sekarang anda bisa menuju langkah berikutnya untuk mendapatkan refresh token

### Cara Mendapatkan Refresh Token

Setelah **App Key** dan **Secret** terisi di `.env`, Anda perlu melakukan otorisasi satu kali untuk mendapatkan token permanen.

1. Jalankan tool helper di terminal proyek:

```go
jipau@Jipau:~/arsip-digital$ go run main.go dropbox-oauth
```

2. Ikuti instruksi login di browser, lalu salin token yang muncul di terminal ke variabel `DROPBOX_REFRESH_TOKEN`.

:::tip
**Panduan Detail Helper** Jika Anda bingung dengan alur tool di atas, silakan baca penjelasan teknis lengkapnya di halaman **[Dropbox OAuth Helper](./03-dropbox-oauth-helper.md)**.
:::

### Konfigurasi Folder Dropbox

Menentukan nama folder tujuan di dalam akun Dropbox Admin.

```
DROPBOX_MAIN_FOLDER=/Arsip Ijazah
DROPBOX_TRASH_FOLDER=/Trash Arsip Ijazah
DROPBOX_SKL_FOLDER=/Arsip SKL
DROPBOX_TRASH_SKL_FOLDER=/Trash Arsip SKL
DROPBOX_MAIN_FOLDER_BERKAS=/Arsip Berkas Siswa
DROPBOX_TRASH_FOLDER_BERKAS=/Trash Arsip Berkas Siswa
```

### Google Drive Service Account

Digunakan jika `DEFAULT_STORAGE_TYPE=GOOGLE_DRIVE`. Ini menggunakan akun robot `(Service Account)` yang "meminjam" `(impersonate)` hak akses admin sekolah.

```
############################################################
# KONFIGURASI GOOGLE DRIVE
############################################################
DRIVE_IMPERSONATION_EMAIL="admin-dummy@sekolah-percontohan.sch.id"
GOOGLE_CREDENTIALS_JSON='{
  "type": "service_account",
  "project_id": "dummy-project-998877",
  "private_key_id": "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0",
  "private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDhXzJqL8P0N1mY\nK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7Vz\nQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp\n2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A\n9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJq\nL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N\n1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6\nR7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQ\nX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2\nmQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9\nXzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL\n8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1\nmYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R\n7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX\n9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2m\nQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9X\nzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8\nP0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1m\nYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7V\nzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A9XzJqL8P0N1mYK6R7VzQX9L\np2mQ5A9XzJqL8P0N1mYK6R7VzQX9Lp2mQ5A\n-----END PRIVATE KEY-----\n",
  "client_email": "dummy-service-account@dummy-project-998877.iam.gserviceaccount.com",
  "client_id": "123456789012345678901",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
  "client_x509_cert_url": "https://www.googleapis.com/robot/v1/metadata/x509/dummy-service-account%40dummy-project-998877.iam.gserviceaccount.com",
  "universe_domain": "googleapis.com"
}'
```

:::warning
Format JSON Wajib Satu Baris Variabel `GOOGLE_CREDENTIALS_JSON` sangat sensitif terhadap format. Anda harus mengambil isi file JSON dari Google Cloud Console, lalu menghapus semua enter/baris baru sehingga menjadi satu baris panjang (compact/minified).
:::

Variabel `GOOGLE_CREDENTIALS_JSON` berisi seluruh data otentikasi Service Account dalam format JSON satu baris. Ini memungkinkan aplikasi untuk:

1. Membuat folder secara otomatis.
2. Mengupload file tanpa persetujuan user manual (server-to-server).
3. Menggunakan kuota penyimpanan dari akun `DRIVE_IMPERSONATION_EMAIL`.

:::tip Troubleshooting JSON
Jika terjadi error parsing JSON pada Google Drive, pastikan tidak ada _newline_ (enter) yang terputus di dalam string `private_key` selain karakter `\n`. Format harus minified (satu baris panjang).
:::

**Contoh Format yang Benar:**

`GOOGLE_CREDENTIALS_JSON='{ "type": "service_account", ... }'`

**Manajemen Folder Drive:**

Anda bisa membiarkan ID kosong (aplikasi akan membuat folder otomatis), atau isi ID jika folder sudah ada.

```
# Folder Ijazah
DRIVE_TARGET_FOLDER_NAME=Arsip Ijazah
DRIVE_TARGET_FOLDER_ID=1RB-zGSSL07UZAa62Qvvuf02aXGcqE3S6

# Folder Sampah
GOOGLE_DRIVE_TRASH_FOLDER_NAME=Trash Arsip Ijazah
GOOGLE_DRIVE_TRASH_FOLDER_ID=1G4rTfFRejQyWhXO79hSGKESGfUawz8cC
```

**Penjelasan Detail:**

DEFAULT_STORAGE_TYPE: Menentukan driver penyimpanan aktif. Mengubah nilai ini akan mengubah logika penyimpanan file baru, namun tidak menghapus file lama di storage lain.

---

## 5. Keamanan & Utilitas Sistem

### 1. Keamanan JWT

Digunakan untuk menandatangani token sesi login siswa & guru.

```
JWT_SECRET=1234567890_super_password_jwt.ku_yang_paling_susah_ditebak
```

- Wajib: Isi dengan string acak yang panjang dan rumit agar sesi login tidak mudah dibajak.

### 2. Integrasi Python OCR

Backend Go akan memanggil script Python untuk membaca teks pada Ijazah (OCR).

```
OCR_SCRIPT_PATH=/home/jipau/arsip-digital/backend/ocr_engine/main_controller.py
OCR_PYTHON_PATH=/home/jipau/arsip-digital/.venv/bin/python
```

`OCR_PYTHON_PATH`: Harus mengarah ke file binary python di dalam folder Virtual Environment (.venv), bukan python global laptop/server. Ini memastikan library seperti `pytesseract` atau `opencv` terbaca dengan benar.

### 3. Limitasi Upload

Batas ukuran file maksimal dalam satuan Megabyte (MB).

```
MAX_UPLOAD_SIZE_MB_FILE_IJAZAH=2
MAX_UPLOAD_SIZE_MB_FILE_SKL=1
MAX_UPLOAD_SIZE_MB_BERKAS_SISWA=1
```

### 4. Validasi Instalasi

Setelah file `.env` selesai dibuat, jalankan perintah berikut untuk memastikan aplikasi dapat membaca konfigurasi tanpa error:

```
# Cek koneksi database dan environment
go run main.go
```

Jika muncul log ✅ Koneksi Database Berhasil, maka konfigurasi `.env` Anda sudah benar.

---
