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
    <div className="container-filters berkas-siswa-toolbar">
      <div className="toolbar-actions">
        {/* === UPLOAD SINGLE IJAZAH (seperti tombol Tambah Data Siswa) === */}
        <button
          id="uploadSingleIjazahBtn"
          title="Upload Single Ijazah"
          onClick={() => {
            if (typeof onUploadSingle === "function") onUploadSingle();
          }}
        >
          <Icon
            src="/icons/upload-2.svg"
            alt=""
            className="toolbar-button add-siswa-icon"
          />
        </button>

        {/* === UPLOAD BATCH IJAZAH (seperti Upload Data Siswa Excel) === */}
        <button
          id="uploadBatchIjazahBtn"
          title="Upload Batch Ijazah"
          onClick={() => {
            if (typeof onUploadBatch === "function") onUploadBatch();
          }}
        >
          <Icon
            src="/icons/upload-batch-alt.svg"
            alt=""
            className="toolbar-button upload-batch-icon"
          />
        </button>

        {/* === BULK EDIT === */}
        <button
          id="editSelectedBtn"
          title="Edit Selected"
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
            alt=""
            className="toolbar-button edit-batch-icon"
          />
        </button>

        {/* === DOWNLOAD ZIP === */}
        <button
          id="downloadSelectedBtn"
          title="Download ZIP Selected"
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
            alt=""
            className="toolbar-button zip-icon"
          />
        </button>

        {/* === DOWNLOAD EXCEL === */}
        <button
          id="exportExcelBtn"
          title="Download Excel Selected"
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
            alt=""
            className="toolbar-button excel-icon"
          />
        </button>

        {/* === DELETE BATCH (move to trash) === */}
        <button
          id="deleteSelectedBtn"
          title="Delete Selected"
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
            alt=""
            className="toolbar-button delete-all-icon"
          />
        </button>
      </div>
    </div>
  );
}
