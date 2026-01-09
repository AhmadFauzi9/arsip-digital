// src/components/trash_berkas_siswa/ToolbarTrashBerkasSiswaActions.jsx
"use client";

import { resetFiltersAndDom } from "@/utils/filterAndSort";
import React from "react";
import Icon from "@/components/ui/Icon";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function ToolbarTrashActions({
  selectedItems = [],
  onClearSelection,
  onActionSuccess,
}) {
  const count = selectedItems?.length || 0;

  const restoreBatch = async (items) => {
    const ids = items.map((i) => i.ID ?? i.id).filter(Boolean);

    return makeAuthenticatedRequest(api("/berkas_siswa/restore/batch"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
  };

  const deletePermanentBatch = async (items) => {
    const ids = items.map((i) => i.ID ?? i.id).filter(Boolean);

    return makeAuthenticatedRequest(
      api("/berkas_siswa/delete/permanent/batch"),
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      }
    );
  };

  const handleConfirmAndDo = (type) => {
    if (!count) {
      safeOpenModal("info", "Tidak ada data yang dipilih.", "Peringatan");
      return;
    }

    const verb = type === "restore" ? "Pulihkan" : "Hapus permanen";
    const doingMsg =
      type === "restore" ? "Memulihkan data..." : "Menghapus data permanen...";

    safeOpenModal(
      "confirm",
      buatPesanModal(`${verb}`, count, " data yang dipilih?"),
      "Konfirmasi",
      async () => {
        safeOpenModal("loading", doingMsg);

        try {
          if (type === "restore") {
            await restoreBatch(selectedItems);
          } else {
            await deletePermanentBatch(selectedItems);
          }

          // Pastikan refresh data selesai dulu
          try {
            if (typeof onActionSuccess === "function") {
              await onActionSuccess();
            }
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
              "Data",
              count,
              type === "restore"
                ? " berhasil dipulihkan."
                : " berhasil dihapus."
            ),
            "Sukses"
          );
        } catch (err) {
          console.error(err);
          safeCloseModal();
          safeOpenModal(
            "error",
            err?.message || "Terjadi kesalahan saat memproses data.",
            "Gagal"
          );
        }
      }
    );
  };

  return (
    <div className="container-filters berkas-siswa-toolbar">
      <div className="toolbar-actions">
        <button
          id="resetFiltersBtn"
          className="toolbar-btn"
          onClick={resetFiltersAndDom}
          title="Reset Filter"
        >
          <Icon
            src="/icons/refresh-black.svg"
            alt="Reset"
            className="toolbar-button reset-icon"
          />
        </button>

        <button
          id="restoreSelectedBtn"
          className="toolbar-btn"
          onClick={() => handleConfirmAndDo("restore")}
          title="Restore Selected"
        >
          <Icon
            src="/icons/undo-green.svg"
            alt="Restore"
            className="toolbar-button restore-icon"
          />
        </button>

        <button
          id="deletePermanentBtn"
          className="toolbar-btn"
          onClick={() => handleConfirmAndDo("delete")}
          title="Permanen Delete Selected"
        >
          <Icon
            src="/icons/trash-list.svg"
            alt="Delete Permanent"
            className="toolbar-button delete-all-icon"
          />
        </button>
      </div>
    </div>
  );
}
