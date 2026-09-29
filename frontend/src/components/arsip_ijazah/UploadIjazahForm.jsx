// frontend/src/components/arsip_ijazah/UploadIjazahForm.jsx
"use client";

import React, { useState, useRef } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import Modal from "@/components/Modal";
import { api } from "@/utils/config";
import { validateArchiveForm } from "@/utils/validation";
import Icon from "@/components/ui/Icon";

export default function UploadIjazahForm({
  inModal = false,
  onClose = null,
  onSuccess = null,
  formId = "form-upload-ijazah-single",
} = {}) {
  const MAX_FILE_SIZE_MB = parseInt(
    process.env.NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB_FILE_IJAZAH || "2",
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
      if (typeof onSuccess === "function") {
        await onSuccess();
      }
      if (typeof onClose === "function") {
        onClose();
      }
    } catch (error) {
      console.error("Refresh failed after single upload:", error);
      setModal({
        isOpen: true,
        type: "error",
        title: "Peringatan Penting",
        message:
          "Ijazah berhasil diupload, tetapi tampilan gagal diperbarui otomatis. Silakan refresh halaman browser Anda (tekan F5).",
        onConfirm: null,
      });
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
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
        onConfirm: null,
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setForm((prev) => ({ ...prev, file }));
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
      await makeAuthenticatedRequest(api("/ijazah/upload"), {
        method: "POST",
        body: formData,
      });

      setModal({
        isOpen: true,
        type: "success",
        title: "Sukses",
        message: "Ijazah berhasil diunggah.",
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
      console.error("Upload Ijazah Error:", err);

      const status = err.status || err.response?.status;
      const errorMessage =
        err.response?.data?.error || err.message || "Gagal mengunggah Ijazah.";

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
        onConfirm: null,
      });
      return;
    }

    const tanggalLahir = `${String(form.tanggal_dd).padStart(2, "0")}/${String(
      form.tanggal_mm,
    ).padStart(2, "0")}/${form.tanggal_yyyy}`;
    const tahunLulus = `${form.tahun_awal}-${form.tahun_akhir}`;

    const fd = new FormData();
    fd.append("nama", form.nama_siswa);
    fd.append("nisn", form.nisn);
    fd.append("tempat_lahir", form.tempat_lahir);
    fd.append("tanggal_lahir", tanggalLahir);
    fd.append("kelas", form.kelas);
    fd.append("tahun_lulus", tahunLulus);
    fd.append("keterangan", form.keterangan || "-");
    fd.append("file_ijazah", form.file);

    executeUpload(fd);
  };

  // =========================
  // RENDER: MODE MODAL (tanpa footer tombol)
  // =========================
  if (inModal) {
    return (
      <>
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

          <label>File Ijazah (PDF - Maks {MAX_FILE_SIZE_MB}MB)</label>
          <input
            type="file"
            name="file"
            accept="application/pdf"
            className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
            onChange={handleFileChange}
            ref={fileInputRef}
          />
        </form>

        <Modal
          isOpen={modal.isOpen}
          type={modal.type}
          title={modal.title}
          message={modal.message}
          onClose={() => {
            if (modal.type === "success") {
              handleSuccess();
              return;
            }
            closeModal();
          }}
          onConfirm={modal.onConfirm}
        />
      </>
    );
  }

  // =========================
  // RENDER: MODE LAMA (halaman)
  // =========================
  return (
    <div className="container-upload">
      <div className="card-header">
        <Icon src="/icons/upload-cloud.svg" alt="Icon" className="icon-title" />
        <div className="title">
          <h1>Upload Single Ijazah</h1>
        </div>
      </div>

      <div className="card">
        <div className="form-section">
          <form
            id="uploadIjazahForm"
            className="upload-form"
            onSubmit={handleSubmit}
          >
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

            <label className="label-section">Tanggal Lahir:</label>
            <div className="input-row">
              <input
                type="number"
                name="tanggal_dd"
                placeholder="DD"
                min="1"
                max="31"
                onChange={handleChange}
                value={form.tanggal_dd}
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
              />
            </div>

            <input
              type="text"
              name="kelas"
              placeholder="Kelas"
              value={form.kelas}
              onChange={handleChange}
            />

            <label
              style={{
                alignSelf: "center",
                marginTop: "10px",
                fontSize: "12px",
                color: "#555",
              }}
            >
              Tahun Lulus:
            </label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type="text"
                name="tahun_awal"
                placeholder="2024"
                onChange={handleChange}
                value={form.tahun_awal}
              />
              <span style={{ alignContent: "center", fontWeight: "bold" }}>
                -
              </span>
              <input
                type="text"
                name="tahun_akhir"
                placeholder="2025"
                onChange={handleChange}
                value={form.tahun_akhir}
              />
            </div>

            <textarea
              className="textarea-resize"
              name="keterangan"
              placeholder="Keterangan (Opsional)"
              value={form.keterangan}
              onChange={handleChange}
            />

            <label className="label-section">
              File Ijazah (PDF - Maks {MAX_FILE_SIZE_MB}MB)
            </label>
            <input
              type="file"
              name="file"
              accept="application/pdf"
              onChange={handleFileChange}
              ref={fileInputRef}
            />

            <button type="submit" className="btn btn-primary">
              Upload
            </button>
          </form>
        </div>
      </div>

      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={closeModal}
        onConfirm={modal.onConfirm}
      />
    </div>
  );
}
