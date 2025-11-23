// src/components/berkas_siswa/uploadBerkasSiswaFormModal.jsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import "@/styles/components/modal-edit-ijazah.css";
import Modal from "@/components/Modal";
import * as XLSX from "xlsx";

// =================================================================================
// KOMPONEN 1: UPLOAD BATCH (MODAL UNTUK UPLOAD FILE EXCEL)
// =================================================================================
export function UploadBatchBerkasSiswaForm({
  isOpen,
  onClose,
  onSuccess,
  tingkat,
}) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const [modalFeedback, setModalFeedback] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // --- PERUBAHAN 1: Kembalikan handleSuccess ke versi sederhana dengan delay ---
  const handleSuccess = async () => {
    closeFeedbackModal(); // Tutup modal sukses terlebih dahulu
    try {
      // Coba refresh data dari komponen induk
      await onSuccess(); // Ini akan memanggil refreshData
      // Jika berhasil, tutup modal upload utama
      onClose();
    } catch (error) {
      // JIKA INI TERJADI, artinya refreshData GAGAL (error 500)
      console.error("Refresh data failed after upload:", error);

      // Tampilkan pesan error yang jelas dan JANGAN tutup modal upload
      openFeedbackModal(
        "error",
        "Data berhasil diupload, tetapi tampilan gagal diperbarui secara otomatis. Silakan tutup pesan ini dan refresh halaman browser Anda (tekan F5).",
        "Peringatan Penting"
      );
    }
  };

  const openFeedbackModal = (
    type,
    message,
    title = "Pemberitahuan",
    onConfirm = null
  ) => {
    setModalFeedback({
      isOpen: true,
      type,
      title,
      message,
      onConfirm,
    });
  };

  const closeFeedbackModal = () => {
    setModalFeedback((prev) => ({ ...prev, isOpen: false }));
  };

  if (!isOpen) return null;

  const validateExcelFile = (file, expectedTingkat) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: "array" });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

          if (jsonData.length < 2) {
            reject("File Excel kosong atau tidak memiliki data siswa.");
            return;
          }

          let expectedPrefixes = [];
          let displayTingkat = ""; // Untuk menampilkan nama kelas yang benar
          switch (expectedTingkat) {
            case "kelas_7":
              expectedPrefixes = ["VII", "7"];
              displayTingkat = "7";
              break;
            case "kelas_8":
              expectedPrefixes = ["VIII", "8"];
              displayTingkat = "8";
              break;
            case "kelas_9":
              expectedPrefixes = ["IX", "9"];
              displayTingkat = "9";
              break;
            case "kelas_10":
              expectedPrefixes = ["X", "10"];
              displayTingkat = "10";
              break;
            case "kelas_11":
              expectedPrefixes = ["XI", "11"];
              displayTingkat = "11";
              break;
            case "kelas_12":
              expectedPrefixes = ["XII", "12"];
              displayTingkat = "12";
              break;
            default:
              reject("Parameter 'tingkat' tidak valid.");
              return;
          }

          const invalidRows = [];
          for (let i = 1; i < jsonData.length; i++) {
            const row = jsonData[i];
            if (row.length < 5) continue;
            const kelas = String(row[3]).trim().toUpperCase();
            const isValid = expectedPrefixes.some((prefix) =>
              kelas.startsWith(prefix)
            );
            if (!isValid) {
              invalidRows.push({ baris: i + 1 });
            }
          }

          if (invalidRows.length > 0) {
            // --- PERUBAHAN KE PESAN ERROR SEDERHANA ---
            const errorMessage = `Data tidak valid. Anda hanya diperbolehkan mengupload data untuk kelas ${displayTingkat}. Periksa kembali file Excel Anda.`;
            reject(errorMessage);
            return;
          }

          resolve(true);
        } catch (error) {
          reject("Gagal membaca atau memvalidasi file Excel.");
        }
      };
      reader.readAsArrayBuffer(file);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formElement = e.target;
    const fd = new FormData(formElement);
    const excelFile = fd.get("excel");

    if (!excelFile) {
      openFeedbackModal(
        "error",
        "Pilih file Excel terlebih dahulu.",
        "Validasi Gagal"
      );
      return;
    }

    const ext = excelFile.name.split(".").pop().toLowerCase();
    if (!["xlsx", "xls"].includes(ext)) {
      openFeedbackModal(
        "error",
        "Hanya menerima file Excel (.xlsx / .xls).",
        "Format Salah"
      );
      return;
    }

    // Langkah 1: Validasi file di frontend
    try {
      setUploading(true);
      await validateExcelFile(excelFile, tingkat);
    } catch (validationError) {
      setUploading(false);
      openFeedbackModal("error", validationError, "Data Tidak Sesuai");
      return;
    }

    // Langkah 2: Jika validasi berhasil, tampilkan modal loading dan upload
    openFeedbackModal(
      "loading",
      "Mohon tunggu, sedang memproses data...",
      "Uploading"
    );

    if (tingkat) {
      fd.append("tingkat", tingkat);
    }

    try {
      const res = await makeAuthenticatedRequest(
        "/api/berkas_siswa/upload_batch",
        {
          method: "POST",
          body: fd,
          credentials: "include", // Penting untuk mengirim cookie
        }
      );

      setUploading(false);
      closeFeedbackModal(); // Tutup modal loading
      formElement.reset();
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      // Tampilkan modal sukses
      openFeedbackModal(
        "success",
        res?.message || "Data siswa berhasil diunggah.",
        "Upload Berhasil"
      );
    } catch (err) {
      console.error("Upload error:", err);
      setUploading(false);
      closeFeedbackModal();

      let errorMessage = "Upload gagal. Periksa koneksi Anda atau format file.";
      if (err.response) {
        errorMessage = err.response?.message || err.message || errorMessage;
      } else {
        errorMessage = err.message || errorMessage;
      }
      openFeedbackModal("error", errorMessage, "Terjadi Kesalahan");
    }
  };

  return (
    <>
      <div className="modal-overlay active">
        <div className="modal-upload-batch">
          <div className="container">
            <div className="upload-batch">
              <div className="card-header">
                <img
                  src="/icons/upload-batch-black.svg"
                  alt="Upload Batch Icon"
                  className="icons"
                />
                <div className="title">
                  <h1 className="title-berkas-siswa">
                    Upload Data Siswa {tingkat.replace("_", " ")}
                  </h1>
                </div>
              </div>
              <div className="card">
                <div className="form-section">
                  <form
                    id="batchUploadBerkasSiswaForm"
                    className="upload-form"
                    onSubmit={handleSubmit}
                  >
                    <h2 className="input-excel">File Excel Data Siswa</h2>
                    <input
                      type="file"
                      name="excel"
                      accept=".xlsx,.xls"
                      className="input-excel"
                      disabled={uploading}
                      required
                      ref={fileInputRef}
                    />
                    <span style={{ marginLeft: "5px" }}>
                      Kolom wajib di file excel: <b>Induk</b>, <b>NISN</b>,{" "}
                      <b>NamaSiswa</b>, <b>Kelas</b>, <b>TahunAjaran</b>
                    </span>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        marginTop: "20px",
                        gap: "10px",
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={onClose}
                        disabled={uploading}
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={uploading}
                      >
                        {uploading ? "Memvalidasi..." : "Upload"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Modal
        isOpen={modalFeedback.isOpen}
        type={modalFeedback.type}
        title={modalFeedback.title}
        message={modalFeedback.message}
        // --- PERUBAHAN 2: Kembali ke logika onClose yang sederhana ---
        onClose={
          modalFeedback.type === "success" ? handleSuccess : closeFeedbackModal
        }
        onConfirm={modalFeedback.onConfirm}
      />
    </>
  );
}

