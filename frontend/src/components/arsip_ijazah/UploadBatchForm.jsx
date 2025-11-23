"use client";

import React, { useState, useRef } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import Modal from "@/components/Modal";

export default function UploadBatchForm() {
  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // Ref untuk menyimpan form data agar bisa dikirim ulang saat konfirmasi overwrite
  const formDataRef = useRef(null);
  const formRef = useRef(null);

  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));

  // --- FUNGSI UPLOAD UTAMA (REUSABLE) ---
  const processUpload = async (formData, force = false) => {
    setModal({
      isOpen: true,
      type: "loading",
      title: force ? "Menimpa Data..." : "Sedang Upload",
      message: "Mohon tunggu sebentar...",
    });

    try {
      // Tambahkan query param jika force update
      const endpoint = force
        ? "/ijazah/upload_batch?force_update=true"
        : "/ijazah/upload_batch";

      const data = await makeAuthenticatedRequest(api(endpoint), {
        method: "POST",
        body: formData,
      });

      const gagal = Array.isArray(data?.gagal) ? data.gagal : [];
      const sukses = Array.isArray(data?.sukses) ? data.sukses : [];

      // --- LOGIKA DETEKSI DUPLIKAT ---
      // Mencari pesan error spesifik dari backend ("sudah ada" atau "force_update")
      const duplicateErrors = gagal.filter(
        (msg) =>
          msg.toLowerCase().includes("sudah ada") ||
          msg.toLowerCase().includes("force_update")
      );

      // Jika ada error duplikat DAN ini bukan mode force, tampilkan konfirmasi
      if (!force && duplicateErrors.length > 0) {
        setModal({
          isOpen: true,
          type: "confirm",
          title: "Data Sudah Ada",
          message: `Ditemukan ${duplicateErrors.length} data Ijazah yang NISN-nya sudah ada. Apakah Anda ingin menimpa (Update) data tersebut dengan file baru?`,
          onConfirm: () => {
            // Panggil ulang fungsi dengan force = true
            processUpload(formData, true);
          },
        });
        return; // Berhenti di sini, jangan reset form dulu
      }
      // --------------------------------

      if (gagal.length > 0) {
        const detail =
          gagal.length > 10
            ? gagal.slice(0, 10).join("\n") +
              `\n...(+${gagal.length - 10} lainnya)`
            : gagal.join("\n");

        setModal({
          isOpen: true,
          type: "info",
          title: `Upload Selesai — Gagal ${gagal.length}`,
          message: `Sukses: ${sukses.length}\nGagal: ${gagal.length}\n\nDetail Error:\n${detail}`,
        });
      } else {
        setModal({
          isOpen: true,
          type: "success",
          title: "Sukses",
          message: `Semua file berhasil diunggah (${sukses.length} file).`,
        });
      }

      // Reset form hanya jika proses selesai tuntas
      if (formRef.current) formRef.current.reset();
      formDataRef.current = null;
    } catch (err) {
      console.error("Batch upload error:", err);
      setModal({
        isOpen: true,
        type: "error",
        title: "Error",
        message:
          err?.message ||
          err?.response?.message ||
          "Gagal mengunggah batch ijazah.",
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formElement = e.target;
    const fd = new FormData(formElement);

    const excelFile = fd.get("data_excel");
    const zipFile = fd.get("zip_file");

    if (!excelFile || !zipFile) {
      setModal({
        isOpen: true,
        type: "info",
        title: "Error",
        message: "Kedua file (Excel dan ZIP) wajib dipilih.",
      });
      return;
    }

    // Simpan ref data form
    formDataRef.current = fd;

    // Mulai proses upload (mode normal/non-force)
    await processUpload(fd, false);
  };

  return (
    <div className="container-upload upload-batch">
      <div className="card-header">
        <img
          src="/icons/upload-batch-black.svg"
          alt="Upload Batch Icon"
          className="icons"
        />
        <div className="title">
          <h1>Upload Batch Ijazah</h1>
        </div>
      </div>
      <div className="card">
        <div className="form-section">
          <form
            ref={formRef}
            id="batchUploadForm"
            className="upload-form"
            onSubmit={handleSubmit}
          >
            <h2 className="input-excel">Data Siswa (Excel)</h2>
            <input
              type="file"
              className="input-excel"
              name="data_excel"
              accept=".xlsx,.xls"
              required
            />

            <h2 className="input-zip">File Ijazah (Zip)</h2>
            <input
              type="file"
              className="input-zip"
              name="zip_file"
              accept="application/zip"
              required
            />

            <button type="submit" className="btn btn-primary">
              Upload
            </button>
          </form>
        </div>
        <div className="form-section">
          <span>
            Apabila data ijazah masih tersimpan di
            <span style={{ fontWeight: "bold" }}> Trash Ijazah </span>, mohon
            hapus atau pulihkan data tersebut terlebih dahulu
            <span style={{ fontWeight: "bold" }}>
              untuk mencegah error saat melakukan unggah ulang.
            </span>
          </span>
        </div>
      </div>

      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={closeModal}
        onConfirm={async () => {
          // Handle async confirm agar loading state modal berjalan mulus
          if (modal.onConfirm) {
            await modal.onConfirm();
          } else {
            closeModal();
          }
        }}
      />
    </div>
  );
}
