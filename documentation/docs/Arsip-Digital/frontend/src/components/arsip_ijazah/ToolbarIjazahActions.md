---
sidebar_position: 51
title: Toolbar Bulk Actions Arsip Ijazah
sidebar_label: ToolbarIjazahActions.jsx
slug: Arsip-Digital/frontend/src/components/ToolbarIjazahActions
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/components/ToolbarIjazahActions.jsx`</Highlight>

`ToolbarIjazahActions.jsx` menyediakan **aksi massal (bulk actions)** untuk item yang dipilih (checkbox) di tabel arsip ijazah.

Aksi yang disediakan:
- Bulk Edit (memicu `EditModal` via parent)
- Download ZIP (selected)
- Export Excel (selected)
- Delete (move to trash) untuk selected

Komponen ini mengutamakan UX: validasi selection, modal loading, feedback sukses/gagal.

---

## 🧾 Props

| Prop | Tipe | Default | Fungsi |
|---|---|---|---|
| `selectedItems` | array | `[]` | daftar item yang dipilih |
| `onBulkEdit` | function | - | trigger EditModal di parent |
| `onClearSelection` | function | - | bersihkan selection |
| `openModal` | function | - | fallback modal dari parent |
| `onActionSuccess` | function | noop | refresh data di parent |

---

## 🧠 Catatan Desain: Bulk Edit Ditangani Parent

Tombol Bulk Edit tidak memanggil API di sini. Ia hanya memanggil `onBulkEdit(selectedItems)` agar parent yang:
- membuka `EditModal`
- menyimpan perubahan
- melakukan refresh data setelah sukses

---

## ✅ Full Code (Sumber Utuh)

~~~jsx
// src/components/ToolbarIjazahActions.jsx
"use client";

import { resetFiltersAndDom } from "@/utils/filterAndSort";
import React from "react";
import {
  handleBulkEdit, // Catatan: Bulk Edit di file ini TIDAK DIPAKAI karena parent (ArsipIjazahPage) yang menangani edit modal.
  handleBulkDelete,
  handleDownloadZip,
  handleDownloadExcel,
} from "@/utils/ijazahActionHandler";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";

export default function ToolbarActions({
  selectedItems = [],
  onBulkEdit,
  onClearSelection,
  openModal, // dari parent (digunakan untuk fallback di aksi download)
  onActionSuccess = () => {},
}) {
  return (
    <div className="container-filters">
      <div className="toolbar-button">
        {/* === BULK EDIT === */}
        {/* Catatan: Karena parent menggunakan modal khusus (EditModal), onBulkEdit
            HANYA bertugas memicu EditModal di parent dan TIDAK perlu me-refresh
            data di sini. Refresh data dilakukan di handleSaveEdited di parent. 
            Logika fallback handleBulkEdit internal dihapus agar konsisten.
        */}
        <button
          id="editSelectedBtn"
          onClick={() => {
            if (!selectedItems.length) {
              openModal(
                "info",
                "Pilih minimal 1 item untuk diedit",
                "Peringatan"
              );
              return;
            }
            // Panggil handler di parent untuk membuka EditModal
            onBulkEdit && onBulkEdit(selectedItems);
          }}
        >
          <img
            src="/icons/edit-list.svg"
            alt=""
            title="Edit Selected"
            className="icons"
          />
        </button>

        {/* === DOWNLOAD ZIP === */}
        <button
          id="downloadSelectedBtn"
          onClick={async () => {
            if (!selectedItems.length) {
              openModal("info", "Tidak ada data yang dipilih.", "Peringatan");
              return;
            }
            safeOpenModal("loading", "Sedang menyiapkan file ZIP...");
            try {
              await handleDownloadZip(selectedItems);
              safeCloseModal(); // Tutup loading

              // Meskipun download tidak mengubah data, panggil onActionSuccess
              // dan onClearSelection untuk konsistensi dan membersihkan tampilan.
              try {
                // Tidak perlu await karena tidak ada perubahan data vital.
                await Promise.resolve(onActionSuccess?.());
              } catch (e) {
                console.warn("onActionSuccess error:", e);
              }
              try {
                onClearSelection && onClearSelection();
              } catch (e) {
                console.warn("onClearSelection error:", e);
              }

              safeOpenModal("info", "File ZIP berhasil diunduh.", "Berhasil");
            } catch (err) {
              safeCloseModal(); // Tutup loading
              safeOpenModal(
                "error",
                `Gagal download ZIP: ${err.message}`,
                "Peringatan"
              );
            }
          }}
        >
          <img
            src="/icons/zip-file.svg"
            alt=""
            title="Download ZIP Selected"
            className="icons"
          />
        </button>

        {/* === DOWNLOAD EXCEL === */}
        <button
          id="exportExcelBtn"
          onClick={async () => {
            if (!selectedItems.length) {
              openModal("info", "Tidak ada data yang dipilih.", "Peringatan");
              return;
            }
            safeOpenModal("loading", "Sedang menyiapkan file Excel...");
            try {
              await handleDownloadExcel(selectedItems);
              safeCloseModal(); // Tutup loading

              try {
                // Tidak perlu await
                await Promise.resolve(onActionSuccess?.());
              } catch (e) {
                console.warn("onActionSuccess error:", e);
              }
              try {
                onClearSelection && onClearSelection();
              } catch (e) {
                console.warn("onClearSelection error:", e);
              }
              safeOpenModal("info", "File Excel berhasil diunduh.", "Berhasil");
            } catch (err) {
              safeCloseModal(); // Tutup loading
              safeOpenModal(
                "error",
                `Gagal download Excel: ${err.message}`,
                "Peringatan"
              );
            }
          }}
        >
          <img
            src="/icons/excel2.svg"
            alt=""
            title="Download Excel Selected"
            className="icons"
          />
        </button>

        {/* === DELETE BATCH (move to trash) === */}
        <button
          id="deleteSelectedBtn"
          onClick={() => {
            if (!selectedItems.length) {
              safeOpenModal(
                "info",
                "Tidak ada data yang dipilih.",
                "Peringatan"
              );
              return;
            }

            safeOpenModal(
              "confirm",
              buatPesanModal(
                "Yakin hapus",
                selectedItems.length,
                " data yang dipilih?"
              ),
              "Konfirmasi",
              async () => {
                safeOpenModal("loading", "Memindahkan ke trash...");

                try {
                  await handleBulkDelete(selectedItems);
                  resetFiltersAndDom();
                  await Promise.resolve(onActionSuccess?.());
                  try {
                    await Promise.resolve(onActionSuccess?.());
                  } catch (e) {
                    console.warn("onActionSuccess error:", e);
                  }

                  safeCloseModal();

                  try {
                    onClearSelection && onClearSelection();
                  } catch (e) {
                    console.warn("onClearSelection error:", e);
                  }

                  safeOpenModal(
                    "info",
                    buatPesanModal(
                      selectedItems.length,
                      "Data ",
                      "berhasil dihapus."
                    ),
                    "Berhasil"
                  );
                } catch (error) {
                  safeCloseModal();
                  safeOpenModal(
                    "error",
                    error?.message ||
                      buatPesanModal(
                        "Gagal menghapus ",
                        selectedItems.length,
                        " data."
                      ),
                    "Peringatan"
                  );
                }
              }
            );
          }}
        >
          <img
            src="/icons/trash-list.svg"
            alt=""
            title="Delete Selected"
            className="icons"
          />
        </button>
      </div>
    </div>
  );
}

~~~
