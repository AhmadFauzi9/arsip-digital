---
sidebar_position: 2
title: Form Upload Single Ijazah
sidebar_label: UploadIjazahForm.jsx
Slug: Arsip-Digital/frontend/src/components/arsip_ijazah/UploadIjazahForm
---

# Form Upload Single Ijazah (Frontend)

<Highlight>**File Path:** `frontend/src/components/arsip_ijazah/UploadIjazahForm.jsx`</Highlight>

Dokumen ini membedah komponen **UploadIjazahForm**: sebuah formulir “unggah ijazah satuan” yang mengumpulkan data siswa + berkas PDF, memvalidasi input, lalu mengirimkan data ke _endpoint_ backend melalui _request_ yang sudah diautentikasi.

Agar alurnya tidak “acak”, kita akan mengikuti perjalanan data yang benar:

**Input pengguna (Frontend) ➜ Validasi (Frontend) ➜ Penyusunan payload (FormData) ➜ Request ke backend ➜ Respons ➜ Umpan balik UI (Modal)**

---

## ✨ Fitur Utama

1. **Validasi ukuran file PDF berbasis env**
   - Memakai `NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB_FILE_IJAZAH` dan _fallback_ ke `2MB`.
2. **Validasi form terpusat**
   - Memanggil `validateArchiveForm()` agar aturan validasi konsisten dan tidak tersebar di banyak komponen.
3. **Upload dengan autentikasi**
   - Menggunakan `makeAuthenticatedRequest(...)` untuk mengirim _request_ yang memerlukan token/login.
4. **Umpan balik UX yang jelas dengan modal**
   - Ada _loading_, _success_, _warning_ (khusus konflik `409`), dan _error_.
5. **Reset form otomatis setelah sukses**
   - Input teks kembali kosong dan input file juga di-_clear_ lewat `ref`.

---

## 🧭 Posisi Komponen Ini dalam Alur Sistem

Secara konseptual, komponen ini biasanya dipanggil dari halaman Next.js `upload_ijazah/page.jsx` (halaman dashboard). Setelah pengguna menekan tombol **Upload**, komponen akan mengirim data ke endpoint:

- `POST /ijazah/upload` (dibangun oleh `api("/ijazah/upload")`)

> Catatan anti-asumsi: Implementasi `api()` dan `makeAuthenticatedRequest()` tidak ada di file ini. Kita hanya menjelaskan **peran** keduanya berdasarkan cara pemakaiannya di sini.

---

## 👀 Visual vs Logika

### Visual (yang pengguna lihat)

- Form input:
  - Nama siswa, NISN, tempat lahir
  - Tanggal lahir (DD/MM/YYYY)
  - Kelas
  - Tahun lulus (tahun_awal - tahun_akhir)
  - Keterangan (opsional)
  - Upload file PDF
- Tombol **Upload**
- Modal status (loading/success/warning/error)

### Logika (yang terjadi di balik layar)

- Menjaga state form di React (`useState`)
- Membatasi ukuran file sebelum upload
- Menjalankan validasi terpusat sebelum membuat payload
- Membuat `FormData` agar bisa mengirim file + field teks
- Mengirim request ke backend
- Menangani status error tertentu (`409`) secara khusus

---

## 🧠 Analogi Dunia Nyata

Bayangkan pengguna sedang mengirim paket melalui kantor pos:

- **Form input** = formulir pengiriman paket (nama, alamat, dsb.)
- **Batas ukuran file** = batas berat paket (kalau terlalu berat, ditolak sebelum diproses)
- **validateArchiveForm** = petugas loket yang memeriksa kelengkapan formulir
- **FormData** = paket + dokumen pengiriman dimasukkan dalam satu amplop
- **makeAuthenticatedRequest** = menunjukkan kartu identitas/pas masuk sebelum paket diterima
- **Modal** = papan informasi status: “Sedang diproses”, “Berhasil”, atau “Gagal”

---

## 🧱 Konfigurasi Batas Ukuran File

Potongan kode penting:

```js
const MAX_FILE_SIZE_MB = parseInt(
  process.env.NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB_FILE_IJAZAH || "2",
  10
);
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
```

**Mengapa perlu dua versi?**

- Manusia mudah memahami “MB”.
- Browser memberikan ukuran file dalam “bytes”.
- Jadi, MB dikonversi ke bytes agar bisa dibandingkan dengan `file.size`.

---

## 📝 Struktur State: `form` dan `modal`

### 1) `form`: wadah semua input

