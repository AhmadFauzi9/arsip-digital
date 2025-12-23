// src/components/ToolbarSKLAction.jsx
"use client";

import React from "react";
import { resetFiltersAndDom } from "@/utils/filterAndSort";
import {
  handleBulkDeleteSKL,
  handleDownloadZipSKL,
} from "@/utils/sklActionHandler";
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
  onOpenModal,
  onActionSuccess = () => {},
}) {
  const { user, role, loaing } = useUser();
  return (
    <div className="container-filters">
      <div className="toolbar-button">
        {/* === BULK EDIT === */}
        <button
          id="editSelectedBtn"
          onClick={async () => {
            if (!selectedItems.length) {
              onOpenModal(
                // 👈 DIUBAH PENGGUNAANNYA
                "info",
                "Pilih minimal 1 item untuk diedit",
                "Peringatan"
              );
              return;
            }
            if (onBulkEdit) return onBulkEdit(selectedItems);
            onOpenModal("info", "Bulk edit belum diimplementasikan.", "Info"); // 👈 DIUBAH PENGGUNAANNYA
          }}
        >
          <img src="/icons/edit-list.svg" alt="" className="icons" />
        </button>

        {/* === DOWNLOAD ZIP === */}
        <button
          id="downloadSelectedBtn"
          onClick={async () => {
            if (!selectedItems.length) {
              onOpenModal("info", "Tidak ada data yang dipilih.", "Peringatan"); // 👈 DIUBAH PENGGUNAANNYA
              return;
            }
            onOpenModal("loading", "Menyiapkan file ZIP..."); // 👈 DIUBAH PENGGUNAANNYA
            try {
              await handleDownloadZipSKL(selectedItems);
              safeCloseModal();
              resetFiltersAndDom();
              try {
                onActionSuccess?.();
                onClearSelection?.();
              } catch {}
              onOpenModal("info", "File ZIP berhasil diunduh.", "Berhasil"); // 👈 DIUBAH PENGGUNAANNYA
            } catch (err) {
              safeCloseModal();
              onOpenModal(
                // 👈 DIUBAH PENGGUNAANNYA
                "error",
                `Gagal download ZIP: ${err.message}`,
                "Peringatan"
              );
            }
          }}
        >
          <img src="/icons/zip-file.svg" alt="" className="icons" />
        </button>

        {/* === DOWNLOAD EXCEL === */}
        <button
          id="exportExcelBtn"
          onClick={async () => {
            if (!selectedItems.length) {
              onOpenModal("info", "Tidak ada data yang dipilih.", "Peringatan"); // 👈 DIUBAH PENGGUNAANNYA
              return;
            }
            onOpenModal("loading", "Sedang menyiapkan file Excel..."); // 👈 DIUBAH PENGGUNAANNYA
            try {
              await exportSKLToExcel(selectedItems);
              safeCloseModal();
              try {
                onActionSuccess?.();
                onClearSelection?.();
              } catch {}
              onOpenModal("info", "File Excel berhasil diunduh.", "Berhasil"); // 👈 DIUBAH PENGGUNAANNYA
            } catch (err) {
              safeCloseModal();
              onOpenModal(
                // 👈 DIUBAH PENGGUNAANNYA
                "error",
                `Gagal export Excel: ${err.message}`,
                "Peringatan"
              );
            }
          }}
        >
          <img src="/icons/excel2.svg" alt="" className="icons" />
        </button>

        {/* === DELETE BATCH === */}
        {(role === "superuser" || role === "admin") && (
          <button
            id="deleteSelectedBtn"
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
            <img src="/icons/trash-list.svg" alt="" className="icons" />
          </button>
        )}
      </div>
    </div>
  );
}
