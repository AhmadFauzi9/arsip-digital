// src/components/ToolbarLogActions.jsx
"use client";

import React from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";
import { resetFiltersAndDom } from "@/utils/filterAndSort";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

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
        // Berikan selectedItems ke callback agar parent bisa memilih data mana yang diexport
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
        // user confirmed
        safeOpenModal("loading", "Menghapus data...");
        try {
          await performBatchDeleteApi(selectedItems);

          // reset dom/filters (sama seperti toolbar trash)
          resetFiltersAndDom();

          // tunggu onActionSuccess jika ada
          if (typeof onActionSuccess === "function") {
            try {
              await Promise.resolve(onActionSuccess?.());
            } catch (e) {
              console.warn("onActionSuccess error:", e);
            }
          }

          // close loading
          safeCloseModal();

          // clear selection di parent
          try {
            onClearSelection && onClearSelection();
          } catch (e) {
            console.warn("onClearSelection error:", e);
          }

          // show success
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
    <div className="container-filters">
      <div className="toolbar-button">
        <button
          id="exportExcelBtn"
          onClick={handleExportClick}
          title="Export Excel"
        >
          <img src="/icons/excel2.svg" alt="Export Excel" className="icons" />
        </button>

        <button
          id="deleteSelectedBtn"
          onClick={handleDeleteConfirm}
          title="Hapus Terpilih"
        >
          <img
            src="/icons/trash-list.svg"
            alt="Hapus Terpilih"
            className="icons"
          />
        </button>
      </div>
    </div>
  );
}
