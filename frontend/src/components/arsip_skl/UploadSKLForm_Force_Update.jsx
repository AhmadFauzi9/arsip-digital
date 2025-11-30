// src/components/UploadSKLForm.jsx
"use client";

import React, { useState, useRef } from "react";
import Modal from "../Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function UploadSKLForm() {
  // Ambil ukuran maksimal dari .env (Default 1MB)
  const MAX_FILE_SIZE_MB = parseInt(
    process.env.NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB_FILE_SKL || "1",
    10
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

  // Ref untuk input file agar bisa di-reset manual
  const fileInputRef = useRef(null);

  // --- HANDLER INPUT ---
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

    // Validasi ukuran di frontend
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

  // --- VALIDASI FORM ---
  const validate = () => {
    const {
      nama_siswa,
      nisn,
      tempat_lahir,
      tanggal_dd,
      tanggal_mm,
      tanggal_yyyy,
      kelas,
      tahun_awal,
      tahun_akhir,
      file,
    } = form;

    if (!nama_siswa.trim() || nama_siswa.length > 50)
      return "Nama siswa wajib diisi (maks 50 karakter).";
    if (!/^\d{10}$/.test(nisn)) return "NISN harus 10 digit angka.";
    if (!tempat_lahir.trim()) return "Tempat lahir wajib diisi.";

    if (!tanggal_dd || !tanggal_mm || !tanggal_yyyy)
      return "Tanggal lahir wajib diisi lengkap.";
    // Validasi angka tanggal sederhana
    if (
      tanggal_dd < 1 ||
      tanggal_dd > 31 ||
      tanggal_mm < 1 ||
      tanggal_mm > 12 ||
      tanggal_yyyy < 1900
    )
      return "Tanggal lahir tidak valid.";

    if (!kelas.trim()) return "Kelas wajib diisi.";

    if (
      !tahun_awal ||
      !tahun_akhir ||
      tahun_awal.length !== 4 ||
      tahun_akhir.length !== 4
    )
      return "Tahun lulus wajib format YYYY (misal: 2024).";
    if (Number(tahun_akhir) !== Number(tahun_awal) + 1)
      return "Tahun lulus harus selisih 1 tahun (misal: 2024 - 2025).";

    if (!file) return "File PDF SKL wajib diunggah.";
    if (file.type !== "application/pdf") return "Hanya menerima file PDF.";

    return null;
  };

  // --- FUNGSI UPLOAD CORE (Recursive untuk Force Update) ---
  const executeUpload = async (formData, isForce = false) => {
    const endpoint = isForce ? "/skl/upload?force_update=true" : "/skl/upload";
    const loadingTitle = isForce ? "Memperbarui Data..." : "Sedang Upload...";

    setModal({
      isOpen: true,
      type: "loading",
      title: loadingTitle,
      message: "Mohon tunggu sebentar...",
    });

    try {
      await makeAuthenticatedRequest(api(endpoint), {
        method: "POST",
        body: formData,
      });

      // --- SUKSES ---
      setModal({
        isOpen: true,
        type: "success",
        title: "Sukses",
        message: isForce
          ? "Data SKL berhasil diperbarui."
          : "SKL berhasil diunggah.",
      });

      // Reset Form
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

      // Ambil detail error dari backend
      const status = err.status || err.response?.status;
      let errorMessage =
        err.response?.data?.error || err.message || "Gagal mengunggah SKL.";

      // CASE 1: DUPLIKAT NISN (409)
      if (status === 409) {
        setModal({
          isOpen: true,
          type: "confirm",
          title: "Data Sudah Ada",
          message:
            "Data dengan NISN ini sudah ada. Apakah Anda ingin menimpa (Update) data lama dengan file baru?",
          onConfirm: () => executeUpload(formData, true), // Retry dengan force=true
        });
        return;
      }

      // CASE 2: SALAH TIPE DOKUMEN (400) - Pesan dari backend "File terdeteksi sebagai IJAZAH..."
      if (
        status === 400 &&
        errorMessage.toLowerCase().includes("terdeteksi sebagai")
      ) {
        setModal({
          isOpen: true,
          type: "error",
          title: "Salah Jenis Dokumen", // Judul lebih spesifik
          message: errorMessage, // Tampilkan pesan backend: "File terdeteksi sebagai IJAZAH..."
        });
        return;
      }

      // CASE 3: ERROR LAINNYA
      setModal({
        isOpen: true,
        type: "error",
        title: "Upload Gagal",
        message: errorMessage,
      });
    }
  };

  // --- HANDLER SUBMIT UTAMA ---
  const handleSubmit = (e) => {
    e.preventDefault();

    const errorMsg = validate();
    if (errorMsg) {
      setModal({
        isOpen: true,
        type: "error",
        title: "Validasi Gagal",
        message: errorMsg,
      });
      return;
    }

    // Format Data
    const tanggalLahir = `${form.tanggal_dd.padStart(
      2,
      "0"
    )}/${form.tanggal_mm.padStart(2, "0")}/${form.tanggal_yyyy}`;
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

    // Jalankan upload
    executeUpload(fd, false);
  };

  return (
    <div className="container-upload">
      <div className="card-header">
        <img
          src="/icons/upload-black.svg"
          alt="Upload Icon"
          className="icons"
        />
        <div className="title">
          <h1>Upload Single SKL</h1>
        </div>
      </div>

      <div className="card">
        <div className="form-section">
          <form
            id="uploadSKLForm"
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

            {/* Input Tanggal Lahir */}
            <label
              style={{
                alignSelf: "center",
                marginTop: "10px",
                fontSize: "12px",
                color: "#555",
              }}
            >
              Tanggal Lahir:
            </label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type="number"
                name="tanggal_dd"
                placeholder="DD"
                min="1"
                max="31"
                onChange={handleChange}
                value={form.tanggal_dd}
              />
              <span style={{ alignContent: "center", fontWeight: "bold" }}>
                /
              </span>
              <input
                type="number"
                name="tanggal_mm"
                placeholder="MM"
                min="1"
                max="12"
                onChange={handleChange}
                value={form.tanggal_mm}
              />
              <span style={{ alignContent: "center", fontWeight: "bold" }}>
                /
              </span>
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

            {/* Input Tahun Lulus */}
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
              name="keterangan"
              placeholder="Keterangan (Opsional)"
              style={{ resize: "vertical", minHeight: "60px" }}
              value={form.keterangan}
              onChange={handleChange}
            />

            {/* Input File */}
            <label
              style={{ marginTop: "10px", fontSize: "12px", fontWeight: "500" }}
            >
              File SKL (PDF - Maks {MAX_FILE_SIZE_MB}MB)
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
        onClose={() => setModal({ ...modal, isOpen: false })}
        onConfirm={modal.onConfirm}
      />
    </div>
  );
}
