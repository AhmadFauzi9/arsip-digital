---
sidebar_position: 1
title: 01 Environment Setup
---

# 🛠️ Konfigurasi Environment

Dokumen ini panduan untuk mengatur variabel lingkungan (_environment variables_) agar aplikasi **Arsip Digital** dapat berjalan. File `.env` menyimpan konfigurasi vital seperti koneksi Database, Redis, dan kredensial Storage (Dropbox/Google Drive).

:::danger PENTING
File ini berisi **Kredensial Rahasia** (Private Keys & Tokens). Pastikan file `.env` yang asli **tidak di-commit** ke repository Git publik. Gunakan panduan ini untuk distribusi internal tim.
:::

## 1. Buat File Konfigurasi

Buat file bernama `.env` di _root directory_ proyek:

```bash
touch .env
```

## 2. Salin Konfigurasi Lengkap

Salin seluruh kode di bawah ini ke dalam file `.env` Anda. Konfigurasi ini sudah disesuaikan dengan environment production/development tim saat ini.

```ini title=".env"
############################################################
# CONFIGURASI DATABASE
############################################################
DB_HOST=localhost
DB_PORT=3306
DB_USER=jipau
DB_PASSWORD=J1pauG!ft123
DB_NAME=arsip-digital

############################################################
# CONFIGURASI REDIS
# Untuk koneksi ke server Redis (digunakan untuk caching)
############################################################
REDIS_ADDR=localhost:6379
# Jika menggunakan password, isi di bawah ini
# REDIS_PASSWORD=your_redis_password
# Nomor database Redis (default: 0)
# REDIS_DB=0

############################################################
# STORAGE TYPE DEFAULT
# Pilihan: DROPBOX | GOOGLE_DRIVE | IDCLOUDHOST
############################################################
DEFAULT_STORAGE_TYPE=DROPBOX

############################################################
# KONFIGURASI DROPBOX
# Petunjuk:
# 1. Buka [https://www.dropbox.com/developers/apps](https://www.dropbox.com/developers/apps)
# 2. Klik "Create App" → Scoped Access (Full Dropbox)
# 3. Catat App Key & App Secret dari tab Settings
# 4. Tab "Permissions" → centang:
#    files.metadata.write, files.metadata.read,
#    files.content.write, files.content.read
# 5. Jalankan: go run main.go dropbox-oauth → tukar code jadi refresh token
############################################################
DROPBOX_APP_KEY=royygt49j3pco0o
DROPBOX_APP_SECRET=mv6ny81dg1magii
# Token ini bersifat OFFLINE (Permanen), didapat dari proses OAuth
DROPBOX_REFRESH_TOKEN=oXdHm0s3AEsAAAAAAAAAAZFyPJFJc7yGgq9IKzzg0R9IF9cvplclx1SszFNsYKny
DROPBOX_ACCESS_TOKEN=

############################################################
# KONFIGURASI FOLDER DROPBOX UNTUK IJAZAH
############################################################
DROPBOX_MAIN_FOLDER=/Arsip Ijazah
DROPBOX_TRASH_FOLDER=/Trash Arsip Ijazah

############################################################
# KONFIGURASI FOLDER DROPBOX UNTUK SKL
############################################################
DROPBOX_SKL_FOLDER=/Arsip SKL
DROPBOX_TRASH_SKL_FOLDER=/Trash Arsip SKL

############################################################
# KONFIGURASI FOLDER DROPBOX UNTUK BERKAS SISWA (BARU)
############################################################
DROPBOX_MAIN_FOLDER_BERKAS=/Arsip Berkas Siswa
DROPBOX_TRASH_FOLDER_BERKAS=/Trash Arsip Berkas Siswa

############################################################
# KONFIGURASI GOOGLE DRIVE
# Menggunakan Service Account (kredensial JSON)
############################################################
# Email admin Google Workspace yang di-impersonate
DRIVE_IMPERSONATION_EMAIL=mtsalamiriyyah@mtsalamiriyyah.sch.id

# Folder Ijazah
DRIVE_TARGET_FOLDER_NAME=Arsip Ijazah
GOOGLE_DRIVE_TRASH_FOLDER_NAME=Trash Arsip Ijazah
DRIVE_TARGET_FOLDER_ID=1RB-zGSSL07UZAa62Qvvuf02aXGcqE3S6
GOOGLE_DRIVE_TRASH_FOLDER_ID=1G4rTfFRejQyWhXO79hSGKESGfUawz8cC

# Folder SKL
DRIVE_SKL_FOLDER_NAME=Arsip SKL
GOOGLE_DRIVE_TRASH_SKL_FOLDER_NAME=Trash Arsip SKL
DRIVE_SKL_FOLDER_ID=1AbCdEfGhIjKlMnOpQrStUvWxYz123456
GOOGLE_DRIVE_TRASH_SKL_FOLDER_ID=1XyZAbCdEfGhIjKlMnOpQrStUvW98765

# Kredensial Service Account (HARUS dalam satu baris/compact)
GOOGLE_CREDENTIALS_JSON='{ "type": "service_account", "project_id": "arsip-digital-465111", "private_key_id": "7291c2ebbea0a7af72dda826fac0354d9c76f0f1", "private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC+5lYU/DS9EMO7\nZNfv3ywzLzol/ZEdcplNkMZ1pq6PJ83ZZ6Qls+fW+d705X+uwjNBrcjbxlmR7QSN\ndDpt6e7aPEAax0fL7F6rbLBIPIZPJQgnMIg75Qfsem8+zbT0KWoZIgQwthqcBHx4\nuNkW0Lpf0paIGWFMlTTcWAHN9Gp7aWIjyNUvDQ8GySWK/J7qz0msMrcY+rnT2imI\n0+dW5NblwmrPWdxBZWz6uLyJmKFpQxHapBhpZ9gAcBwuybGrM00qY2LcqnbmD+Mw\n+aV6Vyv09pc7aAxeAicghRXRg029TeCJVMFLZA+dTXUVWuqwon5gIEJj3AT6PtuO\nop4DOmyxAgMBAAECggEAHdW83WG/Uk8k8AwmLXCJJWS7p0VWYS5QZE18ntWSkYAM\njW5Durq/wJrjrA2UI3lpblndOu/ofsR2wi7IlPYLJONmt2iuwWGrOApwEJIZAZSN\njiZpHEdCskQ+T6fxoHk6gjwNQJmtVfXjiDCHiSfNAP3WFeY1jTUCgm9ktM3+uFOu\nYj4PAOpRcLQXVLlQJ2FVrXJZtuzskuutmJ6adSvtgf1HimE1L/PaPB53TikUf8nG\n4Mp6KZhYjgGsCrZQroIQpUn8a11Kc2MoZxigNPxJ2s1ICZS+vVRRiyLvDDXlWqJh\nTtAajZGGBtQxVzGmFnQ3BG9ZunvRXWDIGPHAnCSg2wKBgQDl34m5aYz5ZBqEzqBL\nOPIJPgvfuT4Dy6s99QPpzx+bSka//vkoOGuiyx5R8lMMgtkCs08dfPBctgVEPPFR\nTPx72b5PS4I011Dt396AuwlNokzo9rh3NoDFUIgaMobNYP6F+6/rm4x6hasKPsRs\nkVyFQJmkZg8zuI6gv8l7fctGxwKBgQDUmNCXgSJMa+tzHTInHQNtrLkmzDULUKWU\nDccXMTT54B8jmwJzGM7yEH5Gbx85ecV7k1JbYsZu/1R8O4Sv4MatvWcJT442d+4W\n6i4xncmXnOdepCSbydB3SIjLTeHuaHBMEIOfBVtZDFTrZa2eEwTNYUzzv+bKNBNX\n+GEZrQ5YxwKBgQCznuq1UP7xWQFHyVWDsemewzbwCIWm3Zzfevcl2czuwSlrmUcD\n4KJqwKDek6XFXvFHpOkrN5dyOmD/I0fFqYyZElodB/mkZKM+XPI2UPBCE5JZb4BQ\n1uvkQrs3DUg8b5AzDao3RoKMsqomBUnjM+rBzOrBhWZXmd0JSxObRX5zvQKBgQCa\n8VT1VnQ85lqPZzPqNccN49h9Yk82k+xZX0E+seo+Qw3u0UaTw/zvhv3BL7O+G/XF\n/rUDTZX5x7U3ZdlqpZOnhGbX7ldjczzfDoXkO291RDGMVG0p7Yg1p3OrWHPVYeCW\nT2LePvU4jThG57AFiS7y0HtZGv+FVzbR4oBCSlIueQKBgDjqnc6QxfI+SKf5quB2\nOp4Al4CeKZuJb09owWIwptWbq5p1y8k0qPQr87vforvfOsMP1nxhhEJUpImFKYOB\nswVO24x0gwUZjzKJgWxVvX+GAnbSvGvTtbw3oTGGv/fIdrgoWmUhV26UEo8K39yH\nkiZrDi6ZacY4uDQMV4Exr46Y\n-----END PRIVATE KEY-----\n", "client_email": "arsip-drive-access@arsip-digital-465111.iam.gserviceaccount.com", "client_id": "114796088133254271539", "auth_uri": "[https://accounts.google.com/o/oauth2/auth](https://accounts.google.com/o/oauth2/auth)", "token_uri": "[https://oauth2.googleapis.com/token](https://oauth2.googleapis.com/token)", "auth_provider_x509_cert_url": "[https://www.googleapis.com/oauth2/v1/certs](https://www.googleapis.com/oauth2/v1/certs)", "client_x509_cert_url": "[https://www.googleapis.com/robot/v1/metadata/x509/arsip-drive-access%40arsip-digital-465111.iam.gserviceaccount.com](https://www.googleapis.com/robot/v1/metadata/x509/arsip-drive-access%40arsip-digital-465111.iam.gserviceaccount.com)", "universe_domain": "googleapis.com" }'

############################################################
# KONFIGURASI FOLDER IDCLOUDHOST
############################################################
IDCLOUDHOST_MAIN_FOLDER=/Arsip Ijazah
IDCLOUDHOST_TRASH_FOLDER=/Trash Arsip Ijazah
IDCLOUDHOST_SKL_FOLDER=/Arsip SKL
IDCLOUDHOST_TRASH_SKL_FOLDER=/Trash Arsip SKL

############################################################
# PENGAMANAN & LAINNYA
############################################################
# JWT Secret untuk validasi Token Login
JWT_SECRET=1234567890_super_password_jwt.ku_yang_paling_susah_ditebak_semoga_oke_jaya_sugih_jipau1234567890

# Path Integrasi Python (OCR)
OCR_SCRIPT_PATH=/home/jipau/arsip-digital/backend/ocr_engine/main_controller.py
OCR_PYTHON_PATH=/home/jipau/arsip-digital/.venv/bin/python

############################################################
# BATAS UKURAN FILE (Limitasi Upload)
############################################################
MAX_UPLOAD_SIZE_MB_FILE_IJAZAH=2
MAX_UPLOAD_SIZE_MB_FILE_SKL=1
MAX_UPLOAD_SIZE_MB_BERKAS_SISWA=1
```

