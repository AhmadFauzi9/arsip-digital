// src/components/arsip_skl/UploadSKLForm.jsx
"use client";

import React, { useState, useRef } from "react";
import Modal from "../Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import { validateArchiveForm } from "@/utils/validation";
import Icon from "@/components/ui/Icon";
import "@/styles/components/modal-edit-ijazah.css";

export default function UploadSKLForm({
  inModal = false,
  onClose = null,
  onSuccess = null,
  formId = "form-upload-skl-single",
} = {}) {
  const MAX_FILE_SIZE_MB = parseInt(
    process.env.NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB_FILE_SKL || "1",
    10,
  );
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

  const [form, setForm] = useState({
    nama_siswa: "",
    nisn: "",
    tempat_lahir: "",
    tanggal_dd: "",
    tanggal_mm: "",
    tanggal_yyyy: "",
    kelas: "",
    tahun_awal: "",
    tahun_akhir: "",
    keterangan: "",
    file: null,
  });

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const fileInputRef = useRef(null);

  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));

  const handleSuccess = async () => {
    closeModal();
    try {
      if (typeof onSuccess === "function") await onSuccess();
      if (typeof onClose === "function") onClose();
    } catch (error) {
      console.error("Refresh failed after single upload SKL:", error);
      setModal({
        isOpen: true,
        type: "error",
        title: "Peringatan",
        message:
          "SKL berhasil diupload, silakan refresh halaman jika data belum muncul.",
        onConfirm: null,
      });
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setForm((prev) => ({ ...prev, file: null }));
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setModal({
        isOpen: true,
        type: "error",
        title: "Ukuran File Terlalu Besar",
        message: `Maksimal ukuran file adalah ${MAX_FILE_SIZE_MB}MB.`,
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setForm((prev) => ({ ...prev, file: file }));
  };

  const executeUpload = async (formData) => {
    setModal({
      isOpen: true,
      type: "loading",
      title: "Sedang Upload...",
      message: "Mohon tunggu sebentar...",
      onConfirm: null,
    });

    try {
      await makeAuthenticatedRequest(api("/skl/upload"), {
        method: "POST",
        body: formData,
      });

      setModal({
        isOpen: true,
        type: "success",
        title: "Sukses",
        message: "SKL berhasil diunggah.",
        onConfirm: null,
      });

      setForm({
        nama_siswa: "",
        nisn: "",
        tempat_lahir: "",
        tanggal_dd: "",
        tanggal_mm: "",
        tanggal_yyyy: "",
        kelas: "",
        tahun_awal: "",
        tahun_akhir: "",
        keterangan: "",
        file: null,
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Upload SKL Error:", err);
      const status = err.status || err.response?.status;
      const errorMessage =
        err.response?.data?.error || err.message || "Gagal mengunggah SKL.";

      if (status === 409) {
        setModal({
          isOpen: true,
          type: "warning",
          title: "Data Sudah Ada",
          message: errorMessage,
          onConfirm: null,
        });
        return;
      }

      setModal({
        isOpen: true,
        type: "error",
        title: "Upload Gagal",
        message: errorMessage,
        onConfirm: null,
      });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const errorMsg = validateArchiveForm(form, form.file, MAX_FILE_SIZE_MB);
    if (errorMsg) {
      setModal({
        isOpen: true,
        type: "error",
        title: "Validasi Gagal",
        message: errorMsg,
      });
      return;
    }

    const tanggalLahir = `${String(form.tanggal_dd).padStart(
      2,
      "0",
    )}/${String(form.tanggal_mm).padStart(2, "0")}/${form.tanggal_yyyy}`;
    const tahunLulus = `${form.tahun_awal}-${form.tahun_akhir}`;

    const fd = new FormData();
    fd.append("nama", form.nama_siswa);
    fd.append("nisn", form.nisn);
    fd.append("tempat_lahir", form.tempat_lahir);
    fd.append("tanggal_lahir", tanggalLahir);
    fd.append("kelas", form.kelas);
    fd.append("tahun_lulus", tahunLulus);
    fd.append("keterangan", form.keterangan || "-");
    fd.append("file_skl", form.file);

    executeUpload(fd, false);
  };

  // =========================
  // RENDER: MODE MODAL
  // =========================
  if (inModal) {
    return (
      <>
        <div className="p-4 space-y-4 bg-white/90 backdrop-blur overflow-y-auto flex-1">
          <form id={formId} className="edit-form" onSubmit={handleSubmit}>
            <input
              type="text"
              name="nama_siswa"
              placeholder="Nama Siswa"
              value={form.nama_siswa}
              onChange={handleChange}
            />

            <input
              type="text"
              name="nisn"
              placeholder="NISN (10 digit)"
              value={form.nisn}
              onChange={handleChange}
            />

            <input
              type="text"
              name="tempat_lahir"
              placeholder="Tempat Lahir"
              value={form.tempat_lahir}
              onChange={handleChange}
            />

            <label>Tanggal Lahir</label>
            <div className="form-row" style={{ display: "flex", gap: "10px" }}>
              <input
                type="number"
                name="tanggal_dd"
                placeholder="DD"
                min="1"
                max="31"
                onChange={handleChange}
                value={form.tanggal_dd}
                style={{ flex: 1 }}
              />
              <span className="separator">/</span>
              <input
                type="number"
                name="tanggal_mm"
                placeholder="MM"
                min="1"
                max="12"
                onChange={handleChange}
                value={form.tanggal_mm}
                style={{ flex: 1 }}
              />
              <span className="separator">/</span>
              <input
                type="number"
                name="tanggal_yyyy"
                placeholder="YYYY"
                min="1900"
                max="2100"
                onChange={handleChange}
                value={form.tanggal_yyyy}
                style={{ flex: 1 }}
              />
            </div>

            <input
              type="text"
              name="kelas"
              placeholder="Kelas"
              value={form.kelas}
              onChange={handleChange}
            />

            <label>Tahun Lulus</label>
            <div className="form-row" style={{ display: "flex", gap: "10px" }}>
              <input
                type="text"
                name="tahun_awal"
                placeholder="2024"
                onChange={handleChange}
                value={form.tahun_awal}
                style={{ flex: 1 }}
              />
              <span className="separator">-</span>
              <input
                type="text"
                name="tahun_akhir"
                placeholder="2025"
                onChange={handleChange}
                value={form.tahun_akhir}
                style={{ flex: 1 }}
              />
            </div>

            <textarea
              className="textarea-resize"
              name="keterangan"
              placeholder="Keterangan (Opsional)"
              value={form.keterangan}
              onChange={handleChange}
            />

            <label>File SKL (PDF - Maks {MAX_FILE_SIZE_MB}MB)</label>
            <input
              type="file"
              name="file"
              accept="application/pdf"
              onChange={handleFileChange}
              ref={fileInputRef}
              className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
            />
          </form>
        </div>
        <div className="bg-slate-50 p-4 flex justify-end gap-2.5 border-t border-slate-200">
          {onClose && (
            <button
              type="button"
              className="bg-white border border-slate-300 rounded-full px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-all cursor-pointer"
              onClick={onClose}
            >
              Batal
            </button>
          )}
          <button
            type="submit"
            form={formId}
            className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-full px-6 py-2 text-sm font-bold shadow-[0_8px_20px_rgba(79,70,229,0.3)] hover:shadow-[0_12px_28px_rgba(79,70,229,0.4)] hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            Upload
          </button>
        </div>

        <Modal
          isOpen={modal.isOpen}
          type={modal.type}
          title={modal.title}
          message={modal.message}
          onClose={() => {
            if (modal.type === "success") {
              handleSuccess();
            } else {
              closeModal();
            }
          }}
          onConfirm={modal.onConfirm}
        />
      </>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-6 md:p-5 bg-white/80 backdrop-blur-xl border border-white/50 shadow-sm">
      <div className="flex items-center gap-3 pb-4 border-b border-slate-200/80 mb-5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center text-white shadow-sm">
          <Icon
            src="/icons/upload-cloud.svg"
            alt="Upload Icon"
            className="w-5 h-5 text-white"
          />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-800">
            Upload Single SKL
          </h2>
          <p className="text-xs text-slate-500">
            Unggah dokumen SKL perorangan siswa
          </p>
        </div>
      </div>

      <form id="uploadSKLForm" className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Nama Siswa
          </label>
          <input
            type="text"
            name="nama_siswa"
            placeholder="Nama Lengkap Siswa"
            value={form.nama_siswa}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              NISN (10 digit)
            </label>
            <input
              type="text"
              name="nisn"
              placeholder="NISN (10 digit)"
              value={form.nisn}
              onChange={handleChange}
              maxLength={10}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tempat Lahir
            </label>
            <input
              type="text"
              name="tempat_lahir"
              placeholder="Kota / Kabupaten"
              value={form.tempat_lahir}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Tanggal Lahir:
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              name="tanggal_dd"
              placeholder="DD"
              min="1"
              max="31"
              onChange={handleChange}
              value={form.tanggal_dd}
              className="w-full px-3 py-2 text-center rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
            />
            <span className="text-slate-400 font-bold">/</span>
            <input
              type="number"
              name="tanggal_mm"
              placeholder="MM"
              min="1"
              max="12"
              onChange={handleChange}
              value={form.tanggal_mm}
              className="w-full px-3 py-2 text-center rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
            />
            <span className="text-slate-400 font-bold">/</span>
            <input
              type="number"
              name="tanggal_yyyy"
              placeholder="YYYY"
              min="1900"
              max="2100"
              onChange={handleChange}
              value={form.tanggal_yyyy}
              className="w-full px-3 py-2 text-center rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Kelas
            </label>
            <input
              type="text"
              name="kelas"
              placeholder="Kelas (contoh: 9A)"
              value={form.kelas}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tahun Lulus:
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                name="tahun_awal"
                placeholder="2024"
                onChange={handleChange}
                value={form.tahun_awal}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
              />
              <span className="text-slate-400 font-bold">-</span>
              <input
                type="text"
                name="tahun_akhir"
                placeholder="2025"
                onChange={handleChange}
                value={form.tahun_akhir}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Keterangan (Opsional)
          </label>
          <textarea
            name="keterangan"
            placeholder="Catatan tambahan dokumen SKL..."
            value={form.keterangan}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition-all resize-y min-h-[75px]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            File SKL (PDF - Maks {MAX_FILE_SIZE_MB}MB)
          </label>
          <div className="border-2 border-slate-300 rounded-xl p-3 bg-slate-50 hover:bg-white transition-colors">
            <input
              type="file"
              name="file"
              accept="application/pdf"
              onChange={handleFileChange}
              ref={fileInputRef}
              className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-full px-6 py-2.5 font-bold shadow-[0_8px_20px_rgba(79,70,229,0.3)] hover:shadow-[0_12px_28px_rgba(79,70,229,0.4)] hover:-translate-y-0.5 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <span>Unggah Dokumen SKL</span>
          <span>➜</span>
        </button>
      </form>

      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({ ...modal, isOpen: false })}
        onConfirm={modal.onConfirm}
      />
    </div>
  );
}
