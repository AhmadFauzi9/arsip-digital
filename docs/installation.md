# ⚙️ Panduan Instalasi – Arsip Digital

Dokumen ini menjelaskan langkah-langkah untuk menjalankan proyek `arsip-digital` secara lokal untuk keperluan pengembangan atau testing.

---

## 1. Persyaratan Sistem

- OS: Linux/Windows/WSL
- Go ≥ v1.18
- Python ≥ 3.8
- MySQL ≥ 5.7
- Node.js (untuk frontend)
- Git
- Redis (opsional, untuk caching/session)

---

## 2. Clone Repositori

```bash
git clone https://github.com/AhmadFauzi9/arsip-digital.git
cd arsip-digital
```

## 3. Backend Setup (Go)

### a. Install Dependency

```bash
cd backend
go mod tidy
```

### b. Buat File .env

Isi dengan konfigurasi seperti:

```env
DB_USER=root
DB_PASSWORD=12345
DB_HOST=localhost
DB_PORT=3306
DB_NAME=arsip-digital

GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_DRIVE_PARENT_FOLDER_ID=...
GOOGLE_DRIVE_TRASH_FOLDER_ID=...

OCR_PYTHON_PATH=python3
OCR_SCRIPT_PATH=./ocrScan.py

MAX_UPLOAD_SIZE_MB_FILE_IJAZAH=2
```

Sesuaikan nilai-nilai dengan konfigurasi lokalmu.

### c. Jalankan Server

```bash
go run main.go
```

Server akan berjalan di localhost:8083 (default).

## 4. Setup Python Environment (OCR)

Jalankan skrip setup_ocr_env.sh:

```bash
bash setup_ocr_env.sh
```

Jika gagal, jalankan manual:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

## 5. Frontend Setup

### a. Jalankan Langsung (Static)

Cukup buka file HTML di frontend/templates/\*.html via browser lokal, atau serve dengan:

```bash
cd frontend
python3 -m http.server 5500
```

### b. Alternatif: Integrasi ke backend via /public

Pindahkan HTML/JS/CSS ke dalam folder public backend jika dibutuhkan satu-port deployment.

## 6. Buat Database MySQL

```sql
CREATE DATABASE arsip_digital CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Lalu jalankan migrasi otomatis jika sudah disiapkan di kode Go (models/).

## 7. Redis (Opsional)

Jika ingin menggunakan Redis:

```bash
sudo apt install redis
redis-server
```

Atur .env:

```env
REDIS_ADDR=localhost:6379
```

## 8. Jalankan Aplikasi

- Backend: go run main.go
- Frontend: buka browser ke localhost:<port>
- Upload dan OCR akan otomatis berjalan jika konfigurasi benar

### 9. Troubleshooting

- 401 Google OAuth: Pastikan redirect URI terdaftar di Google Console.
- OCR gagal: Cek path Python dan OCR script (ocrScan.py).
- File tidak masuk GDrive: Pastikan token OAuth valid dan folder ID benar.
