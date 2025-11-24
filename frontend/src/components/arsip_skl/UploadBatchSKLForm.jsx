// src/components/arsip_skl/UploadBatchSKLForm.jsx
"use client";

import React, { useState, useRef } from "react";
import Modal from "../Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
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
        }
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
    <div className="container-upload upload-batch">
      <div className="card-header">
        <img src="/icons/upload-batch-black.svg" alt="Icon" className="icons" />
        <div className="title">
          <h1>Upload Batch SKL</h1>
        </div>
      </div>
      <div className="card">
        <div className="form-section">
          <form ref={formRef} className="upload-form" onSubmit={handleSubmit}>
            <h2 className="input-excel">Data Siswa (Excel)</h2>
            <input
              type="file"
              className="input-excel"
              name="data_excel"
              accept=".xlsx,.xls"
              required
            />

            <h2 className="input-zip">File SKL (Zip)</h2>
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
          Proses upload berjalan di latar belakang. Anda bebas berpindah
          halaman. Notifikasi akan muncul di pojok kanan bawah saat selesai.
          Pastikan data Excel dan nama dalam file SKL sesuai. Sistem akan
          otomatis <b>melewati</b> data yang NISN-nya sudah ada (Duplikat) dan
          akan mecatatnya di menu <b>(Log Upload SKL)</b>.
        </span>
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
