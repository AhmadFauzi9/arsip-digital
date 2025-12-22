---
sidebar_position: 20
title: "Halaman Upload Ijazah: Gerbang Memulai Arsip Digital"
sidebar_label: page.jsx
slug: /Arsip-Digital/frontend/upload-ijazah
---

# 📤 Halaman Upload Ijazah: Gerbang Memulai Arsip Digital

<Highlight>**File Path:** `frontend/src/app/(dashboard)/upload_ijazah/page.jsx`</Highlight>

Jika komponen `Sidebar.jsx` adalah _remote control_ yang memandu pengguna, maka halaman ini adalah **meja kerja** tempat pengguna memulai tugas utamanya: mengunggah (upload) dokumen ijazah. Halaman ini bukanlah tempat logika upload yang rumit berada, melainkan sebagai wadah atau _container_ yang menyediakan area yang jelas dan terstruktur bagi pengguna untuk berinteraksi dengan form-form upload.

Bayangkan halaman ini sebagai sebuah meja kerja yang memiliki dua alat utama yang sudah disiapkan: satu untuk mengunggah dokumen satu per satu, dan satu lagi untuk mengunggah banyak dokumen sekaligus dalam satu paket (_batch_).

## ✨ Fitur Utama

- **Wadah Ganda (Dual Container):** Menyediakan dua area terpisah untuk dua metode upload yang berbeda: **Upload Satuan** (untuk satu file) dan **Upload Batch** (untuk banyak file).
- **Struktur Layout yang Sederhana:** Tugas utamanya adalah merender dua komponen form (`UploadForm` dan `UploadBatchForm`) secara berdampingan, menjaga agar kode tetap bersih dan tanggung jawabnya terpisah.
- **Integrasi State Global:** Membaca status sidebar (apakah sedang dikecilkan atau tidak) dari `localStorage` untuk memastikan layout halaman dapat beradaptasi dengan baik, meskipun pada file ini fungsinya masih pasif.

## 🔄 Alur Komponen: Menampilkan Form Upload

Karena halaman ini berperan sebagai _container_, alurnya lebih berfokus pada bagaimana ia menyiapkan dan menampilkan komponen anak (_child components_). Diagram berikut menunjukkan hubungannya.

```mermaid
flowchart TD
    A["Pengguna Navigasi ke /upload_ijazah"] --> B["Next.js Merender page.jsx"]
    B --> C["Komponen Dipasang (Mount)"]
    C --> D["useEffect() Membaca localStorage<br/>untuk status sidebar"]
    D --> E_Node["Menampilkan JSX"]

    subgraph Content_Group ["Konten Halaman"]
        F["Render Komponen <UploadForm />"]
        G["Render Komponen <UploadBatchForm />"]
    end

    %% Menghubungkan Node E ke dalam komponen di dalam Subgraph
    E_Node --> F
    E_Node --> G

    F --> H["Pengguna Berinteraksi dengan Form Satuan"]
    G --> I["Pengguna Berinteraksi dengan Form Batch"]
```

---

## 🔍 Bedah Kode & Analisis Fungsi

Mari kita bedah kode ini untuk memahami cara kerjanya secara mendalam.

### 1. Direktif dan Import

```jsx
"use client";

import { useEffect, useState } from "react";
import UploadForm from "@/components/arsip_ijazah/UploadIjazahForm";
import UploadBatchForm from "@/components/arsip_ijazah/UploadBatchForm";

import "@/styles/form.css";
import "@/styles/upload-ijazah.css";
```

- `"use client";`: Menandakan ini adalah Client Component yang interaktif dan dapat menggunakan _hooks_ React.
- `import { useEffect, useState } from "react";`: Mengimpor _hooks_ dari React.
  - `useState`: Digunakan untuk membuat _state_ lokal di dalam komponen.
  - `useEffect`: Digunakan untuk menjalankan efek samping, seperti membaca dari `localStorage`.
- `import UploadForm ...`: Mengimpor dua komponen form yang akan menjadi "alat" di "meja kerja" ini. Logika lengkap untuk upload ada di dalam komponen-komponen ini.
- `import "@/styles/..."`: Mengimpor file CSS yang diperlukan untuk memberikan gaya visual pada halaman dan form-form di dalamnya.

---

### 2. Inisialisasi dan Manajemen State

```jsx
export default function UploadIjazahPage() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(saved);
  }, []);
```

- `const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);`: Membuat sebuah _state_ bernama `isSidebarCollapsed`. _State_ ini akan melacak apakah sidebar dalam mode kecil atau tidak. Nilai awalnya adalah `false`.
- `useEffect(() => { ... }, []);`: _Hook_ ini akan dijalankan **sekali** saat komponen pertama kali dimuat (karena array dependensinya kosong `[]`).
- `const saved = localStorage.getItem("sidebarCollapsed") === "true";`: Di dalam _effect_, ia mencoba membaca nilai dengan kunci `sidebarCollapsed` dari `localStorage` browser. Nilai ini adalah string, jadi kita bandingkan dengan `"true"` untuk mendapatkan nilai boolean.
- `setIsSidebarCollapsed(saved);`: Nilai yang didapat dari `localStorage` kemudian disimpan ke dalam _state_ `isSidebarCollapsed`. Meskipun pada file ini _state_ ini belum digunakan secara aktif, ini adalah praktik yang baik untuk mempersiapkan komponen agar responsif terhadap perubahan layout global.

---

### 3. Rendering JSX

```jsx
  return (
    <div className="upload-ijazah">
      <div className="container">
        <UploadForm />
        <UploadBatchForm />
      </div>
    </div>
  );
}
```

- **Logika:** Ini adalah inti dari komponen _container_. Ia mengembalikan struktur HTML (JSX) yang sangat sederhana.
- `<div className="upload-ijazah">`: Ini adalah elemen pembungkus utama untuk seluruh halaman, yang kemungkinan besar akan diatur oleh CSS yang diimpor (`upload-ijazah.css`).
- `<div className="container">`: Elemen pembungkus kedua, mungkin untuk mengatur lebar atau padding dari konten.
- `<UploadForm />`: Di sinilah komponen untuk upload satu file dirender. Semua logika terkait pemilihan file, validasi, dan pengiriman ke API untuk upload satuan ada di dalam komponen ini.
- `<UploadBatchForm />`: Sama seperti di atas, ini merender komponen untuk upload banyak file.

---

## 📄 Kode Lengkap (Full Code)

Berikut adalah kode sumber lengkap dari file `frontend/src/app/(dashboard)/upload_ijazah/page.jsx`.

```jsx
// src/app/upload-ijazah/page.jsx
"use client";

import { useEffect, useState } from "react";
import UploadForm from "@/components/arsip_ijazah/UploadIjazahForm";
import UploadBatchForm from "@/components/arsip_ijazah/UploadBatchForm";

import "@/styles/form.css";
import "@/styles/upload-ijazah.css";

export default function UploadIjazahPage() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(saved);
  }, []);

  return (
    <div className="upload-ijazah">
      <div className="container">
        <UploadForm />
        <UploadBatchForm />
      </div>
    </div>
  );
}
```

---
