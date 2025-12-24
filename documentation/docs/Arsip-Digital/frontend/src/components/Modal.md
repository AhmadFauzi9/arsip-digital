---
sidebar_position: 40
title: Komponen Modal & Helper Global
sidebar_label: Modal.jsx
Slug: Arsip-Digital/frontend/src/components/Modal
---

## 🪟 Peran File Ini

<Highlight>**File Path:** `frontend/src/components/Modal.jsx`</Highlight>

`Modal.jsx` menyediakan:

1. **Komponen UI Modal** (render overlay, box, tombol, dan status seperti loading/confirm).
2. **Helper global** (`safeOpenModal`, `safeCloseModal`) yang memungkinkan bagian aplikasi lain membuka/menutup modal **tanpa harus memegang state modal secara langsung**.

File ini penting karena dipakai lintas fitur (contoh: `auth.js` memanggil `safeOpenModal(...)` saat `401 Unauthorized`).

---

## ✨ Konsep Utama: “Global Modal Controller”

Di bagian atas file ada variabel global `setModalStateFunction`. Ini adalah “pegangan” ke state setter modal milik *parent component* (komponen yang menyimpan state `modal`).

Alurnya:

1. Parent menyimpan state modal: `{isOpen, type, title, message, onConfirm}`
2. Parent merender `<Modal ... />`
3. Parent memanggil `Modal.initializeHelpers(setModal)` agar setter state parent tersimpan ke variabel global
4. Komponen lain bisa memanggil `safeOpenModal(...)` / `safeCloseModal()` kapan pun

Dengan begitu, modal bisa dipakai sebagai “notifikasi global” tanpa perlu prop drilling.

---

## 🧭 Perilaku Modal Berdasarkan `type`

`type` menentukan mode tampilan:

- `loading`:
  - Tidak menampilkan tombol close (agar user tidak menutup proses penting)
  - Menampilkan spinner + message
- `confirm`:
  - Menampilkan tombol `OK` dan `Batal`
  - `onConfirm` dipanggil ketika user menekan OK
- Selain itu (`info`, `success`, `error`, `warning`, dll):
  - Menampilkan tombol `Tutup`

Catatan: `error` menambahkan class CSS tambahan `modal-error` agar styling bisa dibedakan.

---

## 🧩 Fungsi Helper yang Disediakan

### 1) `buatPesanModal(aksiAwal, namaSiswa, aksiAkhir)`
Membentuk pesan React element (JSX) yang menyorot `namaSiswa` dengan style biru-bold. Cocok untuk modal konfirmasi aksi terhadap entitas tertentu.

### 2) `safeOpenModal(type, message, title, onConfirm)`
Membuka modal dengan aman:
- Menghindari crash jika helper belum diinisialisasi.
- Jika `onConfirm` tidak diberikan, default-nya akan menutup modal (memanggil `safeCloseModal()`).

### 3) `safeCloseModal()`
Menutup modal (set `isOpen=false`) dan membersihkan `onConfirm` agar tidak “nyangkut” pada modal berikutnya.

---

## ✅ Checklist Pemakaian yang Benar (Wajib)

Agar `safeOpenModal()` benar-benar bekerja, pastikan ada *parent* yang melakukan inisialisasi:

- Parent memegang state modal (`useState(...)`)
- Parent memanggil `Modal.initializeHelpers(setModal)` minimal sekali

Jika tidak, akan muncul log error:
`Modal state setter not initialized. Call initializeModalHelpers first.`

---

## 🎯 Dampak ke Alur Upload & Auth

- Pada alur upload: komponen form bisa memakai modal untuk loading/success/error.
- Pada alur auth: `auth.js` memanggil `safeOpenModal("info", "...")` ketika sesi habis, lalu redirect ke `/login`.

Modal ini berperan sebagai “bahasa UI” untuk menjelaskan status sistem secara konsisten.

---

## ✅ Full Code (Sumber Utuh)

~~~jsx
// src/components/Modal.jsx
"use client";

import React from "react";
import "@/styles/components/modal.css";

// 1. Definisikan Variabel Global untuk Fungsi Handler Modal
// =======================================================

// Variabel untuk menampung fungsi yang akan memperbarui state modal di parent
let setModalStateFunction = () => {
  console.error(
    "Modal state setter not initialized. Call initializeModalHelpers first."
  );
};

// Definisikan fungsi ini di file atau scope yang bisa diakses
export const buatPesanModal = (aksiAwal, namaSiswa, aksiAkhir) => (
  <>
    {aksiAwal} {/* Contoh: "Hapus permanen data" */}
    {""}
    <span style={{ color: "#007bff", fontWeight: "bold" }}>{namaSiswa}</span>
    {aksiAkhir} {/* Contoh: "?" atau "dari daftar?" */}
  </>
);

// Helper supaya gak crash kalau openModal tidak ada
export const safeOpenModal = (type, message, title = "", onConfirm = null) => {
  try {
    setModalStateFunction({
      isOpen: true,
      type,
      title,
      message,
      onConfirm: onConfirm || (() => safeCloseModal()),
    });
  } catch (e) {
    console.error("safeOpenModal failed:", e);
  }
};

// Memanggil openModal() tanpa argumen untuk menutup modal utama.
export const safeCloseModal = () => {
  try {
    setModalStateFunction((prevModalState) => ({
      ...(prevModalState || {}),
      isOpen: false,
      onConfirm: null,
    }));
  } catch (e) {
    console.error("safeCloseModal failed:", e);
  }
};

export default function Modal({
  isOpen,
  type = "info",
  title = "",
  message,
  onClose,
  onConfirm,
}) {
  // Fungsi inisialisasi untuk dipanggil di Parent Component yang memiliki State
  Modal.initializeHelpers = (setter) => {
    setModalStateFunction = setter;
  };

  if (!isOpen) return null;

  const isLoading = type === "loading";
  const isConfirm = type === "confirm";

  // Tambahkan kelas CSS khusus untuk modal loading
  const overlayClass = `modal-overlay ${isLoading ? "loading-modal" : ""}`;

  return (
    <div className={overlayClass}>
      <div className={`modal-box modal-${type}`}>
        {/* Header hanya tampil kalau ada title */}
        {title && (
          <div className="modal-header">
            <h3>{title}</h3>
            {/* Tombol close hanya di info/error/success */}
            {!isLoading && !isConfirm && (
              <button className="modal-close" onClick={onClose}>
                ✖
              </button>
            )}
          </div>
        )}

        <div className={`modal-body ${type === "error" ? "modal-error" : ""}`}>
          {isLoading ? (
            <div className="spinner-container">
              <div className="spinner"></div>
              <span style={{ whiteSpace: "pre-wrap" }}>{message}</span>
            </div>
          ) : (
            <span style={{ whiteSpace: "pre-wrap" }}>{message}</span>
          )}
        </div>

        <div className="modal-footer">
          {isConfirm && (
            <>
              <button onClick={onConfirm} className="btn btn-primary">
                OK
              </button>
              <button onClick={onClose} className="btn btn-secondary">
                Batal
              </button>
            </>
          )}

          {!isConfirm && !isLoading && (
            <button onClick={onClose} className="btn btn-primary">
              Tutup
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
~~~
