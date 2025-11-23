// src/components/UploadSKLForm.jsx
"use client";

import React, { useState, useRef } from "react"; // === TAMBAHAN 1: Import useRef ===
import Modal from "../Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  return API_BASE ? `${API_BASE}/api${path}` : `/api${path}`;
}

export default function UploadSKLForm() {
  // === TAMBAHAN 2: Ambil ukuran maksimal dari .env.local ===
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

  // === TAMBAHAN 3: Buat ref untuk mereset input file ===
  const fileInputRef = useRef(null);

  // Handler input umum (untuk text)
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // === TAMBAHAN 4: Buat handler khusus untuk perubahan file ===
  const handleFileChange = (e) => {
    const file = e.target.files[0];

    // Jika user membatalkan pemilihan file, kosongkan state
    if (!file) {
      setForm((prev) => ({ ...prev, file: null }));
      return;
    }

    // Validasi ukuran file
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setModal({
        isOpen: true,
        type: "error",
        title: "Ukuran File Terlalu Besar",
        message: `Ukuran file terlalu besar. Maksimal ukuran adalah ${MAX_FILE_SIZE_MB}MB.`,
      });
      // Reset input file agar user bisa memilih ulang
      fileInputRef.current.value = "";
      return; // Hentikan proses jika ukuran file terlalu besar
    }

    // Jika validasi lolos, update state form
    setForm((prev) => ({ ...prev, file: file }));
  };

  // === VALIDASI === (tidak perlu diubah, validasi ukuran sudah di frontend)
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
    if (!tempat_lahir.trim() || tempat_lahir.length > 50)
      return "Tempat lahir wajib diisi (maks 50 karakter).";

    if (!tanggal_dd || !tanggal_mm || !tanggal_yyyy)
      return "Tanggal lahir wajib diisi lengkap (dd - mm - yyyy).";
    if (
      isNaN(Number(tanggal_dd)) ||
      isNaN(Number(tanggal_mm)) ||
      isNaN(Number(tanggal_yyyy)) ||
      tanggal_dd < 1 ||
      tanggal_dd > 31 ||
      tanggal_mm < 1 ||
      tanggal_mm > 12 ||
      tanggal_yyyy.length !== 4
    )
      return "Tanggal lahir tidak valid.";

    if (!kelas.trim() || kelas.length > 20)
      return "Kelas wajib diisi (maks 20 karakter).";

    if (!tahun_awal || !tahun_akhir)
      return "Tahun lulus wajib diisi (contoh: 2024 - 2025).";
    if (
      isNaN(Number(tahun_awal)) ||
      isNaN(Number(tahun_akhir)) ||
      tahun_awal.length !== 4 ||
      tahun_akhir.length !== 4
    )
      return "Format tahun lulus tidak valid.";
    if (Number(tahun_akhir) !== Number(tahun_awal) + 1)
      return "Format tahun lulus tidak valid. Contoh: 2024-2025.";

    if (!file) return "File PDF SKL wajib diunggah.";
    if (file.type !== "application/pdf") return "Hanya menerima file PDF.";

    return null;
  };

  // === HANDLE SUBMIT ===
  const handleSubmit = async (e) => {
    e.preventDefault();
    const error = validate();
    if (error) {
      setModal({
        isOpen: true,
        type: "error",
        title: "Validasi Gagal",
        message: error,
      });
      return;
    }

    const tanggalLahir = `${form.tanggal_dd.padStart(
      2,
      "0"
    )}/${form.tanggal_mm.padStart(2, "0")}/${form.tanggal_yyyy}`;
    const tahunLulus = `${form.tahun_awal}-${form.tahun_akhir}`;

    setModal({
      isOpen: true,
      type: "loading",
      title: "Sedang Upload SKL",
      message: "Mohon tunggu sebentar...",
    });

    try {
      const fd = new FormData();
      fd.append("nama", form.nama_siswa);
      fd.append("nisn", form.nisn);
      fd.append("tempat_lahir", form.tempat_lahir);
      fd.append("tanggal_lahir", tanggalLahir); // ✅ kirim dd/mm/yyyy
      fd.append("kelas", form.kelas);
      fd.append("tahun_lulus", tahunLulus);
      fd.append("keterangan", form.keterangan || "-");
      fd.append("file_skl", form.file);

      const res = await makeAuthenticatedRequest(api("/upload/skl"), {
        method: "POST",
        body: fd,
      });

      // Jika NISN sudah ada → tampilkan konfirmasi update
      if (res?.status === 409 || res?.error?.includes("NISN sudah ada")) {
        setModal({
          isOpen: true,
          type: "info",
          title: "Konfirmasi",
          message:
            "Data dengan NISN ini sudah ada. Apakah Anda ingin memperbarui data lama?",
          onConfirm: async () => {
            setModal({
              isOpen: true,
              type: "loading",
              title: "Memperbarui Data SKL",
              message: "Mohon tunggu sebentar...",
            });
            try {
              await makeAuthenticatedRequest(
                api("/upload/skl?force_update=true"),
                {
                  method: "POST",
                  body: fd,
                }
              );
              setModal({
                isOpen: true,
                type: "success",
                title: "Sukses",
                message: "Data SKL berhasil diperbarui.",
              });
              document.getElementById("uploadSKLForm").reset();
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
            } catch (err) {
              console.error("Error update SKL:", err);
              setModal({
                isOpen: true,
                type: "error",
                title: "Error",
                message: "Gagal memperbarui data SKL.",
              });
            }
          },
        });
        return;
      }

      setModal({
        isOpen: true,
        type: "success",
        title: "Sukses",
        message: "SKL berhasil diunggah.",
      });

      document.getElementById("uploadSKLForm").reset();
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
    } catch (err) {
      console.error("Upload error:", err);
      setModal({
        isOpen: true,
        type: "error",
        title: "Upload Gagal",
        message: err.message || "Gagal mengunggah SKL.",
      });
    }
  };

  // === RENDER ===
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

            {/* === Input Tanggal Lahir 3 kolom === */}
            <label style={{ alignSelf: "center", marginTop: "10px" }}>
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
                —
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
                —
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

            {/* === Tahun Lulus 2 kolom === */}
            <label style={{ alignSelf: "center", marginTop: "10px" }}>
              Tahun Lulus:
            </label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type="text"
                name="tahun_awal"
                placeholder="2024"
                value={form.tahun_awal}
                onChange={handleChange}
              />
              <span style={{ alignContent: "center", fontWeight: "bold" }}>
                —
              </span>
              <input
                type="text"
                name="tahun_akhir"
                placeholder="2025"
                value={form.tahun_akhir}
                onChange={handleChange}
              />
            </div>

            <textarea
              name="keterangan"
              placeholder="Keterangan"
              style={{ resize: "vertical", minHeight: "60px" }}
              value={form.keterangan}
              onChange={handleChange}
            />

            {/* === TAMBAHAN 5: Update input file === */}
            <label>File SKL (PDF - Maks {MAX_FILE_SIZE_MB}MB)</label>
            <input
              type="file"
              name="file"
              accept="application/pdf"
              onChange={handleFileChange} // Gunakan handler khusus
              ref={fileInputRef} // Tambahkan ref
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
