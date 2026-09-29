// src/components/Modal.jsx
"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import "@/styles/components/modal.css";

// 1. Definisikan Variabel Global untuk Fungsi Handler Modal
// =======================================================

// Variabel untuk menampung fungsi yang akan memperbarui state modal di parent
let setModalStateFunction = () => {
  console.error(
    "Modal state setter not initialized. Call initializeModalHelpers first.",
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
  children,
  maxWidth = "max-w-sm",
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Fungsi inisialisasi untuk dipanggil di Parent Component yang memiliki State
  Modal.initializeHelpers = (setter) => {
    setModalStateFunction = setter;
  };

  if (!isOpen || !mounted) return null;

  const isLoading = type === "loading";
  const isConfirm = type === "confirm";
  const isCustom = Boolean(children) || type === "custom";

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#070b14]/60 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
        onClick={!isLoading ? onClose : undefined}
      />
      {isLoading ? (
        /* === UNIVERSAL MODERN LOADING MODAL === */
        <div className="relative glass-card bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl rounded-3xl shadow-[0_24px_64px_rgba(0,0,0,0.25),0_0_30px_rgba(99,102,241,0.15)] border border-white/70 dark:border-indigo-500/20 max-w-sm w-full p-7 text-center animate-in zoom-in-95 fade-in duration-200 z-10 flex flex-col items-center">
          {/* Modern Dual Interlocking Spinner Animation */}
          <div className="relative w-16 h-16 mx-auto mb-4 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-indigo-500/20 blur-md animate-pulse" />
            <div className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-indigo-600 border-r-violet-500 animate-spin" />
            <div className="w-10 h-10 rounded-full border-[3px] border-transparent border-b-cyan-500 border-l-indigo-400 animate-[spin_1.5s_linear_infinite_reverse]" />
            <div className="w-2.5 h-2.5 bg-gradient-to-tr from-indigo-500 to-cyan-400 rounded-full animate-ping opacity-80" />
          </div>

          {title && (
            <h3 className="text-base font-bold text-slate-800 dark:text-white mb-1.5 tracking-wide">
              {title}
            </h3>
          )}

          <div className="text-slate-600 dark:text-slate-200 text-sm font-medium leading-relaxed whitespace-pre-wrap tracking-wide">
            {message || "Sedang memproses..."}
          </div>
        </div>
      ) : isCustom ? (
        /* === CUSTOM CONTENT / FORM MODAL (DRY) BACKGROUND MODAL UPLOAD SATUAN/BATCH SKL === */
        <div
          className={`relative bg-white/95 backdrop-blur-xl rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.25)] border border-white/60 max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 z-10`}
          onClick={(e) => e.stopPropagation()}
        >
          {title && (
            <div className="bg-gradient-to-r from-[#23225a] to-indigo-600 p-4 sm:p-5 text-white flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
                {title}
              </h2>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="text-white/80 hover:text-white text-2xl leading-none cursor-pointer"
                  aria-label="Tutup"
                >
                  &times;
                </button>
              )}
            </div>
          )}
          <>{children}</>
        </div>
      ) : (
        /* === STANDARD MODAL (SUCCESS / CONFIRM / ERROR / INFO) === */
        <div className="relative glass-card bg-white/95 backdrop-blur-xl rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.25)] border border-white/60 max-w-sm w-full p-6 text-center animate-in zoom-in-95 duration-200 z-10">
          {type === "success" && (
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3.5 text-2xl font-bold shadow-inner">
              ✓
            </div>
          )}
          {isConfirm && (
            <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-3.5 text-2xl font-bold shadow-inner">
              ⚠️
            </div>
          )}
          {type === "error" && (
            <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3.5 text-2xl font-bold shadow-inner">
              ✕
            </div>
          )}
          {type === "info" && (
            <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-3.5 text-2xl font-bold shadow-inner">
              ℹ️
            </div>
          )}

          {title && (
            <h3 className="text-lg font-bold text-[#23225a] mb-1">{title}</h3>
          )}

          <div className="text-slate-600 text-sm leading-relaxed mb-6 whitespace-pre-wrap">
            {message}
          </div>

          {isConfirm && (
            <div className="flex gap-2.5 justify-center">
              <button
                onClick={onConfirm}
                className="flex-1 bg-[#0d6efd] text-white rounded-lg py-2.5 text-sm font-bold shadow hover:bg-blue-600 transition-all cursor-pointer"
              >
                OK
              </button>
              <button
                onClick={onClose}
                className="flex-1 bg-slate-100 text-slate-700 rounded-lg py-2.5 text-sm font-semibold hover:bg-slate-200 transition-all cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}

          {!isConfirm && (
            <button
              onClick={onClose}
              className="w-full bg-[#23225a] text-white rounded-full py-2.5 text-sm font-bold hover:bg-black transition-all shadow-md cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