```js
const [form, setForm] = useState({
  nama_siswa: "",
  nisn: "",
  tempat_lahir: "",
  tanggal_dd: "",
  tanggal_mm: "",
  tanggal_yyyy: "",
  kelas: "",
  tahun_awal: "",
  tahun_akhir: "",
  keterangan: "",
  file: null,
});
```

Pola ini membuat komponen mudah di-_reset_ (cukup set state ke nilai awal).

### 2) `modal`: status komunikasi ke user

```js
const [modal, setModal] = useState({
  isOpen: false,
  type: "info",
  title: "",
  message: "",
  onConfirm: null,
});
```

Komponen modal dipakai sebagai “bahasa UI” untuk menjelaskan apa yang sedang terjadi.

---

## 📎 Mengelola Input Text: `handleChange`

```js
const handleChange = (e) => {
  const { name, value } = e.target;
  setForm((prev) => ({ ...prev, [name]: value }));
};
```

**Inti pola ini:**

- Setiap `<input name="...">` akan otomatis masuk ke field `form[name]`.
- Ini menurunkan duplikasi handler untuk tiap field.

---

## 📁 Mengelola Input File: `handleFileChange`

Bagian penting:

```js
const file = e.target.files[0];
if (!file) {
  setForm((prev) => ({ ...prev, file: null }));
  return;
}

if (file.size > MAX_FILE_SIZE_BYTES) {
  setModal({ ... });
  if (fileInputRef.current) fileInputRef.current.value = "";
  return;
}

setForm((prev) => ({ ...prev, file: file }));
```

**Mengapa file input butuh `ref`?**

- File input adalah kasus khusus: mengosongkannya tidak selalu cukup hanya dengan set state.
- Karena itu dipakai `fileInputRef.current.value = ""` untuk benar-benar membersihkan file yang dipilih pengguna.

**Kenapa validasi ukuran dilakukan sebelum submit?**

- Agar pengguna dapat feedback cepat (“file terlalu besar”) tanpa menunggu proses upload.
- Mengurangi beban jaringan dan server.

---

## ✅ Validasi Form: `validateArchiveForm`

Pada saat submit, validasi dipusatkan:

```js
const errorMsg = validateArchiveForm(form, form.file, MAX_FILE_SIZE_MB);
if (errorMsg) {
  setModal({ type: "error", title: "Validasi Gagal", message: errorMsg });
  return;
}
```

**Makna desainnya:**

- Aturan validasi idealnya berada di satu tempat (`utils/validation`), sehingga:

  - Konsisten antar form yang mirip.
  - Mudah dirawat saat aturan berubah (misalnya NISN harus 10 digit).

---

## 📅 Normalisasi Data: Tanggal Lahir dan Tahun Lulus

Komponen ini membentuk string:

```js
const tanggalLahir = `${form.tanggal_dd.padStart(
  2,
  "0"
)}/${form.tanggal_mm.padStart(2, "0")}/${form.tanggal_yyyy}`;
const tahunLulus = `${form.tahun_awal}-${form.tahun_akhir}`;
```

**Mengapa `padStart(2,"0")` penting?**

- Menjadikan `1` menjadi `01`, sehingga format tanggal konsisten.
- Konsistensi format memudahkan backend melakukan parsing/penyimpanan.

---

## 📦 Menyusun Payload Upload: `FormData`

Potongan inti:

```js
const fd = new FormData();
fd.append("nama", form.nama_siswa);
fd.append("nisn", form.nisn);
fd.append("tempat_lahir", form.tempat_lahir);
fd.append("tanggal_lahir", tanggalLahir);
fd.append("kelas", form.kelas);
fd.append("tahun_lulus", tahunLulus);
fd.append("keterangan", form.keterangan || "-");
fd.append("file_ijazah", form.file);
```

**Mengapa FormData?**

- Karena kita mengirim file PDF.
- `FormData` menghasilkan request dengan `multipart/form-data`, format standar untuk unggah file.

**Catatan penting soal nama field:**

- Nama-nama seperti `"file_ijazah"` atau `"tanggal_lahir"` harus cocok dengan yang diharapkan backend.
- Jika backend mengharapkan key berbeda, upload bisa gagal walau UI terlihat “benar”.

---

## 🔐 Menjalankan Upload: `executeUpload`

Intinya:

1. Tampilkan modal “loading”
2. `POST` ke endpoint
3. Jika sukses: modal sukses + reset form
4. Jika gagal:

   - Jika `409`: tampilkan warning “Data sudah ada”
   - Selain itu: error umum

