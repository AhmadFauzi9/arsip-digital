// FILE: src/components/ActionButtonsBerkasSiswa.jsx
"use client";

import React from "react";
import { safeOpenModal, safeCloseModal } from "@/components/Modal";
import {
  handleEdit,
  handleSingleDownloadMultipleFiles,
  handleTrash,
  handleViewIjazah,
  handleViewKK,
  handleDeleteIjazah,
  handlePermanentDeleteIjazah,
  handleDeleteKK,
  handlePermanentDeleteKK,
} from "@/utils/berkasSiswaActionHandler";

export default function ActionButtonsBerkasSiswa({
  item,
  onActionSuccess = () => {},
  onUploadClick = () => {},
}) {
  // --- 1. HANDLE VIEW ---
  // Kita membungkus ini sedikit agar clean saat dipanggil di onClick
  const triggerView = async (type) => {
    // Fungsi handleViewIjazah/KK di utils sudah menghandle Modal Loading & Error
    if (type === "kk") {
      await handleViewKK(item);
    } else {
      await handleViewIjazah(item);
    }
  };

  // --- 2. HANDLE DELETE FILE SPESIFIK ---
  // Fungsi handlePermanentDeleteIjazah/KK di utils sudah menghandle Modal Confirm, Loading, & Success
  const triggerDeleteFile = (type) => {
    if (type === "ijazah") {
      handlePermanentDeleteIjazah(item, onActionSuccess);
    } else if (type === "kk") {
      handlePermanentDeleteKK(item, onActionSuccess);
    }
  };

  // --- 3. HANDLE DELETE DATA SISWA (TRASH) ---
  // handleTrash di utils HANYA melakukan API call (tidak ada modal),
  // jadi kita perlu mengatur modal konfirmasi manual di sini.
  const handleDeleteStudent = () => {
    const studentName = item.NamaSiswa || item.nama_siswa || "siswa ini";

    safeOpenModal(
      "confirm",
      `Apakah Anda yakin ingin menghapus data dan berkas (Ijazah & KK) ?`,
      "Konfirmasi Hapus Siswa",
      async () => {
        try {
          safeOpenModal("loading", "Menghapus data siswa...");

          await handleTrash(item, onActionSuccess);

          safeCloseModal();
          safeOpenModal(
            "success",
            `Data ${studentName} berhasil dihapus dan dipindahkan ke trash.`,
            "Berhasil"
          );
        } catch (err) {
          safeCloseModal();
          safeOpenModal(
            "error",
            err?.message || "Gagal menghapus data siswa.",
            "Peringatan"
          );
        }
      }
    );
  };

  // Check ketersediaan file untuk visualisasi status dropdown
  const hasIjazah = item.has_ijazah_depan || item.has_ijazah_belakang;
  const hasKK = item.has_kk;

  return (
    <td className="btn-action">
      <div style={{ display: "flex", gap: "5px", justifyContent: "center" }}>
        {/* === 1. VIEW DROPDOWN === */}
        <div className="action-wrapper dropdown-hover-trigger">
          <button className="btn-view" title="Lihat Berkas">
            <img src="/icons/view-eye-black.svg" alt="View" />
          </button>

          <div className="custom-dropdown-menu">
            <button
              className={`dropdown-item ${!hasIjazah ? "disabled" : ""}`}
              onClick={() => hasIjazah && triggerView("ijazah")}
            >
              <span
                className={`dot-indicator ${
                  hasIjazah ? "dot-green" : "dot-red"
                }`}
              ></span>
              Ijazah
            </button>

            <div className="dropdown-divider"></div>

            <button
              className={`dropdown-item ${!hasKK ? "disabled" : ""}`}
              onClick={() => hasKK && triggerView("kk")}
            >
              <span
                className={`dot-indicator ${hasKK ? "dot-green" : "dot-red"}`}
              ></span>
              Kartu Keluarga
            </button>
          </div>
        </div>

        {/* === 2. EDIT & UPLOAD === */}
        <button
          className="btn-edit"
          title="Edit Data & Upload Berkas"
          onClick={() => handleEdit(item, onUploadClick)}
        >
          <img src="/icons/edit-blue.svg" alt="Edit" />
        </button>

        {/* === 3. DOWNLOAD (Ijazah PDF & KK PDF) === */}
        <button
          title="Download Berkas (Ijazah & KK PDF)"
          className="btn-download"
          onClick={async () => {
            try {
              safeOpenModal("loading", "Memproses download...");
              const resultMessage = await handleSingleDownloadMultipleFiles(
                item
              );
              safeCloseModal();
              safeOpenModal("info", resultMessage, "Berhasil");
            } catch (err) {
              safeCloseModal();
              safeOpenModal(
                "error",
                err?.message || "Gagal mendownload.",
                "Error"
              );
            }
          }}
        >
          <img src="/icons/download-green.svg" alt="Download" />
        </button>

        {/* === 4. DELETE FILE SPECIFIC DROPDOWN === */}
        <div className="action-wrapper dropdown-hover-trigger">
          <button className="btn-delete" title="Hapus File Spesifik">
            <img src="/icons/delete-file-red.svg" alt="Delete File" />
          </button>

          <div className="custom-dropdown-menu" style={{ width: "180px" }}>
            <button
              className={`dropdown-item ${!hasIjazah ? "disabled" : ""}`}
              onClick={() => hasIjazah && triggerDeleteFile("ijazah")}
            >
              <span
                className={`dot-indicator ${
                  hasIjazah ? "dot-green" : "dot-red"
                }`}
              ></span>
              Hapus Ijazah
            </button>

            <div className="dropdown-divider"></div>

            <button
              className={`dropdown-item ${!hasKK ? "disabled" : ""}`}
              onClick={() => hasKK && triggerDeleteFile("kk")}
            >
              <span
                className={`dot-indicator ${hasKK ? "dot-green" : "dot-red"}`}
              ></span>
              Hapus KK
            </button>
          </div>
        </div>

        {/* === 5. DELETE SISWA (TRASH) === */}
        <button
          className="btn-delete"
          title="Hapus Data Siswa (Trash)"
          onClick={handleDeleteStudent}
        >
          <img src="/icons/delete-red.svg" alt="Delete" />
        </button>
      </div>
    </td>
  );
}
