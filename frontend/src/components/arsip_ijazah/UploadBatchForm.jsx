// src/components/UploadBatchForm.jsx
"use client";

import React, { useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import Modal from "../Modal";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

export default function UploadBatchForm() {
  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const closeModal = () => setModal((prev) => ({ ...prev, isOpen: false }));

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

    setModal({
      isOpen: true,
      type: "loading",
      title: "Sedang Upload Batch",
      message: "Mohon tunggu sebentar...",
    });

    try {
      // ⬇️ makeAuthenticatedRequest langsung kembalikan JSON
      const data = await makeAuthenticatedRequest(api("/ijazah/upload_batch"), {
        method: "POST",
        body: fd,
      });

      const gagal = Array.isArray(data?.gagal) ? data.gagal : [];
      const sukses = Array.isArray(data?.sukses) ? data.sukses : [];

      if (gagal.length > 0) {
        const detail =
          gagal.length > 10
            ? gagal.slice(0, 10).join("\n") +
              `\n...(+${gagal.length - 10} lainnya)`
            : gagal.join("\n");

        setModal({
          isOpen: true,
          type: "info",
          title: `Upload selesai — Gagal ${gagal.length}`,
          message: `Sukses: ${sukses.length}\nGagal: ${gagal.length}\n\nDetail:\n${detail}`,
        });
      } else {
        setModal({
          isOpen: true,
          type: "info",
          title: "Sukses",
          message: `Semua file berhasil diunggah (${sukses.length} file).`,
        });
      }

      formElement.reset();
    } catch (err) {
      console.error("Batch upload error:", err);
      setModal({
        isOpen: true,
        type: "info",
        title: "Error",
        message:
          err?.message ||
          err?.response?.message ||
          "Gagal mengunggah batch ijazah.",
      });
    }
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
