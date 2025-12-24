---
sidebar_position: 39
title: Validasi & Normalisasi Input
sidebar_label: validation.js
Slug: Arsip-Digital/frontend/src/utils/validation
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/utils/validation.js`</Highlight>

`validation.js` adalah **pusat aturan validasi** untuk input pengguna di sisi frontend. Tujuannya:

- Menjaga **konsistensi aturan** (misalnya NISN 10 digit, format tahun lulus berurutan)
- Menghindari “aturan tersebar” di banyak komponen
- Memberikan pesan error yang **spesifik** sesuai urutan field pada form

File ini dipakai langsung oleh form upload arsip (ijazah/SKL) melalui fungsi `validateArchiveForm(form, file, maxFileSizeMB)`.

---

## ✅ Apa Saja yang Diatur di Sini

### 1) Konstanta & Regex Validasi
- `NISN_REGEX` → memastikan NISN **10 digit angka**
- `TAHUN_REGEX` → mendukung format tahun `YYYY-YYYY` atau `YYYY/YYYY` (dipakai untuk kasus tertentu)
- `MAX_FILE_SIZE` dan `MAX_BATCH_FILE_SIZE` → batas ukuran file (default)

Catatan: Untuk **arsip single** (PDF), batas ukuran file pada akhirnya diambil dari parameter `maxFileSizeMB` di `validateArchiveForm` (bukan `MAX_FILE_SIZE`).

---

### 2) Utilitas Teks
- `toUpper(str)` → mengubah string jadi huruf besar (defensif: aman untuk null/undefined)
- `capitalizeWords(str)` → menormalkan nama agar *Title Case* (huruf awal kapital tiap kata)

Fungsi utilitas ini membantu menjaga data yang ditampilkan/disimpan lebih rapi.

---

### 3) Validasi Tahun Lulus Berurutan
`isValidTahunLulus(tahun)` memvalidasi bahwa:

- format tahun valid (dinormalisasi `YYYY-YYYY`)
- **tahun akhir = tahun awal + 1**

Ini penting untuk mencegah input seperti `2024-2027` atau format yang tidak sesuai.

---

### 4) Validasi Metadata Universal (Berkas Siswa)
`validateMetadata(values)` mengembalikan object `errors` berisi field yang bermasalah.

Fungsi ini sengaja dibuat “universal”, sehingga bisa dipakai untuk beberapa form berbeda. Ia memeriksa:

1. `nisn` (wajib + format 10 digit)
2. `induk` (wajib jika key `induk` ada di values)
3. `nama` / `nama_siswa` (wajib + max 50 karakter)
4. `kelas` (wajib jika key `kelas` ada di values)
5. `tahunLulus` / `tahun_ajaran` (wajib + format dan urutan tahun benar)

Kunci desainnya: **nama field bisa berbeda**, tetapi validasinya tetap sama.

---

### 5) Validasi Form Arsip (Ijazah/SKL Single)
`validateArchiveForm(form, file, maxFileSizeMB = 2)` adalah validasi yang dipakai oleh form upload ijazah single.

Yang menarik: fungsi ini **menjaga urutan pesan error sesuai urutan input di UI**, jadi pengguna akan menerima error pertama yang paling relevan dengan posisi field di form:

1. Nama
2. NISN
3. Tempat lahir
4. Tanggal lahir (DD/MM/YYYY) + range logika
5. Kelas
6. Tahun lulus (awal/akhir) → harus beda 1 tahun
7. File → wajib PDF + batas ukuran sesuai `maxFileSizeMB`

Output fungsi ini:
- `string` (pesan error pertama) jika ada masalah
- `null` jika valid

Ini cocok untuk UX “stop di error pertama” agar pengguna fokus memperbaiki satu per satu.

---

### 6) Validasi Batch ZIP
`validateIjazahBatchForm(file)` mengembalikan object `errors` (bukan string) karena umumnya batch form dipakai pada UI yang menampilkan error per-field.

Aturan batch:
- file wajib
- harus ZIP
- ukuran ≤ `MAX_BATCH_FILE_SIZE`

---

## 🧩 Cara Membaca Output Validasi

- `validateMetadata(...)` → **object** `errors`
- `validateArchiveForm(...)` → **string error pertama** atau `null`
- `validateIjazahBatchForm(...)` → **object** `errors`

Dengan pola ini, UI bisa memilih gaya error handling yang sesuai: “tampilkan 1 error” vs “tampilkan daftar error per field”.

---

## ✅ Full Code (Sumber Utuh)

~~~js
// src/utils/validation.js

// Regex untuk NISN (10 digit angka)
const NISN_REGEX = /^\d{10}$/;
// Regex tahun: Support "2024-2025" (Arsip) atau "2024/2025" (Berkas Siswa)
const TAHUN_REGEX = /^\d{4}[-/]\d{4}$/;
// Maksimal ukuran file (Default 2MB, bisa disesuaikan)
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MAX_BATCH_FILE_SIZE = 50 * 1024 * 1024;

export const toUpper = (str) => (str ? String(str).toUpperCase() : "");

export const capitalizeWords = (str) => {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

// Validasi logika tahun (akhir = awal + 1)
export const isValidTahunLulus = (tahun) => {
  if (!tahun) return false;
  // Normalisasi separator agar bisa di-split dengan aman
  const normalized = tahun.replace("/", "-");
  if (!/^\d{4}-\d{4}$/.test(normalized)) return false;

  const [awal, akhir] = normalized.split("-").map(Number);
  return akhir === awal + 1;
};

/**
 * Validasi Metadata Universal (Untuk Berkas Siswa)
 * URUTAN VALIDASI SESUAI FORM:
 * 1. NISN (Kiri Atas)
 * 2. Induk (Kanan Atas)
 * 3. Nama Siswa (Tengah)
 * 4. Kelas (Kiri Bawah)
 * 5. Tahun Ajaran (Kanan Bawah)
 */
export const validateMetadata = (values) => {
  const errors = {};

  // 1. VALIDASI NISN (Prioritas Utama di Form Berkas Siswa)
  if (!values.nisn) {
    errors.nisn = "NISN wajib diisi.";
  } else if (!NISN_REGEX.test(String(values.nisn))) {
    errors.nisn = "NISN harus 10 digit angka.";
  }

  // 2. VALIDASI INDUK
  if ("induk" in values && !values.induk) {
    errors.induk = "Nomor Induk wajib diisi.";
  }

  // 3. VALIDASI NAMA
  const nama = values.nama || values.nama_siswa;
  const namaKey = "nama_siswa" in values ? "nama_siswa" : "nama";

  if (!nama) {
    errors[namaKey] = "Nama Siswa wajib diisi.";
  } else if (String(nama).length > 50) {
    errors[namaKey] = "Nama maksimal 50 karakter.";
  }

  // 4. VALIDASI KELAS
  if ("kelas" in values && !values.kelas) {
    errors.kelas = "Kelas wajib dipilih/diisi.";
  }

  // 5. VALIDASI TAHUN
  const tahunValue = values.tahunLulus || values.tahun_ajaran;
  const tahunKey = "tahunLulus" in values ? "tahunLulus" : "tahun_ajaran";

  if (!tahunValue) {
    errors[tahunKey] = "Tahun wajib diisi.";
  } else if (!isValidTahunLulus(tahunValue)) {
    errors[tahunKey] =
      "Format tahun salah (YYYY/YYYY atau YYYY-YYYY) dan harus berurutan.";
  }

  return errors;
};

/**
 * Validasi Form Arsip (Ijazah/SKL Single)
 * URUTAN VALIDASI SESUAI FORM:
 * 1. Nama
 * 2. NISN
 * 3. Tempat Lahir
 * 4. Tanggal Lahir
 * 5. Kelas
 * 6. Tahun Lulus
 * 7. File
 */
export const validateArchiveForm = (form, file, maxFileSizeMB = 2) => {
  // Kita gunakan validateMetadata untuk cek format dasar,
  // tapi kita atur urutan return error-nya manual di sini sesuai urutan form Arsip.

  const metaErrors = validateMetadata({
    nama: form.nama_siswa,
    nisn: form.nisn,
    kelas: form.kelas,
    // Tahun tidak kita kirim ke validateMetadata karena di form ini formatnya split (awal, akhir)
  });

  // 1. NAMA SISWA
  if (metaErrors.nama) return metaErrors.nama;

  // 2. NISN
  if (metaErrors.nisn) return metaErrors.nisn;

  // 3. TEMPAT LAHIR
  if (!form.tempat_lahir || !form.tempat_lahir.trim()) {
    return "Tempat lahir wajib diisi.";
  }

  // 4. TANGGAL LAHIR
  const { tanggal_dd, tanggal_mm, tanggal_yyyy } = form;
  if (!tanggal_dd || !tanggal_mm || !tanggal_yyyy) {
    return "Tanggal lahir wajib diisi lengkap.";
  }
  if (
    tanggal_dd < 1 ||
    tanggal_dd > 31 ||
    tanggal_mm < 1 ||
    tanggal_mm > 12 ||
    tanggal_yyyy < 1900
  ) {
    return "Tanggal lahir tidak valid.";
  }

  // 5. KELAS
  if (metaErrors.kelas) return metaErrors.kelas;

  // 6. TAHUN LULUS (Manual Check karena split input)
  const { tahun_awal, tahun_akhir } = form;
  if (!tahun_awal || !tahun_akhir) {
    return "Tahun lulus wajib diisi lengkap.";
  }
  if (String(tahun_awal).length !== 4 || String(tahun_akhir).length !== 4) {
    return "Tahun harus 4 digit.";
  }
  if (Number(tahun_akhir) !== Number(tahun_awal) + 1) {
    return "Tahun lulus harus selisih 1 tahun (misal: 2024 - 2025).";
  }

  // 7. FILE
  if (!file) return "File PDF wajib diunggah.";
  if (file.type !== "application/pdf") return "Hanya menerima file PDF.";

  const maxBytes = maxFileSizeMB * 1024 * 1024;
  if (file.size > maxBytes) return `Ukuran file maksimal ${maxFileSizeMB}MB.`;

  return null; // Tidak ada error
};

// Validasi Batch (Tetap)
export const validateIjazahBatchForm = (file) => {
  const errors = {};
  if (!file) {
    errors.file = "File Batch (ZIP) wajib diunggah.";
  } else if (
    file.type !== "application/zip" &&
    file.type !== "application/x-zip-compressed"
  ) {
    errors.file = "File harus berformat ZIP.";
  } else if (file.size > MAX_BATCH_FILE_SIZE) {
    errors.file = `Ukuran file maksimal ${
      MAX_BATCH_FILE_SIZE / 1024 / 1024
    } MB.`;
  }
  return errors;
};
~~~
