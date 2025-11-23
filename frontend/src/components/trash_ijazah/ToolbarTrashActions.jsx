// src/components/ToolbarTrashActions.jsx
"use client";

import { resetFiltersAndDom } from "@/utils/filterAndSort";
import React from "react";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

export default function ToolbarTrashActions({
  selectedItems = [],
  onClearSelection,
  onActionSuccess = () => {},
}) {
  const count = Array.isArray(selectedItems) ? selectedItems.length : 0;

  const performRestoreApi = async (items) => {
    const ids = items.map((i) => i.ID ?? i.id).filter(Boolean);
    await makeAuthenticatedRequest(api("/ijazah/restore/batch"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
  };

  const performPermanentDeleteApi = async (items) => {
    const ids = items.map((i) => i.ID ?? i.id).filter(Boolean);
    await makeAuthenticatedRequest(api("/ijazah/batch/permanent_delete"), {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
  };

  const handleConfirmAndDo = (type) => {
    if (!count) {
      safeOpenModal("info", "Tidak ada data yang dipilih.", "Peringatan");
      return;
    }

    const verb = type === "restore" ? "Pulihkan" : "Hapus permanen";
    const doingMsg =
      type === "restore" ? "Memulihkan data..." : "Menghapus data permanen...";

    // Tampilkan modal konfirmasi (global)
    safeOpenModal(
      "confirm",
      buatPesanModal(`${verb}`, count, " data yang dipilih?"),
      "Konfirmasi",
      async () => {
        // user menekan OK -> mulai loading
        safeOpenModal("loading", doingMsg);

        try {
          // Lakukan request sendiri
          if (type === "restore") {
            await performRestoreApi(selectedItems);
          } else {
            await performPermanentDeleteApi(selectedItems);
          }

          resetFiltersAndDom();

          // === PERBAIKAN: AWAIT onActionSuccess ===
          try {
            if (typeof onActionSuccess === "function") {
              await onActionSuccess();
            }
          } catch (e) {
            console.warn("onActionSuccess error:", e);
          }
          // ========================================

          // Tutup loading setelah parent selesai refresh data
          safeCloseModal();

          // Sekaligus panggil onClearSelection
          try {
            onClearSelection && onClearSelection();
          } catch (e) {
            console.warn("onClearSelection error:", e);
          }

          // Tampilkan feedback sukses
          safeOpenModal(
            "info",
            buatPesanModal(
              "Data",
              count,
              type === "restore"
                ? " berhasil dipulihkan."
                : " berhasil dihapus."
            ),
            "Berhasil"
          );
        } catch (err) {
          // Tutup loading lalu tampilkan error
          safeCloseModal();
          console.error(`${verb} gagal:`, err);
          safeOpenModal(
            "error",
            err?.message || buatPesanModal(`${verb} gagal `, count, " data."),
            "Peringatan"
          );
        }
      }
    );
  };

  return (
    <div className="container-filters">
      <div className="toolbar-button">
        {/* === RESTORE BATCH === */}
        <button
          id="restoreSelectedBtn"
          onClick={() => handleConfirmAndDo("restore")}
          title="Restore Selected"
        >
          <img src="/icons/undo-green.svg" alt="Restore" className="icons" />
        </button>

        {/* === DELETE PERMANEN BATCH === */}
        <button
          id="deletePermanentBtn"
          onClick={() => handleConfirmAndDo("delete")}
          title="Permanen Delete Selected"
        >
          <img
            src="/icons/trash-list.svg"
            alt="Delete Permanent"
            className="icons"
          />
        </button>
      </div>
    </div>
  );
}
