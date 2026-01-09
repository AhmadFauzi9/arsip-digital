// FILE: src/components/ActionButtons.jsx (MODIFIKASI)
"use client";

import { resetFiltersAndDom } from "@/utils/filterAndSort";
import React from "react";
import Icon from "@/components/ui/Icon";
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
          <Icon src="/icons/restore-green.svg" alt="Restore" />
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
          <Icon src="/icons/delete-red.svg" alt="Delete Permanent" />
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
        <Icon src="/icons/view-eye-black.svg" alt="View" />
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
        <Icon src="/icons/edit-blue.svg" alt="Edit" />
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
        <Icon src="/icons/download-green.svg" alt="Download" />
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
        <Icon src="/icons/delete-red.svg" alt="Delete" />
      </button>
    </td>
  );
}