// =================================================================================
// KOMPONEN 2: UPLOAD SATUAN (MODAL UNTUK EDIT DATA & UPLOAD FILE)
// =================================================================================
export function UploadBerkasSiswaForm({
  isOpen,
  onClose,
  item = {},
  onSave,
  onError,
}) {
  const MAX_FILE_SIZE_MB = parseInt(
    process.env.NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB_BERKAS_SISWA || "1",
    10
  );
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

  const [form, setForm] = useState({
    induk: "",
    nisn: "",
    nama_siswa: "",
    kelas: "",
    tahun_ajaran: "",
    keterangan: "LENGKAP",
    file_ijazah: null,
    file_kk: null,
  });
  const [uploading, setUploading] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [pollError, setPollError] = useState("");

  const [modalFeedback, setModalFeedback] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });
  const fileIjazahRef = useRef(null);
  const fileKkRef = useRef(null);
  const pollingIntervalRef = useRef(null);

  const openFeedbackModal = (
    type,
    message,
    title = "Pemberitahuan",
    onConfirm = null
  ) => {
    setModalFeedback({ isOpen: true, type, title, message, onConfirm });
  };
  const closeFeedbackModal = () =>
    setModalFeedback((prev) => ({ ...prev, isOpen: false }));

  const startPolling = (id) => {
    setIsPolling(true);
    setPollError("");
    setJobId(id);
    openFeedbackModal(
      "loading",
      "Mohon tunggu, sedang memproses data...",
      "Uploading"
    );
    pollingIntervalRef.current = setInterval(async () => {
      try {
        const response = await makeAuthenticatedRequest(
          `/api/berkas_siswa/status/${id}`,
          {
            method: "GET",
            credentials: "include",
          }
        );
        if (response.status === "completed") {
          clearInterval(pollingIntervalRef.current);
          setIsPolling(false);
          closeFeedbackModal();
          closeUploadModal();
          onSave();
          openFeedbackModal(
            "info",
            response.message || "Berkas berhasil diunggah dan diproses!",
            "Berhasil"
          );
        } else if (response.status === "failed") {
          clearInterval(pollingIntervalRef.current);
          setIsPolling(false);
          closeFeedbackModal();
          setPollError(
            response.error || "Terjadi kesalahan yang tidak diketahui."
          );
        }
      } catch (err) {
        console.error("Error polling status:", err);
        clearInterval(pollingIntervalRef.current);
        setIsPolling(false);
        closeFeedbackModal();
        setPollError("Gagal mengecek status. Silakan coba lagi.");
      }
    }, 3000);
  };

  useEffect(() => {
    if (item && Object.keys(item).length > 0) {
      setForm({
        induk: item.induk || item.Induk || "",
        nisn: item.nisn || item.NISN || "",
        nama_siswa: item.nama_siswa || item.NamaSiswa || "",
        kelas: item.kelas || item.Kelas || "VII A",
        tahun_ajaran: item.tahun_ajaran || item.TahunAjaran || "2024/2025",
        keterangan: (item.keterangan || "LENGKAP")
          .toUpperCase()
          .replace(/\s+/g, " ")
          .trim(),
        file_ijazah: null,
        file_kk: null,
      });
    }
  }, [item]);

  useEffect(() => {
    if (!isOpen) {
      setModalFeedback({
        isOpen: false,
        type: "info",
        title: "",
        message: "",
        onConfirm: null,
      });
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
      setIsPolling(false);
      setJobId(null);
      setPollError("");
      setUploading(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const handleFileChange = (field, file) => {
    if (!file) {
      setForm((prev) => ({ ...prev, [field]: null }));
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const fileName = field === "file_ijazah" ? "Ijazah" : "KK";
      openFeedbackModal(
        "error",
        `Ukuran file ${fileName} terlalu besar. Maksimal ukuran adalah ${MAX_FILE_SIZE_MB}MB.`,
        "Validasi Gagal"
      );
      if (field === "file_ijazah" && fileIjazahRef.current)
        fileIjazahRef.current.value = "";
      else if (field === "file_kk" && fileKkRef.current)
        fileKkRef.current.value = "";
      return;
    }
    setForm((prev) => ({ ...prev, [field]: file }));
  };

  const handleChange = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const hasDataChanges =
      form.induk !== (item.induk || item.Induk || "") ||
      form.nisn !== (item.nisn || item.NISN || "") ||
      form.nama_siswa !== (item.nama_siswa || item.NamaSiswa || "") ||
      form.kelas !== (item.kelas || item.Kelas || "VII A") ||
      form.tahun_ajaran !==
        (item.tahun_ajaran || item.TahunAjaran || "2024/2025") ||
      form.keterangan !== (item.keterangan || "LENGKAP");
    const hasFiles = form.file_ijazah || form.file_kk;
    if (!hasDataChanges && !hasFiles) {
      openFeedbackModal(
        "info",
        "Tidak ada perubahan data atau file yang diunggah.",
        "Informasi"
      );
      return;
    }
    if (hasDataChanges && !hasFiles) {
      await handleEditData();
      return;
    }
    await handleUploadFiles();
  };

  const handleEditData = async () => {
    openFeedbackModal("loading", "Mohon tunggu, sedang memproses data...");
    setUploading(true);
    setPollError("");
    try {
      const res = await makeAuthenticatedRequest(
        `/api/berkas_siswa/update/${item.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            induk: form.induk,
            nisn: form.nisn,
            nama_siswa: form.nama_siswa,
            kelas: form.kelas,
            tahun_ajaran: form.tahun_ajaran,
            keterangan: form.keterangan,
          }),
          credentials: "include",
        }
      );
      closeFeedbackModal();
      closeUploadModal();
      onSave();
      openFeedbackModal("info", "Data berhasil diperbarui.", "Berhasil");
    } catch (err) {
      let errorMessage =
        "Terjadi kesalahan yang tidak terduga saat memperbarui data.";
      if (err.response) {
        try {
          const errorResponse = err.response;
          errorMessage = errorResponse.message || errorMessage;
        } catch {
          errorMessage = err.message || errorMessage;
        }
      } else {
        errorMessage = err.message || errorMessage;
      }
      closeFeedbackModal();
      setPollError(errorMessage);
      onError?.(errorMessage);
      setUploading(false);
    }
  };

  const handleUploadFiles = async (isConfirmed = false) => {
    if (!form.file_ijazah && !form.file_kk) {
      openFeedbackModal(
        "error",
        "Minimal unggah salah satu berkas (Ijazah atau KK).",
        "Validasi Gagal"
      );
      onError?.("Minimal unggah salah satu berkas (Ijazah atau KK).");
      return;
    }
    if (!isConfirmed) {
      openFeedbackModal("loading", "Mohon tunggu, sedang memproses data...");
    }
    setUploading(true);
    setPollError("");
    const formData = new FormData();
    formData.append("induk", form.induk);
    formData.append("nisn", form.nisn);
    formData.append("nama_siswa", form.nama_siswa);
    formData.append("kelas", form.kelas);
    formData.append("tahun_ajaran", form.tahun_ajaran);
    formData.append("keterangan", form.keterangan);
    if (isConfirmed) formData.append("confirm_overwrite", "true");
    if (form.file_ijazah) formData.append("file_ijazah", form.file_ijazah);
    if (form.file_kk) formData.append("file_kk", form.file_kk);
    try {
      const res = await makeAuthenticatedRequest(
        `/api/berkas_siswa/upload_satuan/${item.id}`,
        {
          method: "POST",
          body: formData,
          credentials: "include",
        }
      );
      closeFeedbackModal();
      if (res.job_id) {
        startPolling(res.job_id);
      } else {
        throw new Error("Respon dari server tidak valid.");
      }
    } catch (err) {
      let errorResponse = {};
      let errorMessage =
        "Terjadi kesalahan yang tidak terduga saat mengunggah berkas.";
      if (err.response) {
        try {
          errorResponse = err.response;
          errorMessage = errorResponse.message || errorMessage;
        } catch {
          errorMessage = err.message || errorMessage;
        }
      } else {
        errorMessage = err.message || errorMessage;
      }
      setUploading(false);
      const errorMsgText = (errorMessage || "").toLowerCase();
      const isOverwrite =
        (errorResponse?.error_code || "").includes("OVERWRITE") ||
        errorMsgText.includes("sudah ada") ||
        errorMsgText.includes("data sudah ada");
      if (isOverwrite) {
        closeFeedbackModal();
        openFeedbackModal(
          "confirm",
          errorMsgText || "File sudah ada. Yakin ingin menimpa?",
          "Konfirmasi Timpa Berkas",
          async () => {
            closeFeedbackModal();
            await handleUploadFiles(true);
          }
        );
        return;
      }
      closeFeedbackModal();
      setPollError(errorMessage);
      onError?.(errorMessage);
    }
  };

  const closeUploadModal = () => {
    if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    setIsPolling(false);
    setJobId(null);
    setPollError("");
    setUploading(false);
    onClose();
  };

  return (
    <>
      <div className="modal-overlay">
        <div className="custom-modal-content">
          <div className="modal-header">
            <h2>Edit Data & Upload Berkas Siswa</h2>
            <button onClick={closeUploadModal} className="modal-close-btn">
              &times;
            </button>
          </div>
          <div className="modal-body">
            <div className="modal-body-inner">
              <form className="edit-form" onSubmit={handleSubmit}>
                <label>Nomor Induk</label>
                <input
                  type="text"
                  value={form.induk}
                  onChange={(e) => handleChange("induk", e.target.value)}
                  disabled={uploading}
                />
                <label>NISN</label>
                <input
                  type="text"
                  value={form.nisn}
                  onChange={(e) => handleChange("nisn", e.target.value)}
                  disabled={uploading}
                />
                <label>Nama Siswa</label>
                <input
                  type="text"
                  value={form.nama_siswa}
                  onChange={(e) => handleChange("nama_siswa", e.target.value)}
                  disabled={uploading}
                />
                <label>Kelas</label>
                <input
                  type="text"
                  value={form.kelas}
                  onChange={(e) => handleChange("kelas", e.target.value)}
                  disabled={uploading}
                />
                <label>Tahun Ajaran</label>
                <input
                  type="text"
                  value={form.tahun_ajaran}
                  onChange={(e) => handleChange("tahun_ajaran", e.target.value)}
                  disabled={uploading}
                />
                <label>Keterangan</label>
                <select
                  value={form.keterangan}
                  onChange={(e) => handleChange("keterangan", e.target.value)}
                  disabled={uploading}
                >
                  <option value="LENGKAP">Lengkap</option>
                  <option value="KURANG IJAZAH">Kurang IJAZAH</option>
                  <option value="KURANG KK">Kurang KK</option>
                  <option value="KURANG IJAZAH & KK">Kurang IJAZAH & KK</option>
                  <option value="IJAZAH BLUR">IJAZAH BLUR</option>
                  <option value="KK BLUR">KK BLUR</option>
                </select>
                <label>
                  File Ijazah (PDF/JPG/PNG - Maks {MAX_FILE_SIZE_MB}MB)
                </label>
                <div className="file-exists-tooltip">
                  {item.berkas_ijazah && item.berkas_ijazah !== "" && (
                    <small className="file-exists-indicator">
                      {" "}
                      📌 File Ijazah sudah ada, upload untuk mereplace
                    </small>
                  )}
                </div>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  ref={fileIjazahRef}
                  onChange={(e) =>
                    handleFileChange("file_ijazah", e.target.files[0])
                  }
                  disabled={uploading}
                />
                <label>
                  File Kartu Keluarga (PDF/JPG/PNG - Maks {MAX_FILE_SIZE_MB} MB)
                </label>
                <div className="file-exists-tooltip">
                  {item.berkas_kk && item.berkas_kk !== "" && (
                    <small className="file-exists-indicator">
                      {" "}
                      📌 File KK sudah ada, upload untuk mereplace
                    </small>
                  )}
                </div>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  ref={fileKkRef}
                  onChange={(e) =>
                    handleFileChange("file_kk", e.target.files[0])
                  }
                  disabled={uploading}
                />
              </form>
            </div>
          </div>
          <div className="modal-footer">
            {pollError && (
              <div
                className="alert alert-danger"
                style={{ marginBottom: "10px", width: "100%" }}
              >
                {pollError}
              </div>
            )}
            {!isPolling && (
              <>
                <button
                  className="btn-cancel"
                  onClick={closeUploadModal}
                  disabled={uploading}
                >
                  Batal
                </button>
                <button
                  className="btn-save"
                  onClick={handleSubmit}
                  disabled={uploading}
                >
                  {uploading ? "Memproses..." : "Simpan"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      <Modal
        isOpen={modalFeedback.isOpen}
        type={modalFeedback.type}
        title={modalFeedback.title}
        message={modalFeedback.message}
        onClose={closeFeedbackModal}
        onConfirm={modalFeedback.onConfirm}
      />
    </>
  );
}
