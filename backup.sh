#!/bin/bash

# --- KONFIGURASI ---
# Folder Tujuan di Disk D (WSL membaca D: sebagai /mnt/d/)
TARGET_DIR="/mnt/d/arsip-digital-backup"

# --- PROSES ---
echo "=========================================="
echo "Memulai Backup ke Disk D..."
echo "Sumber: $(pwd)"
echo "Tujuan: $TARGET_DIR"
echo "=========================================="

# 1. Buat folder tujuan di D: jika belum ada
if [ ! -d "$TARGET_DIR" ]; then
    echo "Folder tujuan belum ada. Membuat folder..."
    mkdir -p "$TARGET_DIR"
fi

# 2. Jalankan RSYNC
# --delete-excluded : HAPUS file di tujuan jika file tersebut ada di daftar exclude
rsync -av --delete --delete-excluded \
--no-perms --no-owner --no-group \
--exclude 'node_modules' \
--exclude '.next' \
--exclude 'venv' \
--exclude '.venv' \
--exclude '.git' \
./ "$TARGET_DIR"

echo "=========================================="
echo "✅ Backup Selesai! Data tersimpan di D:\arsip-digital-backup"
echo "=========================================="

# sebelum di eksekusi beri izin dulu 
# chmod +x backup.sh