# 📦 Dependency & Library – Arsip Digital

Dokumen ini mencantumkan semua dependency penting yang digunakan dalam proyek `arsip-digital`, baik di sisi **backend (Go)**, **OCR (Python)**, maupun **frontend (JavaScript)**.

---

## 🟦 Backend – Golang

Gunakan `go mod tidy` untuk menginstall otomatis dari `go.mod`.

| Library                                 | Fungsi                                |
| --------------------------------------- | ------------------------------------- |
| `github.com/gin-gonic/gin`              | Framework HTTP utama                  |
| `gorm.io/gorm` & `gorm.io/driver/mysql` | ORM untuk MySQL                       |
| `github.com/joho/godotenv`              | Membaca file `.env`                   |
| `github.com/agnivade/levenshtein`       | Pencocokan nama fuzzy dari hasil OCR  |
| `github.com/go-redis/redis/v8`          | (Opsional) Redis cache/session        |
| `encoding/json`                         | Parsing hasil OCR JSON                |
| `os/exec`                               | Menjalankan script Python OCR dari Go |

> ❗ Semua dependency sudah didefinisikan dalam file `go.mod`.

---

## 🐍 OCR – Python

File utama: `backend/ocrScan.py`

### Dependency:

| Library         | Fungsi                                               |
| --------------- | ---------------------------------------------------- |
| `pytesseract`   | Melakukan OCR (Tesseract)                            |
| `Pillow`        | Manipulasi dan konversi gambar                       |
| `pdf2image`     | Ekstrak gambar dari PDF                              |
| `opencv-python` | Pra-pemrosesan gambar untuk meningkatkan akurasi OCR |

### Instalasi:

```bash
pip install -r backend/requirements.txt
```

Contoh isi requirements.txt:

```nginx
pytesseract
pdf2image
Pillow
opencv-python
```

💡 Tesseract harus sudah terinstall di sistem secara global.

## Frontend – JavaScript

Aplikasi frontend menggunakan HTML/JS/CSS murni. Tidak ada framework seperti React/Vue.

### Struktur:

| File                                 | Fungsi                               |
| ------------------------------------ | ------------------------------------ |
| frontend/js/modules/upload-batch.js  | Upload ijazah batch                  |
| frontend/js/modules/upload-ijazah.js | Upload satuan                        |
| frontend/js/modules/ijazah.js        | Manajemen daftar arsip               |
| frontend/js/helper/formatter.js      | Format teks, uppercase, kapitalisasi |
| frontend/js/helper/modal.js          | Tampilkan konfirmasi dan alert       |
| frontend/js/helper/monitoring.js     | Monitoring progres upload batch      |

⚠️ Semua JavaScript jalan di browser tanpa bundler (seperti Webpack), jadi tidak ada dependency npm.

## 🔁 Lainnya

- Redis (opsional) — untuk menyimpan session cache
- Google OAuth & Drive API — untuk upload & pengelolaan dokumen di cloud

## 📝 Tips

- Cek go.mod untuk versi library Go
- Cek requirements.txt untuk Python
- Tambahkan ke .gitignore: venv/, .env, tmp/, \*.log, dll
