# 🧭 Panduan Penggunaan – Arsip Digital

Dokumen ini memberikan panduan bagaimana pengguna dapat menjalankan fitur-fitur utama dari aplikasi `arsip-digital` baik sebagai operator, admin, atau user biasa.

---

## 1. Login & Register

- Pengguna dapat mendaftar melalui halaman `/register`
- Masukkan nama, email, password, dan role (`admin`, `operator`, dll)
- Setelah registrasi berhasil, login melalui `/login`
- Token akan disimpan di `localStorage` dan digunakan untuk akses API

---

## 2. Upload Ijazah Satuan

**Halaman:** `/upload-ijazah`

### Langkah:

1. Isi formulir data siswa: Nama, NISN, Tempat & Tanggal Lahir, Kelas, Tahun Lulus, dll
2. Unggah file PDF ijazah
3. Klik tombol **Upload**
4. Jika NISN sudah ada, akan muncul opsi untuk _update data lama_

> 📎 Data akan otomatis diunggah ke Google Drive dan metadata disimpan ke database.

---

## 3. Upload Ijazah Batch (Massal)

**Halaman:** `/upload-batch`

### Syarat File:

- **Excel** (`.xlsx`) berisi data siswa
- **ZIP** (`.zip`) berisi file PDF ijazah

### Langkah:

1. Pilih file Excel dan ZIP
2. Klik **Upload**
3. Proses akan:
   - Mengekstrak ZIP
   - Menjalankan OCR untuk nama/NISN
   - Mencocokkan dengan Excel
   - Menyimpan yang valid, dan mencatat yang gagal
4. Lihat progres upload di progress bar

> ❗ File gagal dicatat di log, bisa dicek untuk evaluasi.

---

## 4. Lihat Daftar Ijazah

**Halaman:** `/arsip-ijazah`

- Menampilkan daftar semua ijazah yang aktif
- Fitur pencarian berdasarkan kelas, tahun, dan keterangan
- Aksi:
  - **✎ Edit**
  - **✗ Hapus (pindah ke trash)**
  - **🗁 Download**

---

## 5. Trash (Sampah)

**Halaman:** `/trash-ijazah`

- Menampilkan ijazah yang sudah dihapus (soft delete)
- Bisa:
  - **Restore** ke aktif
  - **Hapus Permanen** dari sistem dan Google Drive

---

## 6. Backup & Restore

**Halaman:** `/backup-restore`

- Backup metadata dalam bentuk JSON
- Restore data dari file backup
- Cocok untuk keperluan migrasi data

---

## 7. Monitoring & Log

- Monitoring progres upload batch
- Log file yang gagal: `log_gagal_file_batch`
- Log perubahan metadata (edit data ijazah)

---

## 8. Logout

- Klik tombol **Logout** di sidebar
- Token akan dihapus dari `localStorage`
- Akses API akan otomatis ditolak jika token tidak valid
