// FILE: src/components/ActionButtonsBerkasSiswa.jsx
"use client";

import React from "react";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";
import {
  handleEdit,
  handleSingleDownloadMultipleFiles,
  handleTrash,
} from "@/utils/berkasSiswaActionHandler";

export default function ActionButtonsBerkasSiswa({
  item,
  onActionSuccess = () => {},
  onUploadClick = () => {},
}) {
  // Fungsi untuk menangani hapus data siswa
  const handleDelete = () => {
    const studentName = item.NamaSiswa || item.nama_siswa || "siswa ini";

    safeOpenModal(
      "confirm",
      `Apakah Anda yakin ingin menghapus data dan berkas (Ijazah & KK) dari ${studentName}?<br><br>
      <strong>Perhatian:</strong> Tindakan ini akan memindahkan data ke trash dan tidak dapat dibatalkan.`,
      "Konfirmasi Hapus Data Siswa",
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

  return (
    <td className="btn-action">
      {/* === EDIT & UPLOAD === */}
      <button
        className="btn-edit"
        title="Edit Data & Upload Berkas"
        onClick={() => handleEdit(item, onUploadClick)}
      >
        <img src="/icons/edit-blue.svg" alt="Edit" />
      </button>

      {/* === DOWNLOAD SINGLE (Ijazah PDF & KK PDF) === */}
      <button
        title="Download Berkas (Ijazah & KK PDF)"
        className="btn-download"
        onClick={async () => {
          try {
            safeOpenModal("loading", "Memproses download 2 file PDF...");

            const resultMessage = await handleSingleDownloadMultipleFiles(item);

            safeCloseModal();
            safeOpenModal("info", resultMessage, "Berhasil");
          } catch (err) {
            safeCloseModal();
            safeOpenModal(
              "error",
              err?.message || "Gagal mendownload berkas.",
              "Peringatan"
            );
          }
        }}
      >
        <img src="/icons/download-green.svg" alt="Download" />
      </button>

      {/* === DELETE === */}
      <button
        className="btn-delete"
        title="Hapus Data Siswa"
        onClick={handleDelete}
      >
        <img src="/icons/delete-red.svg" alt="Delete" />
      </button>
    </td>
  );
}
