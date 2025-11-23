// src/components/ToolbarBerkasSiswaAction.jsx
"use client";

import React, { useState } from "react";
import { safeOpenModal } from "@/components/Modal";
import {
  handleDownloadZipByKelas,
  handlePrintTable,
  handleBulkDeleteByKelas,
} from "@/utils/berkasSiswaActionHandler";

// 🧩 Import modal yang sudah digabung
import { UploadBatchBerkasSiswaForm } from "@/components/berkas_siswa/uploadBerkasSiswaFormModal";

/**
 * Toolbar aksi untuk halaman Berkas Siswa
 * Aksi akan beroperasi berdasarkan tab yang sedang aktif.
 * Pastikan activeTab digunakan dengan benar
 */
export default function ToolbarBerkasSiswaAction({
  openModal,
  onActionSuccess = () => {},
  // Props untuk menentukan tab yang aktif
  activeTab,
}) {
  const [isUploadBatchOpen, setIsUploadBatchOpen] = useState(false);

  const handleWarning = (action) => {
    openModal(
      "info",
      `Tidak ada data untuk ${action}. Pastikan Anda berada di tab kelas yang benar.`,
      "Peringatan"
    );
  };

  return (
    <>
      {/* === TOOLBAR BUTTONS === */}
      <div className="container-filters berkas-siswa-toolbar">
        <div className="toolbar-button">
          {/* === UPLOAD BATCH === */}
          <button
            id="uploadBatchBtn"
            title="Upload Data Siswa (Excel)"
            onClick={() => setIsUploadBatchOpen(true)}
          >
            <img
              src="/icons/upload-batch-black.svg"
              alt="Upload Batch"
              className="icons"
            />
          </button>

          {/* === DOWNLOAD ZIP PER KELAS (Berdasarkan Tab Aktif) === */}
          <button
            id="downloadZipBtn"
            title={`Download Semua Berkas (ZIP) untuk Kelas ${activeTab}`}
            onClick={async () => {
              if (!activeTab) {
                handleWarning("diunduh (ZIP)");
                return;
              }
              openModal(
                "loading",
                `Sedang menyiapkan semua berkas kelas ${activeTab}...`,
                "Memulai Download"
              );
              try {
                // Gunakan activeTab langsung, tanpa menghapus "KELAS "
                await handleDownloadZipByKelas(activeTab);
                openModal(
                  "success",
                  `Berhasil download data kelas ${activeTab}`,
                  "Berhasil"
                );
              } catch (err) {
                openModal(
                  "error",
                  `Gagal Download ZIP: ${
                    err.message || "Terjadi kesalahan pada server."
                  }`,
                  "Peringatan"
                );
              }
            }}
          >
            <img
              src="/icons/zip-file.svg"
              alt="Download ZIP"
              className="icons"
            />
          </button>

          {/* === PRINT TABEL (Berdasarkan Tab Aktif) === */}
          <button
            id="printTableBtn"
            title="Cetak Tabel yang Ditampilkan"
            onClick={() => {
              if (!activeTab) {
                handleWarning("dicetak");
                return;
              }
              handlePrintTable();
            }}
          >
            <img
              src="/icons/print-black.svg"
              alt="Print Table"
              className="icons"
            />
          </button>

          {/* === BULK DELETE PER KELAS (Berdasarkan Tab Aktif) === */}
          <button
            id="deleteAllBtn"
            title={`Hapus Semua Data di Kelas ${activeTab} (Soft Delete)`}
            onClick={() => {
              if (!activeTab) {
                handleWarning("dihapus");
                return;
              }
              // Gunakan activeTab langsung, tanpa menghapus "KELAS "
              const kelas = activeTab;
              openModal(
                "confirm",
                `Anda yakin ingin memindahkan SEMUA data di kelas '${kelas}' ke Sampah?`,
                "Konfirmasi",
                async () => {
                  openModal(
                    "loading",
                    "Menghapus data, mohon tunggu...",
                    "Menghapus"
                  );
                  try {
                    await handleBulkDeleteByKelas(kelas);
                    openModal(
                      "success",
                      "Berhasil dipindahkan ke sampah.",
                      "Berhasil"
                    );
                    onActionSuccess(); // Refresh tabel
                  } catch (err) {
                    openModal(
                      "error",
                      `Gagal menghapus data: ${
                        err.message || "Terjadi kesalahan pada server."
                      }`,
                      "Gagal"
                    );
                  }
                }
              );
            }}
          >
            <img
              src="/icons/trash-list.svg"
              alt="Delete All"
              className="icons"
            />
          </button>
        </div>
      </div>

      {/* === MODAL UPLOAD BATCH === */}
      <UploadBatchBerkasSiswaForm
        isOpen={isUploadBatchOpen}
        onClose={() => setIsUploadBatchOpen(false)}
        onSuccess={onActionSuccess}
      />
    </>
  );
}
