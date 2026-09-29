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
    <div className="flex items-center gap-1.5 p-1 px-2 bg-gradient-to-tr from-violet-600 to-indigo-500 border border-slate-200/80 rounded-xl shadow-sm flex-shrink-0">
      <button
        id="restoreSelectedBtn"
        type="button"
        onClick={() => handleConfirmAndDo("restore")}
        title="Restore Selected"
        className="p-1 rounded-lg text-slate-100 hover:text-emerald-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
      >
        <Icon
          src="/icons/undo-green.svg"
          alt="Restore"
          className="w-5 h-5"
        />
      </button>

      <button
        id="deletePermanentBtn"
        type="button"
        onClick={() => handleConfirmAndDo("delete")}
        title="Permanen Delete Selected"
        className="p-1 rounded-lg text-slate-100 hover:text-rose-600 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200/60 transition-all duration-150 active:scale-95 flex items-center justify-center cursor-pointer"
      >
        <Icon
          src="/icons/trash-list.svg"
          alt="Delete Permanent"
          className="w-5 h-5"
        />
      </button>
    </div>
  );
}
