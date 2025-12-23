"use client";

import React, { useState, useEffect } from "react";
import { safeOpenModal } from "@/components/Modal";
import { useUser } from "@/context/UserContext";
import {
  handleDownloadZipByKelas,
  handlePrintTable,
  handleBulkDeleteByKelas,
  handleBulkSoftDeleteByKelas,
} from "@/utils/berkasSiswaActionHandler";

export default function ToolbarBerkasSiswaAction({
  onActionSuccess = () => {},
  activeTab,
  onUploadBatch,
  onAddSiswa,
}) {
  // Ambil role
  const { user, role, loading } = useUser();

  const handleWarning = (action) => {
    safeOpenModal(
      "info",
      `Tidak ada data untuk ${action}. Pastikan Anda berada di halaman kelas yang benar.`,
      "Peringatan"
    );
  };

  return (
    <>
      {/* === TOOLBAR BUTTONS === */}
      <div className="container-filters berkas-siswa-toolbar">
        <div className="toolbar-button">
          {/* === TAMBAH SISWA === */}
          <button
            id="addSiswaBtn"
            title="Tambah Data Siswa"
            onClick={onAddSiswa}
          >
            <img
              src="/icons/add-profile-blue.svg"
              alt="Add Siswa"
              className="icons"
            />
          </button>

          {/* === UPLOAD BATCH === */}
          <button
            id="uploadBatchBtn"
            title="Upload Data Siswa (Excel)"
            onClick={onUploadBatch}
          >
            <img
              src="/icons/upload-batch-black.svg"
              alt="Upload Batch"
              className="icons"
            />
          </button>

          <button
            id="downloadZipBtn"
            title={`Download Semua Berkas (ZIP) untuk ${activeTab.replace(
              "_",
              " "
            )}`}
            onClick={async () => {
              if (!activeTab) {
                handleWarning("diunduh (ZIP)");
                return;
              }
              safeOpenModal(
                "loading",
                `Sedang menyiapkan semua berkas ${activeTab.replace(
                  "_",
                  " "
                )}...`,
                "Memulai Download"
              );
              try {
                await handleDownloadZipByKelas(activeTab);
                safeOpenModal(
                  "success",
                  `Berhasil download data ${activeTab.replace("_", " ")}`,
                  "Berhasil"
                );
              } catch (err) {
                safeOpenModal(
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

          {(role === "superuser" || role === "admin") && (
            <button
              id="deleteAllBtn"
              title={`Hapus Semua Data di ${activeTab.replace(
                "_",
                " "
              )} (Soft Delete)`}
              onClick={() => {
                if (!activeTab) {
                  handleWarning("dihapus");
                  return;
                }
                safeOpenModal(
                  "confirm",
                  `Anda yakin ingin memindahkan SEMUA data di '${activeTab.replace(
                    "_",
                    " "
                  )}' ke Sampah?`,
                  "Konfirmasi",
                  async () => {
                    safeOpenModal(
                      "loading",
                      "Menghapus data, mohon tunggu...",
                      "Menghapus"
                    );
                    try {
                      await handleBulkSoftDeleteByKelas(activeTab);
                      safeOpenModal(
                        "success",
                        "Berhasil dipindahkan ke sampah.",
                        "Berhasil"
                      );
                      onActionSuccess();
                    } catch (err) {
                      safeOpenModal(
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
          )}
        </div>
      </div>
    </>
  );
}