Contoh pemanggilan request:

```js
await makeAuthenticatedRequest(api("/ijazah/upload"), {
  method: "POST",
  body: formData,
});
```

**Kenapa memakai `makeAuthenticatedRequest`?**

- Pola umum aplikasi dashboard: endpoint upload biasanya butuh token.
- Pembungkus (_wrapper_) seperti ini biasanya bertugas menambahkan header autentikasi, menangani refresh token, atau men-redirect jika sesi habis.

---

## ⚠️ Penanganan Error: Mengapa `409` Dipisahkan?

```js
if (status === 409) {
  setModal({
    isOpen: true,
    type: "warning",
    title: "Data Sudah Ada",
    message: errorMessage,
    onConfirm: null,
  });
  return;
}
```

**Interpretasi UX:**

- `409 Conflict` biasanya berarti data dengan identitas yang sama sudah ada (misal NISN/tahun lulus).
- Bagi pengguna, ini lebih tepat disebut “peringatan” daripada “error fatal”.

---

## 🧩 Diagram Alur (Mermaid)

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant F as UploadIjazahForm.jsx
  participant V as validateArchiveForm()
  participant A as makeAuthenticatedRequest()
  participant API as /ijazah/upload (Backend)

  U->>F: Mengisi form + memilih PDF
  F->>F: handleFileChange() cek ukuran file
  U->>F: Klik tombol Upload
  F->>V: Validasi form & file
  alt Validasi gagal
    V-->>F: errorMsg
    F-->>U: Modal error "Validasi Gagal"
  else Validasi lolos
    F->>F: Susun FormData (field + file)
    F-->>U: Modal loading "Sedang Upload..."
    F->>A: POST api("/ijazah/upload") + body FormData
    A->>API: Request multipart/form-data
    alt Sukses
      API-->>A: 200 OK
      A-->>F: resolve
      F-->>U: Modal sukses
      F->>F: Reset form + clear file input
    else Konflik data
      API-->>A: 409 Conflict
      A-->>F: throw err (status=409)
      F-->>U: Modal warning "Data Sudah Ada"
    else Error lain
      API-->>A: 4xx/5xx
      A-->>F: throw err
      F-->>U: Modal error "Upload Gagal"
    end
  end
```

---

## ✅ Full Code (Sumber Utuh)

```jsx
// src/components/UploadIjazahForm.jsx
"use client";

import React, { useState, useRef } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import Modal from "@/components/Modal";
import { api } from "@/utils/config";
// Import Validasi Baru
import { validateArchiveForm } from "@/utils/validation";

