// frontend/src/components/arsip_ijazah/UploadBatchForm.jsx
"use client";

import React, { useRef, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import Modal from "@/components/Modal";
import { useUpload } from "@/context/UploadContext";
import HelpIcon from "@/components/ui/HelpIcon";

export default function UploadBatchForm({
  inModal = false,
  onClose = null,
  onSuccess = null,
  formId = "form-upload-ijazah-batch",
} = {}) {
  const { startMonitoring } = useUpload();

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

  const handleInitSuccessClose = async () => {
    closeModal();
    try {
      if (typeof onSuccess === "function") await onSuccess();
      if (typeof onClose === "function") onClose();
    } catch (e) {
      console.error("Post init success callback failed:", e);
      if (typeof onClose === "function") onClose();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);

    const excelFile = fd.get("data_excel");
    const zipFile = fd.get("zip_file");

    if (!excelFile || !zipFile) {
      setModal({
        isOpen: true,
        type: "info",
        title: "Error",
        message: "Kedua file (Excel dan ZIP) wajib dipilih.",
        onConfirm: null,
      });
      return;
    }

    setModal({
      isOpen: true,
      type: "loading",
      title: "Menginisialisasi...",
      message: "Sedang mengirim data ke server...",
      onConfirm: null,
    });

    try {
      const response = await makeAuthenticatedRequest(
        api("/ijazah/upload_batch"),
        { method: "POST", body: fd }
      );

      const { batch_id } = response;
      startMonitoring(batch_id);

      if (formRef.current) formRef.current.reset();

      setModal({
        isOpen: true,
        type: "success",
        title: "Berhasil",
        message:
          "Upload batch berhasil dimulai. Progres akan muncul melalui notifikasi dan dapat dilihat di Log Batch Ijazah.",
        onConfirm: null,
      });
    } catch (err) {
      console.error("Batch upload init error:", err);
      const errorMessage =
        err?.response?.data?.error ||
        err?.message ||
        "Gagal memulai upload batch.";

      setModal({
        isOpen: true,
        type: "error",
        title: "Gagal Upload",
        message: errorMessage,
        onConfirm: null,
      });
    }
  };

  const helpBatchMessage = (
    <small>
      Proses <b>upload batch</b> berjalan di latar belakang. Anda bebas
      berpindah halaman. Notifikasi akan muncul di pojok kanan bawah saat
      selesai. Pastikan data Excel dan nama dalam file Ijazah sesuai. Sistem
      akan otomatis <b>melewati</b> data yang NISN-nya sudah ada (Duplikat) dan
      akan mencatatnya di menu <b>(Log Upload Ijazah)</b>.
    </small>
  );

  const helpOcrMessage = (
    <small>
      Proses <b>single upload</b> memiliki prioritas hasil scan{" "}
      <b>OCR &gt; Form</b>. Jika terdapat data dari scan <b>OCR</b> yang tidak
      sesuai dengan file Ijazah, silakan edit manual pada menu{" "}
      <b>(Arsip Ijazah - Edit Ijazah)</b>.
    </small>
  );

  const LabelWithHelp = ({ text, helpTitle, helpMessage }) => (
    <div className="container-label">
      <h2>{text}</h2>
      <HelpIcon title={helpTitle} message={helpMessage} placement="right" />
    </div>
  );

  // =========================
  // RENDER: MODE MODAL (tanpa footer tombol)
  // =========================
  if (inModal) {
    return (
      <>
        <div className="card">
          <div className="form-section">
            <form
              id={formId}
              ref={formRef}
              className="upload-form"
              onSubmit={handleSubmit}
            >
              <LabelWithHelp
                text="Data Siswa (Excel)"
                helpTitle="Info Upload Batch"
                helpMessage={helpBatchMessage}
              />
              <input
                type="file"
                name="data_excel"
                accept=".xlsx,.xls"
                required
                style={{ marginBottom: "15px" }}
              />

              <LabelWithHelp
                text="File Ijazah (Zip)"
                helpTitle="Info Prioritas OCR"
                helpMessage={helpOcrMessage}
              />
              <input
                type="file"
                name="zip_file"
                accept="application/zip"
                required
              />

              <small style={{ display: "block", marginTop: 4, color: "#666" }}>
                Maksimal 50 file PDF dalam satu file ZIP.
              </small>
            </form>
          </div>
        </div>

        <Modal
          isOpen={modal.isOpen}
          type={modal.type}
          title={modal.title}
          message={modal.message}
          onClose={() => {
            if (modal.type === "success") {
              handleInitSuccessClose();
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
  // RENDER: MODE HALAMAN (tetap seperti sebelumnya)
  // =========================
  return (
    <>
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
              <h2 className="input-excel">
                Data Siswa (Excel)
                <HelpIcon
                  title="Info Upload Batch"
                  message={helpBatchMessage}
                  placement="right"
                />
              </h2>
              <input
                type="file"
                className="input-excel"
                name="data_excel"
                accept=".xlsx,.xls"
                required
              />

              <h2 className="input-zip">
                File Ijazah (Zip)
                <HelpIcon
                  title="Info Prioritas OCR"
                  message={helpOcrMessage}
                  placement="right"
                />
              </h2>
              <input
                type="file"
                className="input-zip"
                name="zip_file"
                accept="application/zip"
                required
              />
              <small className="batch-note">
                Maksimal 50 file PDF dalam satu file ZIP.
              </small>

              <button type="submit" className="btn btn-primary">
                Upload
              </button>
            </form>
          </div>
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
    </>
  );
}
