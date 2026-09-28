// src/components/ToolbarIjazahActions.jsx
"use client";

import React from "react";
import { resetFiltersAndDom } from "@/utils/filterAndSort";
import Icon from "@/components/ui/Icon";
import {
  // Catatan: Bulk Edit di file ini TIDAK DIPAKAI karena parent (ArsipIjazahPage) yang menangani edit modal.
  handleBulkEdit,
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
  onUploadSingle,
  onUploadBatch,
}) {
  return (
    <div className="flex items-center gap-1.5 p-1 bg-slate-50/80 border border-slate-200/80 rounded-xl shadow-sm">
      {/* === UPLOAD SINGLE IJAZAH (seperti tombol Tambah Data Siswa) === */}
      <button
        id="uploadSingleIjazahBtn"
        title="Upload Single Ijazah"
        type="button"
        className="p-2 rounded-lg text-slate-600 hover:text-violet-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={() => {
          if (typeof onUploadSingle === "function") onUploadSingle();
        }}
      >
        <Icon
          src="/icons/upload-2.svg"
          alt="Upload Single"
          className="w-4 h-4"
        />
      </button>

      {/* === UPLOAD BATCH IJAZAH (seperti Upload Data Siswa Excel) === */}
      <button
        id="uploadBatchIjazahBtn"
        title="Upload Batch Ijazah"
        type="button"
        className="p-2 rounded-lg text-slate-600 hover:text-violet-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={() => {
          if (typeof onUploadBatch === "function") onUploadBatch();
        }}
      >
        <Icon
          src="/icons/upload-batch-alt.svg"
          alt="Upload Batch"
          className="w-4 h-4"
        />
      </button>

      {/* === BULK EDIT === */}
      <button
        id="editSelectedBtn"
        title="Edit Selected"
        type="button"
        className="p-2 rounded-lg text-slate-600 hover:text-amber-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={() => {
          if (!selectedItems.length) {
            openModal(
              "info",
              "Pilih minimal 1 item untuk diedit",
              "Peringatan"
            );
            return;
          }
          onBulkEdit && onBulkEdit(selectedItems);
        }}
      >
        <Icon
          src="/icons/edit-report.svg"
          alt="Edit Selected"
          className="w-4 h-4"
        />
      </button>

      {/* === DOWNLOAD ZIP === */}
      <button
        id="downloadSelectedBtn"
        title="Download ZIP Selected"
        type="button"
        className="p-2 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={async () => {
          if (!selectedItems.length) {
            openModal("info", "Tidak ada data yang dipilih.", "Peringatan");
            return;
          }
          safeOpenModal("loading", "Sedang menyiapkan file ZIP...");
          try {
            await handleDownloadZip(selectedItems);
            safeCloseModal();

            try {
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
            safeCloseModal();
            safeOpenModal(
              "error",
              `Gagal download ZIP: ${err.message}`,
              "Peringatan"
            );
          }
        }}
      >
        <Icon
          src="/icons/zip-file.svg"
          alt="Download ZIP"
          className="w-4 h-4"
        />
      </button>

      {/* === DOWNLOAD EXCEL === */}
      <button
        id="exportExcelBtn"
        title="Download Excel Selected"
        type="button"
        className="p-2 rounded-lg text-slate-600 hover:text-emerald-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={async () => {
          if (!selectedItems.length) {
            openModal("info", "Tidak ada data yang dipilih.", "Peringatan");
            return;
          }
          safeOpenModal("loading", "Sedang menyiapkan file Excel...");
          try {
            await handleDownloadExcel(selectedItems);
            safeCloseModal();

            try {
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
            safeCloseModal();
            safeOpenModal(
              "error",
              `Gagal download Excel: ${err.message}`,
              "Peringatan"
            );
          }
        }}
      >
        <Icon
          src="/icons/excel.svg"
          alt="Download Excel"
          className="w-4 h-4"
        />
      </button>

      {/* === DELETE BATCH (move to trash) === */}
      <button
        id="deleteSelectedBtn"
        title="Delete Selected"
        type="button"
        className="p-2 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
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
        <Icon
          src="/icons/trash-list.svg"
          alt="Delete Selected"
          className="w-4 h-4"
        />
      </button>
    </div>
  );
}
