
# 📘 Panduan Instalasi OCR untuk Arsip Digital

Dokumentasi ini menjelaskan langkah-langkah lengkap untuk menyiapkan **lingkungan Python (venv)** beserta semua dependensi sistem dan Python yang dibutuhkan agar fitur **OCR (Optical Character Recognition)** di proyek *arsip-digital* dapat berjalan dengan baik.

---

## 🔧 1. Persiapan Awal

Pastikan Anda sudah memiliki:
- **Python 3.12** terinstall di sistem.
- **Akses sudo** (untuk install package sistem seperti tesseract-ocr).
- **Git Bash/Terminal** untuk menjalankan perintah.

---

## 📂 2. Script Otomatis: `setup_venv.sh`

Agar instalasi lebih mudah, buat script bernama **`setup_venv.sh`** di root proyek (`/home/jipau/arsip-digital`) dengan isi berikut:

```bash
#!/bin/bash
set -e

# Path project
PROJECT_DIR="/home/jipau/arsip-digital"
VENV_DIR="$PROJECT_DIR/venv"

echo "=== Hapus virtualenv lama ==="
rm -rf "$VENV_DIR"

echo "=== Buat virtualenv baru dengan Python 3.12 ==="
cd "$PROJECT_DIR"
python3.12 -m venv venv

echo "=== Aktifkan virtualenv ==="
source venv/bin/activate

echo "=== Upgrade pip ==="
pip install --upgrade pip

echo "=== Install paket Python dasar ==="
pip install pillow pytesseract

echo "=== Buat requirements.txt (jika belum ada) ==="
cat > requirements.txt <<EOF
pillow
pytesseract
pdf2image
packaging
PyMuPDF
opencv-python
EOF

echo "=== Install paket Python dari requirements.txt ==="
pip install -r requirements.txt

echo "=== Install dependensi sistem untuk Tesseract OCR ==="
sudo apt-get update
sudo apt-get install -y tesseract-ocr tesseract-ocr-ind tesseract-ocr-eng

echo "=== Selesai! ==="
echo "Virtualenv siap dipakai. Jalankan dengan:"
echo "source $VENV_DIR/bin/activate"
```

---

## 📝 3. Penjelasan Script

1. **Menghapus virtualenv lama**
   ```bash
   rm -rf "$VENV_DIR"
   ```
   Supaya lingkungan lama yang mungkin korup/hilang dependensi dibersihkan.

2. **Membuat virtualenv baru**
   ```bash
   python3.12 -m venv venv
   ```
   Membuat environment Python terisolasi agar package tidak bentrok dengan sistem.

3. **Aktifkan virtualenv**
   ```bash
   source venv/bin/activate
   ```
   Semua perintah `pip` setelah ini hanya berlaku di dalam venv.

4. **Upgrade pip**
   ```bash
   pip install --upgrade pip
   ```
   Agar pip mendukung instalasi library terbaru.

5. **Install paket dasar**
   - `pillow`: library untuk manipulasi image (dibutuhkan untuk OCR).
   - `pytesseract`: wrapper Python untuk mengakses binary `tesseract-ocr`.

6. **Membuat `requirements.txt`**
   Berisi semua dependensi Python yang dibutuhkan proyek:
   - `pillow` → manipulasi gambar.
   - `pytesseract` → OCR dengan Tesseract.
   - `pdf2image` → konversi file PDF ke image sebelum OCR.
   - `packaging` → digunakan oleh pustaka lain untuk versi parsing.
   - `PyMuPDF` → ekstraksi teks dan image dari PDF.
   - `opencv-python` → preprocessing gambar (resize, threshold, dll).

7. **Install dependensi Python dari `requirements.txt`**
   ```bash
   pip install -r requirements.txt
   ```

8. **Install dependensi sistem**
   ```bash
   sudo apt-get install -y tesseract-ocr tesseract-ocr-ind tesseract-ocr-eng
   ```
   - `tesseract-ocr` → engine utama OCR.
   - `tesseract-ocr-ind` → paket bahasa Indonesia.
   - `tesseract-ocr-eng` → paket bahasa Inggris.

---

## ✅ 4. Menjalankan Script

1. Simpan file `setup_venv.sh`.
2. Beri izin eksekusi:
   ```bash
   chmod +x setup_venv.sh
   ```
3. Jalankan script:
   ```bash
   ./setup_venv.sh
   ```

---

## 🔍 5. Tes Instalasi

Setelah selesai, aktifkan venv dan coba jalankan Python:

```bash
source venv/bin/activate
python
>>> import pytesseract
>>> from PIL import Image
>>> pytesseract.get_tesseract_version()
>>> pytesseract.image_to_string(Image.new("RGB", (100, 100)))
```
Jika tidak ada error, berarti OCR sudah siap digunakan.

---

## 📌 Catatan Tambahan
- Jika nanti ada kebutuhan library lain, cukup tambahkan ke `requirements.txt` lalu jalankan:
  ```bash
  pip install -r requirements.txt
  ```
- Pastikan `ocrScan.py` selalu dijalankan di dalam virtualenv (`source venv/bin/activate`).

---

🚀 Dengan mengikuti panduan ini, sistem OCR untuk arsip ijazah dijamin bersih, stabil, dan siap dipakai.
