// src/components/ToolbarTrashActions.jsx
"use client";

import { resetFiltersAndDom } from "@/utils/filterAndSort";
import React from "react";
import Icon from "@/components/ui/Icon";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";
import {
  restoreIjazahBatch,
  permanentDeleteIjazahBatch,
} from "@/utils/ijazahActionHandler";

export default function ToolbarTrashActions({
  selectedItems = [],
  onClearSelection,
  onActionSuccess = () => {},
}) {
  const count = Array.isArray(selectedItems) ? selectedItems.length : 0;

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
            await restoreIjazahBatch(selectedItems);
          } else {
            await permanentDeleteIjazahBatch(selectedItems);
          }

          resetFiltersAndDom();

          try {
            if (typeof onActionSuccess === "function") {
              await Promise.resolve(onActionSuccess?.());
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
            "Berhasil"
          );
        } catch (err) {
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
      <div className="toolbar-actions">
        <button
          id="restoreSelectedBtn"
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
