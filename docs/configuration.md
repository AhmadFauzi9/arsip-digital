# 🔧 Konfigurasi Aplikasi – Arsip Digital

Dokumen ini menjelaskan seluruh variabel konfigurasi yang digunakan di file `.env` untuk menjalankan backend dan fitur tambahan seperti Google Drive dan OCR.

---

## 1. Konfigurasi Database

| Variabel      | Deskripsi                           |
| ------------- | ----------------------------------- |
| `DB_USER`     | Username database MySQL             |
| `DB_PASSWORD` | Password untuk user MySQL           |
| `DB_HOST`     | Host database, default: `localhost` |
| `DB_PORT`     | Port database, default: `3306`      |
| `DB_NAME`     | Nama database yang digunakan        |

> **Contoh:**

```env
DB_USER=root
DB_PASSWORD=12345
DB_HOST=localhost
DB_PORT=3306
DB_NAME=arsip_digital
```

## 2. Konfigurasi Google Drive (OAuth & Folder)

| Variabel                      | Deskripsi                                     |
| ----------------------------- | --------------------------------------------- |
| GOOGLE_CLIENT_ID              | Client ID dari Google Cloud Console           |
| GOOGLE_CLIENT_SECRET          | Client Secret dari Google Cloud Console       |
| GOOGLE_DRIVE_PARENT_FOLDER_ID | Folder utama tempat semua dokumen disimpan    |
| GOOGLE_DRIVE_TRASH_FOLDER_ID  | Folder tempat file yang dihapus (soft-delete) |

Contoh:

```env
GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-secret-here
GOOGLE_DRIVE_PARENT_FOLDER_ID=123ABCabcXYZ
GOOGLE_DRIVE_TRASH_FOLDER_ID=456DEFdefUV
```

## 3. Konfigurasi Upload

| Variabel                       | Deskripsi                                              |
| ------------------------------ | ------------------------------------------------------ |
| MAX_UPLOAD_SIZE_MB_FILE_IJAZAH | Batas maksimum ukuran file PDF (MB) per dokumen ijazah |

Contoh:

```env
MAX_UPLOAD_SIZE_MB_FILE_IJAZAH=2
```

## 4. Konfigurasi OCR (Scan Dokumen)

| Variabel        | Deskripsi                                               |
| --------------- | ------------------------------------------------------- |
| OCR_PYTHON_PATH | Path ke Python interpreter (default: python3)           |
| OCR_SCRIPT_PATH | Path ke file ocrScan.py (default: ./backend/ocrScan.py) |

Contoh:

```env
OCR_PYTHON_PATH=python3
OCR_SCRIPT_PATH=./backend/ocrScan.py
```

## 5. Redis (Opsional)

| Variabel   | Deskripsi                                                             |
| ---------- | --------------------------------------------------------------------- |
| REDIS_ADDR | Alamat Redis jika menggunakan session cache (default: localhost:6379) |

Contoh:

```env
REDIS_ADDR=localhost:6379
```

## 6. Catatan

- Semua file .env hanya dibaca di sisi backend (Go).
- Pastikan file .env berada di root folder backend (./backend/.env).
- Jangan commit file .env ke GitHub (tambahkan ke .gitignore).
