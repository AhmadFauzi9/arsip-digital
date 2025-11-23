// src/components/Modal.jsx
"use client";

import React from "react";
import "@/styles/components/modal.css";

// 1. Definisikan Variabel Global untuk Fungsi Handler Modal
// =======================================================

// Variabel untuk menampung fungsi yang akan memperbarui state modal di parent
let setModalStateFunction = () => {
  console.error(
    "Modal state setter not initialized. Call initializeModalHelpers first."
  );
};

// Definisikan fungsi ini di file atau scope yang bisa diakses
export const buatPesanModal = (aksiAwal, namaSiswa, aksiAkhir) => (
  <>
    {aksiAwal} {/* Contoh: "Hapus permanen data" */}
    {""}
    <span style={{ color: "#007bff", fontWeight: "bold" }}>{namaSiswa}</span>
    {aksiAkhir} {/* Contoh: "?" atau "dari daftar?" */}
  </>
);

// Helper supaya gak crash kalau openModal tidak ada
export const safeOpenModal = (type, message, title = "", onConfirm = null) => {
  try {
    setModalStateFunction({
      isOpen: true,
      type,
      title,
      message,
      onConfirm: onConfirm || (() => safeCloseModal()),
    });
  } catch (e) {
    console.error("safeOpenModal failed:", e);
  }
};

// Memanggil openModal() tanpa argumen untuk menutup modal utama.
export const safeCloseModal = () => {
  try {
    setModalStateFunction((prevModalState) => ({
      ...(prevModalState || {}),
      isOpen: false,
      onConfirm: null,
    }));
  } catch (e) {
    console.error("safeCloseModal failed:", e);
  }
};

export default function Modal({
  isOpen,
  type = "info",
  title = "",
  message,
  onClose,
  onConfirm,
}) {
  // Fungsi inisialisasi untuk dipanggil di Parent Component yang memiliki State
  Modal.initializeHelpers = (setter) => {
    setModalStateFunction = setter;
  };

  if (!isOpen) return null;

  const isLoading = type === "loading";
  const isConfirm = type === "confirm";

  // Tambahkan kelas CSS khusus untuk modal loading
  const overlayClass = `modal-overlay ${isLoading ? "loading-modal" : ""}`;

  return (
    <div className={overlayClass}>
      <div className={`modal-box modal-${type}`}>
        {/* Header hanya tampil kalau ada title */}
        {title && (
          <div className="modal-header">
            <h3>{title}</h3>
            {/* Tombol close hanya di info/error/success */}
            {!isLoading && !isConfirm && (
              <button className="modal-close" onClick={onClose}>
                ✖
              </button>
            )}
          </div>
        )}

        <div className={`modal-body ${type === "error" ? "modal-error" : ""}`}>
          {isLoading ? (
            <div className="spinner-container">
              <div className="spinner"></div>
              <span style={{ whiteSpace: "pre-wrap" }}>{message}</span>
            </div>
          ) : (
            <span style={{ whiteSpace: "pre-wrap" }}>{message}</span>
          )}
        </div>

        <div className="modal-footer">
          {isConfirm && (
            <>
              <button onClick={onConfirm} className="btn btn-primary">
                OK
              </button>
              <button onClick={onClose} className="btn btn-secondary">
                Batal
              </button>
            </>
          )}

          {!isConfirm && !isLoading && (
            <button onClick={onClose} className="btn btn-primary">
              Tutup
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
