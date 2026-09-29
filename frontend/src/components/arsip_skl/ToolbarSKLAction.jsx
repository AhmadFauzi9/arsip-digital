// src/components/ToolbarSKLAction.jsx
"use client";

import React from "react";
import { resetFiltersAndDom } from "@/utils/filterAndSort";
import {
  handleBulkDeleteSKL,
  handleDownloadZipSKL,
} from "@/utils/sklActionHandler";
import Icon from "@/components/ui/Icon";
import { exportSKLToExcel } from "@/utils/exportExcelSKL";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";
import { useUser } from "@/context/UserContext";

export default function ToolbarSKLAction({
  selectedItems = [],
  onBulkEdit,
  onClearSelection,
  openModal,
  onOpenModal,
  onActionSuccess = () => {},
  onUploadSingle,
  onUploadBatch,
}) {
  const { user, role } = useUser();
  const handleOpenModal = openModal || onOpenModal || safeOpenModal;
  return (
    <div className="flex items-center gap-1.5 p-1 px-2 bg-gradient-to-tr from-violet-600 to-indigo-500 border border-slate-200/80 rounded-xl shadow-sm flex-shrink-0">
      {/* === UPLOAD SINGLE SKL === */}
      <button
        id="uploadSingleSKLBtn"
        title="Upload Single SKL"
        type="button"
        className="p-1 rounded-lg text-slate-100 hover:text-violet-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={() => {
          if (typeof onUploadSingle === "function") onUploadSingle();
        }}
      >
        <Icon
          src="/icons/upload-2.svg"
          alt="Upload Single"
          className="w-5 h-5"
        />
      </button>

      {/* === UPLOAD BATCH SKL === */}
      <button
        id="uploadBatchSKLBtn"
        title="Upload Batch SKL"
        type="button"
        className="p-1 rounded-lg text-slate-100 hover:text-violet-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={() => {
          if (typeof onUploadBatch === "function") onUploadBatch();
        }}
      >
        <Icon
          src="/icons/upload-batch-alt.svg"
          alt="Upload Batch"
          className="w-5 h-5"
        />
      </button>

      {/* === BULK EDIT === */}
      <button
        id="editSelectedBtn"
        title="Edit Selected"
        type="button"
        className="p-1 rounded-lg text-slate-100 hover:text-amber-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={() => {
          if (!selectedItems.length) {
            handleOpenModal(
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
          className="w-5 h-5"
        />
      </button>

      {/* === DOWNLOAD ZIP === */}
      <button
        id="downloadSelectedBtn"
        title="Download ZIP Selected"
        type="button"
        className="p-1 rounded-lg text-slate-100 hover:text-blue-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={async () => {
          if (!selectedItems.length) {
            handleOpenModal("info", "Tidak ada data yang dipilih.", "Peringatan");
            return;
          }
          safeOpenModal("loading", "Menyiapkan file ZIP...");
          try {
            await handleDownloadZipSKL(selectedItems);
            safeCloseModal();
            resetFiltersAndDom();
            try {
              onActionSuccess?.();
              onClearSelection?.();
            } catch {}
            handleOpenModal("info", "File ZIP berhasil diunduh.", "Berhasil");
          } catch (err) {
            safeCloseModal();
            handleOpenModal(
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
          className="w-5 h-5"
        />
      </button>

      {/* === DOWNLOAD EXCEL === */}
      <button
        id="exportExcelBtn"
        title="Download Excel Selected"
        type="button"
        className="p-1 rounded-lg text-slate-100 hover:text-emerald-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
        onClick={async () => {
          if (!selectedItems.length) {
            handleOpenModal("info", "Tidak ada data yang dipilih.", "Peringatan");
            return;
          }
          safeOpenModal("loading", "Sedang menyiapkan file Excel...");
          try {
            await exportSKLToExcel(selectedItems);
            safeCloseModal();
            try {
              onActionSuccess?.();
              onClearSelection?.();
            } catch {}
            handleOpenModal("info", "File Excel berhasil diunduh.", "Berhasil");
          } catch (err) {
            safeCloseModal();
            handleOpenModal(
              "error",
              `Gagal export Excel: ${err.message}`,
              "Peringatan"
            );
          }
        }}
      >
        <Icon src="/icons/excel.svg" alt="Download Excel" className="w-5 h-5" />
      </button>

      {/* === DELETE BATCH === */}
      {(role === "superuser" || role === "admin") && (
        <button
          id="deleteSelectedBtn"
          title="Delete Selected"
          type="button"
          className="p-1 rounded-lg text-slate-100 hover:text-rose-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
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
                  await handleBulkDeleteSKL(selectedItems);
                  safeCloseModal();
                  resetFiltersAndDom();
                  onActionSuccess?.();
                  onClearSelection?.();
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
            className="w-5 h-5"
          />
        </button>
      )}
    </div>
  );
}
