// src/components/ToolbarBerkasSiswaAction.jsx
"use client";

import React, { useState } from "react";
import { safeOpenModal } from "@/components/Modal";
import {
  handleDownloadZipByKelas,
  handlePrintTable,
  handleBulkDeleteByKelas,
} from "@/utils/berkasSiswaActionHandler";

import { UploadBatchBerkasSiswaForm } from "@/components/berkas_siswa/uploadBerkasSiswaFormModal";

export default function ToolbarBerkasSiswaAction({
  openModal,
  onActionSuccess = () => {},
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
      <div className="container-filters berkas-siswa-toolbar">
        <div className="toolbar-button">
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

          <button
            id="deleteAllBtn"
            title={`Hapus Semua Data di Kelas ${activeTab} (Soft Delete)`}
            onClick={() => {
              if (!activeTab) {
                handleWarning("dihapus");
                return;
              }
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
                    onActionSuccess(); // Panggil refresh untuk aksi hapus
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

      <UploadBatchBerkasSiswaForm
        isOpen={isUploadBatchOpen}
        onClose={() => setIsUploadBatchOpen(false)}
        onSuccess={() => {
          onActionSuccess();
        }}
      />
    </>
  );
}
