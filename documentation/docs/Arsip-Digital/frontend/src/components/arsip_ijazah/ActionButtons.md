---
sidebar_position: 49
title: Tombol Aksi per Baris Arsip Ijazah
sidebar_label: ActionButtons.jsx
slug: Arsip-Digital/frontend/src/components/ActionButtons
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/components/ActionButtons.jsx`</Highlight>

`ActionButtons.jsx` adalah komponen UI untuk **aksi per baris** (row action) di tabel Arsip Ijazah, baik untuk:

- **context = "archive"** (default): View, Edit, Download, Delete (pindah ke trash)
- **context = "trash"**: Restore, Permanent Delete

Komponen ini fokus ke **UX + modal flow** (loading/confirm/info/error), sedangkan eksekusi API dilakukan oleh handler di `ijazahActionHandler.js`.

---

## 🔌 Dependensi Utama

- `ijazahActionHandler`:
  - `handleDetail`, `handleDownload`, `handleTrash`, `handleEdit`
  - `handleRestore`, `handlePermanentDelete`
- `Modal` helpers:
  - `safeOpenModal`, `safeCloseModal`, `buatPesanModal`
- `filterAndSort`:
  - `resetFiltersAndDom()` untuk mereset filter/select DOM setelah aksi tertentu

---

## 🧾 Props

| Prop | Tipe | Default | Fungsi |
|---|---|---|---|
| `item` | object | wajib | data baris ijazah |
| `context` | `"archive" \| "trash"` | `"archive"` | menentukan mode tombol |
| `onActionSuccess` | `() => Promise<void> \| void` | noop | callback agar parent bisa refresh data (`await fetchData()`) |

> Catatan: pola `await Promise.resolve(onActionSuccess?.())` membuat callback aman dipanggil walau sync/async.

---

## 🧭 Alur UX per Aksi

### Context: Archive
- **View**: loading → `handleDetail(item)` → close, jika gagal → error
- **Edit**: `handleEdit(item)` (dispatch event `openEditIjazah`), modal edit di-handle parent
- **Download**: loading → `handleDownload(item)` → reset filter → refresh → info sukses
- **Delete (move to trash)**: confirm → loading → `handleTrash(item)` → reset filter → info sukses → refresh

### Context: Trash
- **Restore**: confirm → loading → `handleRestore(item)` → reset filter → refresh → info sukses
- **Permanent Delete**: confirm → loading → `handlePermanentDelete(item)` → reset filter → refresh → info sukses

---

## ✅ Full Code (Sumber Utuh)

~~~jsx
// FILE: src/components/ActionButtons.jsx (MODIFIKASI)
"use client";

import { resetFiltersAndDom } from "@/utils/filterAndSort";
import React from "react";
import {
  handleDetail,
  handleDownload,
  handleTrash,
  handleEdit,
  handleRestore,
  handlePermanentDelete,
} from "@/utils/ijazahActionHandler";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";

/**
 * Props:
 * - item
 * - context ("archive" | "trash")
 * - onActionSuccess()  // wajib di-pass dari parent dan harus async (await fetchData)
 */
export default function ActionButtons({
  item,
  context = "archive",
  onActionSuccess = () => {},
}) {
  const storageTypeVal = item.StorageType || item.storage_type || "";

  if (context === "trash") {
    // === ACTION BUTTON UNTUK TRASH ===
    return (
      <td className="btn-action">
        {/* RESTORE */}
        <button
          title="Restore"
          className="btn-restore"
          onClick={() =>
            safeOpenModal(
              "confirm",
              buatPesanModal("Pulihkan data", item.NamaSiswa, " ?"),
              "Konfirmasi",
              async () => {
                try {
                  safeOpenModal("loading", "Memulihkan...");
                  await handleRestore(item);

                  resetFiltersAndDom();
                  // === PERBAIKAN: AWAIT onActionSuccess ===
                  await Promise.resolve(onActionSuccess?.());

                  safeCloseModal(); // 1. Tutup loading
                  safeOpenModal(
                    "info",
                    "Data berhasil dipulihkan.",
                    "Berhasil"
                  );
                } catch (err) {
                  safeCloseModal(); // Tutup loading sebelum error
                  safeOpenModal(
                    "error",
                    err?.message || "Data gagal dipulihkan.",
                    "Peringatan"
                  );
                }
              }
            )
          }
          data-id={item.ID}
        >
          <img src="/icons/restore-green.svg" alt="Restore" />
        </button>
        {/* DELETE */}
        <button
          title="Permanent Delete"
          className="btn-delete"
          onClick={() =>
            safeOpenModal(
              "confirm",
              buatPesanModal("Hapus permanen ", item.NamaSiswa, " ?"),
              "Konfirmasi",
              async () => {
                try {
                  safeOpenModal("loading", "Menghapus permanen...");
                  await handlePermanentDelete(item);

                  resetFiltersAndDom();
                  // === PERBAIKAN: AWAIT onActionSuccess ===
                  await Promise.resolve(onActionSuccess?.());

                  safeCloseModal(); // 1. Tutup loading
                  safeOpenModal(
                    "info",
                    "Data berhasil dihapus permanen.",
                    "Berhasil"
                  );
                } catch (err) {
                  safeCloseModal(); // Tutup loading sebelum error
                  safeOpenModal(
                    "error",
                    err?.message || "Gagal menghapus permanen.",
                    "Peringatan"
                  );
                }
              }
            )
          }
          data-id={item.ID}
        >
          <img src="/icons/delete-red.svg" alt="Delete Permanent" />
        </button>
      </td>
    );
  }

  // === ACTION BUTTON UNTUK ARSIP (default) ===
  return (
    <td className="btn-action">
      {/* VIEW */}
      <button
        title="View"
        className="btn-view"
        onClick={async () => {
          try {
            safeOpenModal("loading", "Membuka file...");
            await handleDetail(item);
            safeCloseModal();
          } catch (err) {
            safeCloseModal();
            safeOpenModal(
              "error",
              err?.message || "Gagal membuka file.",
              "Peringatan"
            );
          }
        }}
        data-id={item.ID}
        data-file={item.DriveFileID}
        data-storage={storageTypeVal}
        data-link={item.LinkDrive || ""}
      >
        <img src="/icons/view-eye-black.svg" alt="View" />
      </button>

      {/* EDIT */}
      <button
        title="Edit"
        className="btn-edit"
        onClick={() => {
          handleEdit(item);
        }}
        data-id={item.ID}
      >
        <img src="/icons/edit-blue.svg" alt="Edit" />
      </button>

      {/* DOWNLOAD */}
      <button
        title="Download"
        className="btn-download"
        onClick={async () => {
          try {
            safeOpenModal("loading", "Sedang menyiapkan file...");
            await handleDownload(item);

            resetFiltersAndDom();
            await Promise.resolve(onActionSuccess?.());

            safeCloseModal();
            safeOpenModal("info", "File berhasil diunduh.", "Berhasil");
          } catch (err) {
            safeCloseModal();
            safeOpenModal(
              "error",
              err?.message || "Gagal mendownload file.",
              "Peringatan"
            );
          }
        }}
        data-id={item.ID}
        data-file={item.DriveFileID}
        data-storage={storageTypeVal}
        data-link={item.LinkDrive || ""}
      >
        <img src="/icons/download-green.svg" alt="Download" />
      </button>

      {/* DELETE */}
      <button
        title="Delete"
        className="btn-delete"
        onClick={() =>
          safeOpenModal(
            "confirm",
            buatPesanModal("Yakin hapus data", item.NamaSiswa, " ?"),
            "Konfirmasi",
            async () => {
              try {
                safeOpenModal("loading", "Memindahkan ke trash...");
                await handleTrash(item);
                resetFiltersAndDom();

                // === PERBAIKAN: Tutup loading dan Tampilkan feedback sukses setelah aksi trash berhasil ===
                safeCloseModal();
                safeOpenModal(
                  "info",
                  "Data berhasil dipindahkan ke trash.",
                  "Berhasil"
                );

                await Promise.resolve(onActionSuccess?.());
              } catch (err) {
                safeCloseModal();
                safeOpenModal(
                  "error",
                  err?.message || "Gagal memindahkan arsip.",
                  "Peringatan"
                );
              }
            }
          )
        }
        data-id={item.ID}
        data-file={item.DriveFileID}
        data-storage={storageTypeVal}
        data-link={item.LinkDrive || ""}
      >
        <img src="/icons/delete-red.svg" alt="Delete" />
      </button>
    </td>
  );
}

~~~
