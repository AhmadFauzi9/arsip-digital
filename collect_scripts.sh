#!/bin/bash

OUTPUT_FILE="all_my_scripts.txt"
SEPARATOR="<--############################## -->"

# Hapus file output lama jika ada
> "$OUTPUT_FILE"

echo "Mengumpulkan semua file skrip ke dalam $OUTPUT_FILE..."

# Temukan semua file, kecuali yang diabaikan
find . -type f \
    ! -path "./venv/*" \
    ! -path "./.venv/*" \
    ! -path "./.next/*" \
    ! -path "./frontend/.next/*" \
    ! -path "./node_modules/*" \
    ! -path "./frontend/node_modules/*" \
    ! -path "./docs/*" \
    ! -path "./.git/*" \
    ! -path "./temp/*" \
    ! -path "./tmp/*" \
    ! -name "$OUTPUT_FILE" \
    ! -name "all_my_scripts.txt" \
    ! -name "*.mod" \
    ! -name "*.sum" \
    ! -name "*.json" \
    ! -name "*.http" \
    ! -name "*.txt" \
    ! -name "*.svg" \
    ! -name "*.png" \
    ! -name "*.ico" \
    ! -name "*.gitignore" \
    ! -name "*copy*"\
    -print0 | while IFS= read -r -d $'\0' file; do
    echo "Menambahkan: $file"
    echo "$SEPARATOR FILE: $file $SEPARATOR" >> "$OUTPUT_FILE"
    cat "$file" >> "$OUTPUT_FILE"
    echo -e "\n" >> "$OUTPUT_FILE"
done

echo "Selesai. Semua skrip telah dikumpulkan di $OUTPUT_FILE."