## 3. Poin Penting Konfigurasi

### ☁️ Dropbox Integration

Konfigurasi ini menggunakan **Refresh Token** (`DROPBOX_REFRESH_TOKEN`). Berbeda dengan Access Token biasa yang kedaluwarsa dalam 4 jam, token ini memungkinkan aplikasi backend untuk mengakses Dropbox kapan saja (Offline Access) tanpa perlu login ulang manual.

### 🔑 Google Drive Service Account

Variabel `GOOGLE_CREDENTIALS_JSON` berisi seluruh data otentikasi Service Account dalam format JSON satu baris. Ini memungkinkan aplikasi untuk:

1. Membuat folder secara otomatis.
2. Mengupload file tanpa persetujuan user manual (server-to-server).
3. Menggunakan kuota penyimpanan dari akun `DRIVE_IMPERSONATION_EMAIL`.

:::tip Troubleshooting JSON
Jika terjadi error parsing JSON pada Google Drive, pastikan tidak ada _newline_ (enter) yang terputus di dalam string `private_key` selain karakter `\n`. Format harus minified (satu baris panjang).
:::

### 🐍 Python OCR Path

Pastikan `OCR_PYTHON_PATH` mengarah ke file binary python di dalam **Virtual Environment** (`.venv`), bukan python global sistem.

- **Benar:** `/home/jipau/arsip-digital/.venv/bin/python`
- **Salah:** `/usr/bin/python3`

Hal ini menjamin library khusus seperti `pytesseract` atau `opencv` terbaca dengan benar.
