// src/components/arsip_ijazah/UploadBatchForm.jsx
"use client";

import React, { useState, useRef } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import Modal from "@/components/Modal";
// Import Context Global
import { useUpload } from "@/context/UploadContext";

export default function UploadBatchForm() {
  // Ambil fungsi startMonitoring dari Context Global
  const { startMonitoring } = useUpload();

  // State untuk Modal Lokal (Hanya untuk Validasi Awal & Error Init)
  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const formRef = useRef(null);

  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));

  // --- HANDLER SUBMIT UTAMA ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    const formElement = e.target;
    const fd = new FormData(formElement);

    const excelFile = fd.get("data_excel");
    const zipFile = fd.get("zip_file");

    // 1. Validasi Input
    if (!excelFile || !zipFile) {
      setModal({
        isOpen: true,
        type: "info",
        title: "Error",
        message: "Kedua file (Excel dan ZIP) wajib dipilih.",
      });
      return;
    }

    // 2. Modal Loading Awal (Hanya sebentar sampai backend menerima file)
    setModal({
      isOpen: true,
      type: "loading",
      title: "Menginisialisasi...",
      message: "Sedang mengirim data ke server...",
    });

    try {
      // 3. Request Upload ke Backend
      const response = await makeAuthenticatedRequest(
        api("/ijazah/upload_batch"),
        {
          method: "POST",
          body: fd,
        }
      );

      // 4. Tutup Modal Loading Lokal
      setModal((prev) => ({ ...prev, isOpen: false }));

      const { batch_id } = response;

      // 5. OPER KE GLOBAL CONTEXT
      // "Halo Context, tolong pantau batch_id ini, saya mau ditinggal navigasi."
      startMonitoring(batch_id);

      // 6. Reset Form
      if (formRef.current) formRef.current.reset();
    } catch (err) {
      console.error("Batch upload init error:", err);

      let errorMessage = "Gagal memulai upload batch.";
      if (err.message) errorMessage = err.message;
      if (err.response && err.response.data && err.response.data.error) {
        errorMessage = err.response.data.error;
      }

      setModal({
        isOpen: true,
        type: "error",
        title: "Gagal Upload",
        message: errorMessage,
      });
    }
  };

  return (
    <>
      {/* Container Utama */}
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
              <small
                style={{
                  color: "#666",
                  display: "block",
                  marginBottom: "10px",
                }}
              >
                Maksimal 50 file PDF dalam satu file ZIP.
              </small>

              <button type="submit" className="btn btn-primary">
                Upload
              </button>
            </form>
          </div>
        </div>
        <div className="card catatan">
          <span>
            <small className="pin"></small>
            Proses <b>upload batch</b> berjalan di latar belakang. Anda bebas
            berpindah halaman. Notifikasi akan muncul di pojok kanan bawah saat
            selesai. Pastikan data Excel dan nama dalam file Ijazah sesuai.
            Sistem akan otomatis <b>melewati</b> data yang NISN-nya sudah ada
            (Duplikat) dan akan mecatatnya di menu <b>(Log Upload Ijazah)</b>.
          </span>
        </div>
        <div className="card catatan">
          <span>
            <small className="pin"></small>
            Proses <b>single upload</b> memiliki prioritas hasil scan
            <b> OCR &gt; Form</b> jika terdapat data dari scan <b>OCR</b> yang
            tidak sesuai dengan file Ijazah maka silakan di edit secara manual
            pada menu <b>(Arsip Ijazah - Edit Ijazah)</b>.
          </span>
        </div>
      </div>

      {/* Komponen Modal Standar (Hanya untuk Error Awal / Info Validasi) */}
      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={closeModal}
        onConfirm={modal.onConfirm}
      />
    </>
  );
}
