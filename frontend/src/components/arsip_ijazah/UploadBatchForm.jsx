// frontend/src/components/arsip_ijazah/UploadBatchForm.jsx
"use client";

import React, { useRef, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import Modal from "@/components/Modal";
import { useUpload } from "@/context/UploadContext";
import Icon from "@/components/ui/Icon";
import HelpIcon from "@/components/ui/HelpIcon";
import { downloadIjazahTemplate } from "@/utils/ijazahActionHandler";

export default function UploadBatchForm({
  inModal = false,
  onClose = null,
  onSuccess = null,
  formId = "form-upload-ijazah-batch",
} = {}) {
  const { startMonitoring } = useUpload();
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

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
        { method: "POST", body: fd },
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

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      await downloadIjazahTemplate();
    } catch (err) {
      console.error("Download template error:", err);
      setModal({
        isOpen: true,
        type: "error",
        title: "Gagal Mengunduh Template",
        message:
          err?.message ||
          "Terjadi kesalahan saat mengunduh file template Excel.",
        onConfirm: null,
      });
    } finally {
      setDownloadingTemplate(false);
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
    <div className="container-label mt-2">
      <label className="block text-xs font-semibold text-slate-600 mb-1">
        {text}
      </label>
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
              <div className="flex items-center justify-between gap-2 my-0">
                <LabelWithHelp
                  text="Data Siswa (Excel)"
                  helpTitle="Info Upload Batch"
                  helpMessage={helpBatchMessage}
                />
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={downloadingTemplate}
                  className="inline-flex items-center my-0 gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg px-2.5 py-1 transition-all shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
                  title="Unduh template Excel untuk metadata batch ijazah"
                >
                  <Icon
                    src="/icons/excel.svg"
                    alt="Excel Icon"
                    className="w-3.5 h-3.5 object-contain"
                  />
                  <span>
                    {downloadingTemplate
                      ? "Mengunduh..."
                      : "Download Template Excel"}
                  </span>
                </button>
              </div>
              <input
                type="file"
                name="data_excel"
                accept=".xlsx,.xls"
                required
                className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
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
                className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
              />

              <p className="text-[10px] text-slate-500 mt-1 ml-2 mb-0 flex items-center gap-1 font-medium">
                <span>⚠️</span>
                <span>Maksimal 50 file PDF dalam satu file ZIP.</span>
              </p>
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
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h2 className="input-excel flex items-center gap-2 m-0">
                  Data Siswa (Excel)
                  <HelpIcon
                    title="Info Upload Batch"
                    message={helpBatchMessage}
                    placement="right"
                  />
                </h2>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={downloadingTemplate}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg px-2.5 py-1 transition-all shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
                  title="Unduh format template Excel untuk metadata batch ijazah"
                >
                  <Icon
                    src="/icons/excel.svg"
                    alt="Excel"
                    className="w-3.5 h-3.5"
                  />
                  <span>
                    {downloadingTemplate
                      ? "Mengunduh..."
                      : "Download Template Excel"}
                  </span>
                </button>
              </div>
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
