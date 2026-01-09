// src/components/trash_berkas_siswa/ActionButtonsTrashBerkasSiswa.jsx
"use client";

import React from "react";
import Icon from "@/components/ui/Icon";
import { safeOpenModal, safeCloseModal } from "@/components/Modal";
import {
  handleRestore,
  handlePermanentDelete,
} from "@/utils/berkasSiswaActionHandler";

export default function ActionButtonsTrashBerkasSiswa({
  item,
  onActionSuccess,
}) {
  const doRestore = async () => {
    safeOpenModal("loading", "Memulihkan data...");
    try {
      await handleRestore(item, onActionSuccess);
      safeCloseModal();
      safeOpenModal("success", "Data berhasil dipulihkan.", "Berhasil");
    } catch (e) {
      safeCloseModal();
      safeOpenModal("error", e?.message || "Gagal memulihkan data.", "Gagal");
    }
  };

  const doPermanentDelete = async () => {
    safeOpenModal(
      "confirm",
      "Yakin ingin menghapus data ini secara permanen?",
      "Konfirmasi",
      async () => {
        safeOpenModal("loading", "Menghapus data permanen...");
        try {
          await handlePermanentDelete(item, onActionSuccess);
          safeCloseModal();
          safeOpenModal(
            "success",
            "Data berhasil dihapus permanen.",
            "Berhasil"
          );
        } catch (e) {
          safeCloseModal();
          safeOpenModal(
            "error",
            e?.message || "Gagal menghapus permanen.",
            "Gagal"
          );
        }
      }
    );
  };

  return (
    <td className="btn-action">
      <div className="action-buttons-wrapper">
        <button
          className="btn-restore"
          onClick={doRestore}
          title="Pulihkan"
          type="button"
        >
          <Icon src="/icons/restore-green.svg" alt="Restore" />
        </button>

        <button
          className="btn-delete"
          onClick={doPermanentDelete}
          title="Hapus Permanen"
          type="button"
        >
          <Icon src="/icons/delete-red.svg" alt="Delete" />
        </button>
      </div>
    </td>
  );
}
