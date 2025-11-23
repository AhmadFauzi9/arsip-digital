#!/bin/bash

OUTPUT_FILE="all_my_scripts.txt"
SEPARATOR="<--############################## -->"

# Hapus file output lama jika ada
> "$OUTPUT_FILE"

echo "Mengumpulkan semua file skrip ke dalam $OUTPUT_FILE..."

# Temukan semua file, kecuali yang diabaikan
find . -type f \
    ! -path "./venv/*" \
    ! -path "./node_modules/*" \
    ! -path "./.next/*" \
    ! -path "./.git/*" \
    ! -path "./temp/*" \
    ! -path "./tmp/*" \
    ! -name "$OUTPUT_FILE" \
    ! -name "perintah kumpulkan All scripts.txt" \
    ! -name "all_mys_cripts.txt" \
    ! -name "*.json" \
    ! -name "*.sh" \
    ! -name "*.mjs" \
    ! -name "*.md" \
    ! -name "*.ico" \
    ! -name "*.http" \
    ! -name "*.txt" \
    ! -name "*.svg" \
    ! -name "*.png" \
    ! -name "*.gitignore" \
    ! -name "*copy*"\
    -print0 | while IFS= read -r -d $'\0' file; do
    echo "Menambahkan: $file"
    echo "$SEPARATOR FILE: $file $SEPARATOR" >> "$OUTPUT_FILE"
    cat "$file" >> "$OUTPUT_FILE"
    echo -e "\n" >> "$OUTPUT_FILE"
done

echo "Selesai. Semua skrip telah dikumpulkan di $OUTPUT_FILE."
