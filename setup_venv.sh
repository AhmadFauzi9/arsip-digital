#!/bin/bash

#find docs/ -type f \( -name "*.html" -o -name "*.js" -o -name "*.css" -o -name "*.md" \) -exec echo "==== {} ====" \; -exec cat {} \; > isi_docs.txt

#find controllers -type f '(' -name "*.html" -o -name "*.js" -o -name "*.css" -o -name "*.md" -o -name "*.go" ')' -exec echo "==== {} ====" \; -exec cat {} \; > isi_controllers.txt

# Pastikan file bisa dieksekusi:
## chmod +x setup_venv.sh

# Jalankan scriptnya:
## ./setup_venv.sh

# Menggunakan tree ke File TXT dengan Pengecualian
## tree -I 'node_modules|.venv|.next|docs' > struktur_folder.txt

# Menggunakan tree ke File TXT dengan Pengecualian dan Filter Copy
## tree -I 'node_modules|.venv|.next|docs|documentation|*copy*|*.svg|*.png' > struktur_folder.txt

set -e

# Path project
PROJECT_DIR="/home/jipau/arsip-digital"
# UBAH DISINI: Tambahkan titik didepan venv
VENV_DIR="$PROJECT_DIR/.venv"

echo "=== Hapus virtualenv lama ==="
rm -rf "$VENV_DIR"

echo "=== Buat virtualenv baru (.venv) dengan Python 3.12 ==="
cd "$PROJECT_DIR"
# UBAH DISINI: Menggunakan .venv
python3.12 -m venv .venv

echo "=== Aktifkan virtualenv ==="
# UBAH DISINI: Source ke .venv
source .venv/bin/activate

echo "=== Upgrade pip ==="
pip install --upgrade pip

echo "=== Install paket Python dasar ==="
pip install pillow pytesseract

echo "=== Buat requirements.txt (Overwrite) ==="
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
# Sudo mungkin akan meminta password
sudo apt-get update
sudo apt-get install -y tesseract-ocr tesseract-ocr-ind tesseract-ocr-eng

echo "=== Selesai! ==="
echo "Virtualenv (.venv) siap dipakai. Jalankan dengan:"
echo "source .venv/bin/activate"