// src/components/ToolbarLogActions.jsx
"use client";

import React from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";
import { resetFiltersAndDom } from "@/utils/filterAndSort";
import Icon from "@/components/ui/Icon";

/**
 * ToolbarLogAction
 * - Reusable toolbar for log pages (log-batch-skl, log-batch-ijazah, log-uploaded-file-*, etc.)
 * - Features: Export Excel (calls provided onExport or triggers exportFn prop) and Batch Delete
 *
 * Props:
 * - selectedItems: array of items (each item must have ID or id)
 * - deleteEndpoint: string api path (e.g. "/log_uploaded/log_batch_skl/delete/batch" or "/log_uploaded/delete/batch")
 * - onExport: optional callback invoked when export button clicked (e.g. () => exportLogToExcel(...))
 * - onActionSuccess: async callback to run after successful delete (e.g. fetchData)
 * - onClearSelection: callback to clear selection in parent
 */
export default function ToolbarLogAction({
  selectedItems = [],
  deleteEndpoint = "",
  onExport = null,
  onActionSuccess = () => {},
  onClearSelection = () => {},
}) {
  const count = Array.isArray(selectedItems) ? selectedItems.length : 0;

  const performBatchDeleteApi = async (items) => {
    if (!deleteEndpoint)
      throw new Error("deleteEndpoint belum diset pada ToolbarLogAction");
    const ids = items.map((i) => i.ID ?? i.id).filter(Boolean);
    await makeAuthenticatedRequest(api(deleteEndpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
  };

  const handleExportClick = async () => {
    if (!count) {
      safeOpenModal("info", "Tidak ada data yang dipilih.", "Peringatan");
      return;
    }
    try {
      if (typeof onExport === "function") {
        await onExport(selectedItems);
      } else {
        safeOpenModal("info", "Fungsi export belum disediakan.", "Info");
      }
    } catch (e) {
      console.error("Export gagal:", e);
      safeOpenModal(
        "error",
        e?.message || "Gagal mengekspor data.",
        "Peringatan"
      );
    }
  };

  const handleDeleteConfirm = () => {
    if (!count) {
      safeOpenModal("info", "Tidak ada data yang dipilih.", "Peringatan");
      return;
    }

    safeOpenModal(
      "confirm",
      buatPesanModal("Hapus", count, " data terpilih?"),
      "Konfirmasi",
      async () => {
        safeOpenModal("loading", "Menghapus data...");
        try {
          await performBatchDeleteApi(selectedItems);

          resetFiltersAndDom();

          if (typeof onActionSuccess === "function") {
            try {
              await Promise.resolve(onActionSuccess?.());
            } catch (e) {
              console.warn("onActionSuccess error:", e);
            }
          }

          safeCloseModal();

          try {
            onClearSelection && onClearSelection();
          } catch (e) {
            console.warn("onClearSelection error:", e);
          }

          safeOpenModal(
            "info",
            buatPesanModal("Data", count, " berhasil dihapus."),
            "Berhasil"
          );
        } catch (err) {
          safeCloseModal();
          console.error("Batch delete gagal:", err);
          safeOpenModal(
            "error",
            err?.message || "Gagal menghapus data.",
            "Peringatan"
          );
        }
      }
    );
  };

  return (
    <div className="flex items-center gap-1.5 p-1 px-2 bg-gradient-to-tr from-violet-600 to-indigo-500 border border-slate-200/80 rounded-xl shadow-sm flex-shrink-0">
      {/* === DOWNLOAD EXCEL === */}
      <button
        id="exportExcelBtn"
        onClick={handleExportClick}
        title="Download Excel Selected"
        type="button"
        className="p-1 rounded-lg text-slate-100 hover:text-emerald-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
      >
        <Icon
          src="/icons/excel.svg"
          alt="Export Excel"
          className="w-5 h-5"
        />
      </button>

      {/* === DELETE BATCH === */}
      <button
        id="deleteSelectedBtn"
        onClick={handleDeleteConfirm}
        title="Delete Selected"
        type="button"
        className="p-1 rounded-lg text-slate-100 hover:text-rose-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
      >
        <Icon
          src="/icons/trash-list.svg"
          alt="Hapus Terpilih"
          className="w-5 h-5"
        />
      </button>
    </div>
  );
}