export default function UploadIjazahForm() {
  const MAX_FILE_SIZE_MB = parseInt(
    process.env.NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB_FILE_IJAZAH || "2",
    10
  );
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

  const [form, setForm] = useState({
    nama_siswa: "",
    nisn: "",
    tempat_lahir: "",
    tanggal_dd: "",
    tanggal_mm: "",
    tanggal_yyyy: "",
    kelas: "",
    tahun_awal: "",
    tahun_akhir: "",
    keterangan: "",
    file: null,
  });

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const fileInputRef = useRef(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setForm((prev) => ({ ...prev, file: null }));
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setModal({
        isOpen: true,
        type: "error",
        title: "Ukuran File Terlalu Besar",
        message: `Maksimal ukuran file adalah ${MAX_FILE_SIZE_MB}MB.`,
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setForm((prev) => ({ ...prev, file: file }));
  };

  const executeUpload = async (formData) => {
    setModal({
      isOpen: true,
      type: "loading",
      title: "Sedang Upload...",
      message: "Mohon tunggu sebentar...",
      onConfirm: null,
    });

    try {
      await makeAuthenticatedRequest(api("/ijazah/upload"), {
        method: "POST",
        body: formData,
      });

      setModal({
        isOpen: true,
        type: "success",
        title: "Sukses",
        message: "Ijazah berhasil diunggah.",
        onConfirm: null,
      });

      setForm({
        nama_siswa: "",
        nisn: "",
        tempat_lahir: "",
        tanggal_dd: "",
        tanggal_mm: "",
        tanggal_yyyy: "",
        kelas: "",
        tahun_awal: "",
        tahun_akhir: "",
        keterangan: "",
        file: null,
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Upload Ijazah Error:", err);
      const status = err.status || err.response?.status;
      const errorMessage =
        err.response?.data?.error || err.message || "Gagal mengunggah Ijazah.";

      if (status === 409) {
        setModal({
          isOpen: true,
          type: "warning",
          title: "Data Sudah Ada",
          message: errorMessage,
          onConfirm: null,
        });
        return;
      }

      setModal({
        isOpen: true,
        type: "error",
        title: "Upload Gagal",
        message: errorMessage,
        onConfirm: null,
      });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // Menggunakan validasi dari validation.js
    const errorMsg = validateArchiveForm(form, form.file, MAX_FILE_SIZE_MB);

    if (errorMsg) {
      setModal({
        isOpen: true,
        type: "error",
        title: "Validasi Gagal",
        message: errorMsg,
      });
      return;
    }

    const tanggalLahir = `${form.tanggal_dd.padStart(
      2,
      "0"
    )}/${form.tanggal_mm.padStart(2, "0")}/${form.tanggal_yyyy}`;
    const tahunLulus = `${form.tahun_awal}-${form.tahun_akhir}`;

    const fd = new FormData();
    fd.append("nama", form.nama_siswa);
    fd.append("nisn", form.nisn);
    fd.append("tempat_lahir", form.tempat_lahir);
    fd.append("tanggal_lahir", tanggalLahir);
    fd.append("kelas", form.kelas);
    fd.append("tahun_lulus", tahunLulus);
    fd.append("keterangan", form.keterangan || "-");
    fd.append("file_ijazah", form.file);

    executeUpload(fd);
  };

  return (
    <div className="container-upload">
      <div className="card-header">
        <img src="/icons/upload-black.svg" alt="Icon" className="icons" />
        <div className="title">
          <h1>Upload Single Ijazah</h1>
        </div>
      </div>
      <div className="card">
        <div className="form-section">
          <form
            id="uploadIjazahForm"
            className="upload-form"
            onSubmit={handleSubmit}
          >
            <input
              type="text"
              name="nama_siswa"
              placeholder="Nama Siswa"
              value={form.nama_siswa}
              onChange={handleChange}
            />
            <input
              type="text"
              name="nisn"
              placeholder="NISN (10 digit)"
              value={form.nisn}
              onChange={handleChange}
            />
            <input
              type="text"
              name="tempat_lahir"
              placeholder="Tempat Lahir"
              value={form.tempat_lahir}
              onChange={handleChange}
            />

            <label className="label-section">Tanggal Lahir:</label>
            <div className="input-row">
              <input
                type="number"
                name="tanggal_dd"
                placeholder="DD"
                min="1"
                max="31"
                onChange={handleChange}
                value={form.tanggal_dd}
              />
              <span className="separator">/</span>
              <input
                type="number"
                name="tanggal_mm"
                placeholder="MM"
                min="1"
                max="12"
                onChange={handleChange}
                value={form.tanggal_mm}
              />
              <span className="separator">/</span>
              <input
                type="number"
                name="tanggal_yyyy"
                placeholder="YYYY"
                min="1900"
                max="2100"
                onChange={handleChange}
                value={form.tanggal_yyyy}
              />
            </div>

            <input
              type="text"
              name="kelas"
              placeholder="Kelas"
              value={form.kelas}
              onChange={handleChange}
            />

            <label
              style={{
                alignSelf: "center",
                marginTop: "10px",
                fontSize: "12px",
                color: "#555",
              }}
            >
              Tahun Lulus:
            </label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type="text"
                name="tahun_awal"
                placeholder="2024"
                onChange={handleChange}
                value={form.tahun_awal}
              />
              <span style={{ alignContent: "center", fontWeight: "bold" }}>
                -
              </span>
              <input
                type="text"
                name="tahun_akhir"
                placeholder="2025"
                onChange={handleChange}
                value={form.tahun_akhir}
              />
            </div>

            <textarea
              className="textarea-resize"
              name="keterangan"
              placeholder="Keterangan (Opsional)"
              value={form.keterangan}
              onChange={handleChange}
            />

            <label className="label-section">
              File Ijazah (PDF - Maks {MAX_FILE_SIZE_MB}MB)
            </label>
            <input
              type="file"
              name="file"
              accept="application/pdf"
              onChange={handleFileChange}
              ref={fileInputRef}
            />

            <button type="submit" className="btn btn-primary">
              Upload
            </button>
          </form>
        </div>
      </div>
      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({ ...modal, isOpen: false })}
        onConfirm={modal.onConfirm}
      />
    </div>
  );
}
```

---
