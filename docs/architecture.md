# 🏗️ Arsitektur Sistem – Arsip Digital

Gambaran Umum
Aplikasi Arsip Digital terdiri dari tiga komponen utama:

```css
┌────────────┐        ┌────────────┐        ┌────────────────┐
│  Frontend  │──────▶│   Backend   │──────▶│  Google Drive   │
└────────────┘        └────────────┘        └────────────────┘
 HTML/CSS/JS          Go (Gin Gonic)          Cloud Storage
```

## 1. Frontend

Dibangun menggunakan HTML, CSS, JavaScript
Menggunakan modular script, seperti:

- uploadBatchIjazah.js
- formatterHelper.js

UI menampilkan form upload, monitoring batch, trash, dsb.
Mengakses API backend via fetch()/XHR

## 2. Backend

Dibangun dengan Golang menggunakan Gin Framework
Berfungsi untuk:

- Mengelola otentikasi dan role
- Menyimpan data ke MySQL
- Berinteraksi dengan Google Drive API
- Menangani OCR (Optical Character Recognition) parsing

Struktur folder umum:

```css
backend/
├── controllers/
├── routes/
├── services/
├── models/
└── main.go
```

## 3. Database

Menggunakan MySQL
Tabel penting:

- users — data pengguna dan role
- arsip — metadata file
- log_upload — status batch upload

## 4. Integrasi Google Drive

- Otentikasi menggunakan Google OAuth 2.0
- Upload file ke folder yang sudah diatur di akun GDrive
- Folder bisa dipisah per jenis arsip
- Error umum: 401 (jika token invalid/expired)

## 5. Jaringan dan Akses

- Server backend berjalan di VPS
- Frontend bisa diakses via IP internal (misal: Tailscale 100.x.x.x)
- Tidak perlu port-forwarding publik
- Mendukung akses melalui jaringan internal (intranet)

## 6. Diagram Sederhana

```plaintext
[Client Browser]
      ↓
[Frontend (JS/HTML)]
      ↓ AJAX/Fetch
[Backend (Go)]
      ↓
[Google Drive + DB]

```

```

```
