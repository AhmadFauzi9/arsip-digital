// src/components/arsip_skl/UploadBatchSKLForm.jsx
"use client";

import React, { useState, useRef } from "react";
import Modal from "../Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import Icon from "@/components/ui/Icon";
// Import Context
import { useUpload } from "@/context/UploadContext";

export default function UploadBatchSKLForm() {
  const { startMonitoring } = useUpload(); // Pakai Global Context
  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const formRef = useRef(null);
  const closeModal = () => setModal((prev) => ({ ...prev, isOpen: false }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);

    if (!fd.get("data_excel") || !fd.get("zip_file")) {
      setModal({
        isOpen: true,
        type: "info",
        title: "Validasi",
        message: "File wajib dipilih.",
      });
      return;
    }

    setModal({
      isOpen: true,
      type: "loading",
      title: "Menginisialisasi...",
      message: "Mengirim data...",
    });

    try {
      const response = await makeAuthenticatedRequest(
        api("/skl/upload_batch"),
        {
          method: "POST",
          body: fd,
        },
      );

      setModal({ isOpen: false }); // Tutup loading modal

      // START MONITORING (TYPE = 'skl')
      startMonitoring(response.batch_id, "skl");

      e.target.reset(); // Reset form
    } catch (err) {
      console.error("Batch SKL init error:", err);
      let msg = err.message || "Gagal init batch SKL.";
      if (err.response?.data?.error) msg = err.response.data.error;

      setModal({ isOpen: true, type: "error", title: "Gagal", message: msg });
    }
  };

  return (
    <div className="space-y-4">
      {/* Right card: Glass Card Form */}
      <div className="glass-card rounded-2xl p-6 bg-white/70 backdrop-blur-xl border border-white/50 shadow-sm space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-200/80">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
            <Icon
              src="/icons/upload-batch-white.svg"
              alt="Batch Icon"
              className="w-5 h-5 text-white"
            />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              Upload Batch SKL
            </h2>
            <p className="text-xs text-slate-500">
              Unggah data massal via Excel & arsip ZIP
            </p>
          </div>
        </div>

        <form ref={formRef} className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Data Siswa (Excel)
            </label>
            <div className="border-dashed border-2 border-slate-300 rounded-xl p-3 bg-slate-50 hover:bg-white transition-colors">
              <input
                type="file"
                name="data_excel"
                accept=".xlsx,.xls"
                required
                className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              File SKL (Zip)
            </label>
            <div className="border-dashed border-2 border-slate-300 rounded-xl p-3 bg-slate-50 hover:bg-white transition-colors">
              <input
                type="file"
                name="zip_file"
                accept="application/zip"
                required
                className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1 font-medium">
              <span>⚠️</span>
              <span>Maksimal 50 file PDF dalam satu file ZIP.</span>
            </p>
          </div>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-full px-6 py-2.5 font-bold shadow-[0_8px_20px_rgba(79,70,229,0.3)] hover:shadow-[0_12px_28px_rgba(79,70,229,0.4)] hover:-translate-y-0.5 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <span>Unggah Paket Batch</span>
            <span>➜</span>
          </button>
        </form>
      </div>

      {/* Info box bawah */}
      <div className="bg-amber-50/80 border border-amber-200/50 rounded-xl p-4 text-xs leading-relaxed text-amber-900 shadow-sm flex items-start gap-2.5">
        <span className="text-base leading-none">📌</span>
        <div>
          Proses upload berjalan di latar belakang. Anda bebas berpindah
          halaman. Notifikasi akan muncul di pojok kanan bawah saat selesai.
          Pastikan data Excel dan nama dalam file SKL sesuai. Sistem akan
          otomatis <b>melewati</b> data yang NISN-nya sudah ada (Duplikat) dan
          akan mencatatnya di menu <b>(Log Upload SKL)</b>.
        </div>
      </div>

      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={closeModal}
      />
    </div>
  );
}
