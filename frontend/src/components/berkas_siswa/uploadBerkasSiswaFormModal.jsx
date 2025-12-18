// src/components/berkas_siswa/uploadBerkasSiswaFormModal.jsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import "@/styles/components/modal-edit-berkas-siswa.css";
import "@/styles/components/modal-edit-ijazah.css";
import Modal from "@/components/Modal";
import TutorialModal from "@/components/TutorialModal";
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
// KOMPONEN 2: UPLOAD SATUAN (MODIFIKASI: DENGAN MODAL TUTORIAL & LINK)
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

  // --- KONFIGURASI LINK TUTORIAL ---
  // Silakan ganti link ini dengan gambar/GIF tutorial Anda sendiri
  const TUTORIAL_IMAGE_URL =
    "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjEx.../giphy.gif";
  const COMPRESS_WEBSITE_URL = "https://www.ilovepdf.com/compress_pdf";

  // --- STATE FORM ---
  const [form, setForm] = useState({
    induk: "",
    nisn: "",
    nama_siswa: "",
    kelas: "",
    tahun_ajaran: "",
    keterangan: "LENGKAP",
  });

  // State File
  const [scopeIjazah, setScopeIjazah] = useState("lengkap");
  const [fileIjazahDepan, setFileIjazahDepan] = useState(null);
  const [fileIjazahBelakang, setFileIjazahBelakang] = useState(null);
  const [fileIjazahGabung, setFileIjazahGabung] = useState(null);
  const [fileKK, setFileKK] = useState(null);

  const [uploading, setUploading] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [pollError, setPollError] = useState("");
  const [jobId, setJobId] = useState(null);

  // State Modal Feedback
  const [modalFeedback, setModalFeedback] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // State Tutorial Modal
  const [tutorialConfig, setTutorialConfig] = useState({
    isOpen: false,
  });

  const fileDepanRef = useRef(null);
  const fileBelakangRef = useRef(null);
  const fileGabungRef = useRef(null);
  const fileKkRef = useRef(null);
  const pollingIntervalRef = useRef(null);

  // --- HELPERS ---
  const openTutorial = () => {
    setTutorialConfig({ isOpen: true });
  };

  const closeTutorial = () => {
    setTutorialConfig({ isOpen: false });
  };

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

  // --- POLLING LOGIC ---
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
            "success",
            response.message || "Berkas berhasil diunggah!",
            "Berhasil"
          );
        } else if (response.status === "failed") {
          clearInterval(pollingIntervalRef.current);
          setIsPolling(false);
          closeFeedbackModal();
          setPollError(response.error || "Gagal memproses file.");
        }
      } catch (err) {
        clearInterval(pollingIntervalRef.current);
        setIsPolling(false);
        closeFeedbackModal();
        setPollError("Gagal koneksi status.");
      }
    }, 3000);
  };

  // --- USE EFFECT ---
  useEffect(() => {
    if (item && Object.keys(item).length > 0) {
      setForm({
        induk: item.induk || item.Induk || "",
        nisn: item.nisn || item.NISN || "",
        nama_siswa: item.nama_siswa || item.NamaSiswa || "",
        kelas: item.kelas || item.Kelas || "VII A",
        tahun_ajaran: item.tahun_ajaran || item.TahunAjaran || "2024/2025",
        keterangan: (item.keterangan || "LENGKAP").toUpperCase().trim(),
      });
      // Reset File Inputs
      setFileIjazahDepan(null);
      setFileIjazahBelakang(null);
      setFileIjazahGabung(null);
      setFileKK(null);
      setScopeIjazah("lengkap");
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
      setUploading(false);
      setTutorialConfig({ isOpen: false }); // Reset tutorial state
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // --- HANDLERS ---
  const handleFileChange = (type, file) => {
    if (!file) {
      if (type === "depan") setFileIjazahDepan(null);
      if (type === "belakang") setFileIjazahBelakang(null);
      if (type === "gabung") setFileIjazahGabung(null);
      if (type === "kk") setFileKK(null);
      return;
    }

    // VALIDASI UKURAN FILE & TRIGGER LINK TUTORIAL
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeInMB = (file.size / (1024 * 1024)).toFixed(2);

      // Node JSX untuk pesan error
      const errorMessageContent = (
        <span
          style={{ display: "block", lineHeight: "1.5", textAlign: "center" }}
        >
          Ukuran file <b>{sizeInMB} MB</b> terlalu besar.
          <br />
          Maksimal file yang diizinkan adalah <b>{MAX_FILE_SIZE_MB} MB</b>.
          <br />
          <span
            onClick={openTutorial}
            style={{
              color: "#007bff",
              textDecoration: "underline",
              fontWeight: "bold",
              cursor: "pointer",
              marginTop: "8px",
              display: "inline-block",
            }}
          >
            Lihat cara kompres disini
          </span>
        </span>
      );

      openFeedbackModal(
        "error",
        errorMessageContent, // Mengirim JSX, pastikan komponen Modal mendukung ini
        "Ukuran File Terlalu Besar"
      );

      // Reset Input Value
      if (type === "depan" && fileDepanRef.current)
        fileDepanRef.current.value = "";
      if (type === "belakang" && fileBelakangRef.current)
        fileBelakangRef.current.value = "";
      if (type === "gabung" && fileGabungRef.current)
        fileGabungRef.current.value = "";
      if (type === "kk" && fileKkRef.current) fileKkRef.current.value = "";
      return;
    }

    if (type === "depan") setFileIjazahDepan(file);
    if (type === "belakang") setFileIjazahBelakang(file);
    if (type === "gabung") setFileIjazahGabung(file);
    if (type === "kk") setFileKK(file);
  };

  const handleChange = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    await handleUploadFiles();
  };

  const handleUploadFiles = async (isConfirmed = false) => {
    if (!isConfirmed) openFeedbackModal("loading", "Mengirim data...");

    setUploading(true);
    setPollError("");

    const formData = new FormData();
    // Metadata
    formData.append("induk", form.induk);
    formData.append("nisn", form.nisn);
    formData.append("nama_siswa", form.nama_siswa);
    formData.append("kelas", form.kelas);
    formData.append("tahun_ajaran", form.tahun_ajaran);
    formData.append("keterangan", form.keterangan);
    if (isConfirmed) formData.append("confirm_overwrite", "true");

    // File Append Logic
    if (scopeIjazah === "lengkap") {
      if (fileIjazahDepan)
        formData.append("file_ijazah_depan", fileIjazahDepan);
      if (fileIjazahBelakang)
        formData.append("file_ijazah_belakang", fileIjazahBelakang);
    } else if (scopeIjazah === "lengkap_gabung") {
      if (fileIjazahGabung) {
        formData.append("file_ijazah_depan", fileIjazahGabung);
        formData.append("file_ijazah_belakang", fileIjazahGabung);
      }
    } else if (scopeIjazah === "depan") {
      if (fileIjazahDepan)
        formData.append("file_ijazah_depan", fileIjazahDepan);
    } else if (scopeIjazah === "belakang") {
      if (fileIjazahBelakang)
        formData.append("file_ijazah_belakang", fileIjazahBelakang);
    }

    if (fileKK) formData.append("file_kk", fileKK);

    try {
      const res = await makeAuthenticatedRequest(
        `/api/berkas_siswa/upload_satuan/${item.id || ""}`,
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
        throw new Error("Respon server tidak valid.");
      }
    } catch (err) {
      setUploading(false);
      let errorResponse = err.response || {};
      let errorMessage =
        errorResponse.message || err.message || "Terjadi kesalahan.";

      if (
        err.status === 409 ||
        errorMessage.toLowerCase().includes("sudah ada")
      ) {
        closeFeedbackModal();
        openFeedbackModal(
          "confirm",
          errorMessage + " Timpa file?",
          "Konfirmasi Overwrite",
          () => {
            closeFeedbackModal();
            handleUploadFiles(true);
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
    setUploading(false);
    onClose();
  };

  // --- LOGIKA VALIDASI TOMBOL SIMPAN ---
  const isSaveDisabled = (() => {
    // 1. Jika sedang proses upload, pasti disabled
    if (uploading) return true;

    // 2. Validasi Khusus Mode "Lengkap (Terpisah)"
    if (scopeIjazah === "lengkap") {
      // Cek apakah pengisian file parsial (Salah satu ada, satu kosong)
      const hasDepan = !!fileIjazahDepan;
      const hasBelakang = !!fileIjazahBelakang;

      // Jika input file "Jomplang" (Satu isi, satu kosong), matikan tombol.
      // Kita gunakan XOR logic: (Ada A && Tidak B) || (Tidak A && Ada B)
      if ((hasDepan && !hasBelakang) || (!hasDepan && hasBelakang)) {
        return true;
      }

      // Catatan: Jika keduanya kosong (0 file), tombol tetap nyala.
      // Ini PENTING agar admin tetap bisa Edit Metadata (Nama/NISN) tanpa wajib upload file.
    }

    // 3. Validasi Mode Lain (Opsional, tapi praktik bagus)
    if (scopeIjazah === "lengkap_gabung") {
      // Jika sudah pilih file gabungan tapi di-cancel (kosong) -> boleh save (metadata only)
      // Jadi tidak perlu validasi strict di sini kecuali Anda ingin Wajib Upload.
    }

    return false;
  })();

  return (
    <>
      <div className="modal-overlay">
        <div className="custom-modal-content">
          <div className="modal-header">
            <h2>Edit & Upload Berkas</h2>
            <button onClick={closeUploadModal} className="modal-close-btn">
              &times;
            </button>
          </div>
          <div className="modal-body">
            <div className="modal-body-inner">
              <form className="edit-form" onSubmit={handleSubmit}>
                {/* Metadata Fields */}
                <div
                  className="form-row"
                  style={{ display: "flex", gap: "10px" }}
                >
                  <div style={{ flex: 1 }}>
                    <label>NISN</label>
                    <input
                      type="text"
                      value={form.nisn}
                      onChange={(e) => handleChange("nisn", e.target.value)}
                      disabled={uploading}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label>Induk</label>
                    <input
                      type="text"
                      value={form.induk}
                      onChange={(e) => handleChange("induk", e.target.value)}
                      disabled={uploading}
                    />
                  </div>
                </div>

                <label>Nama Siswa</label>
                <input
                  type="text"
                  value={form.nama_siswa}
                  onChange={(e) => handleChange("nama_siswa", e.target.value)}
                  disabled={uploading}
                />

                <div
                  className="form-row"
                  style={{ display: "flex", gap: "10px" }}
                >
                  <div style={{ flex: 1 }}>
                    <label>Kelas</label>
                    <input
                      type="text"
                      value={form.kelas}
                      onChange={(e) => handleChange("kelas", e.target.value)}
                      disabled={uploading}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label>Tahun Ajaran</label>
                    <input
                      type="text"
                      value={form.tahun_ajaran}
                      onChange={(e) =>
                        handleChange("tahun_ajaran", e.target.value)
                      }
                      disabled={uploading}
                    />
                  </div>
                </div>

                <label>Keterangan</label>
                <select
                  style={{ height: "33px" }}
                  value={form.keterangan}
                  onChange={(e) => handleChange("keterangan", e.target.value)}
                  disabled={uploading}
                >
                  <option value="LENGKAP">Lengkap</option>
                  <option value="KURANG IJAZAH">Kurang Ijazah</option>
                  <option value="KURANG KK">Kurang KK</option>
                  <option value="KURANG IJAZAH DEPAN">
                    Kurang Ijazah Depan
                  </option>
                  <option value="KURANG IJAZAH BELAKANG">
                    Kurang Ijazah Belakang
                  </option>
                  <option value="IJAZAH BLUR">Ijazah BLUR</option>
                  <option value="IJAZAH DEPAN BLUR">Ijazah Depan BLUR</option>
                  <option value="IJAZAH BELAKANG BLUR">
                    Ijazah Belakang BLUR
                  </option>
                  <option value="KK BLUR">KK BLUR</option>
                </select>

                {/* === RADIO BUTTON PILIHAN UPLOAD IJAZAH === */}
                <label>Upload Ijazah</label>
                <div className="radio-group">
                  <div className="container-radio">
                    <label className="radio-label">
                      <input
                        className="radio"
                        type="radio"
                        checked={scopeIjazah === "lengkap_gabung"}
                        onChange={() => setScopeIjazah("lengkap_gabung")}
                        disabled={uploading}
                      />
                      <div className="radio">Lengkap (Satu file)</div>
                    </label>

                    <label className="radio-label">
                      <input
                        className="radio"
                        type="radio"
                        checked={scopeIjazah === "depan"}
                        onChange={() => setScopeIjazah("depan")}
                        disabled={uploading}
                      />
                      <div className="radio">Hanya Depan</div>
                    </label>
                  </div>

                  <div className="container-radio">
                    <label className="radio-label">
                      <input
                        className="radio"
                        type="radio"
                        checked={scopeIjazah === "lengkap"}
                        onChange={() => setScopeIjazah("lengkap")}
                        disabled={uploading}
                      />
                      <div className="radio">Depan + Belakang</div>
                    </label>

                    <label className="radio-label">
                      <input
                        className="radio"
                        type="radio"
                        checked={scopeIjazah === "belakang"}
                        onChange={() => setScopeIjazah("belakang")}
                        disabled={uploading}
                      />
                      <div className="radio">Hanya Transkrip</div>
                    </label>
                  </div>

                  {/* --- FILE INPUTS --- */}
                  {/* 1. LENGKAP GABUNG */}
                  {scopeIjazah === "lengkap_gabung" && (
                    <div className="file-input-group">
                      <label className="label-input">File Ijazah Utuh</label>
                      {item.has_ijazah_depan && (
                        <small style={{ color: "green" }}>
                          ✔ File Ijazah sudah ada sebelumnya
                        </small>
                      )}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        ref={fileGabungRef}
                        onChange={(e) =>
                          handleFileChange("gabung", e.target.files[0])
                        }
                        disabled={uploading}
                      />
                    </div>
                  )}

                  {/* 2. DEPAN */}
                  {(scopeIjazah === "lengkap" || scopeIjazah === "depan") && (
                    <div className="file-input-group">
                      <label className="label-input">
                        File Ijazah Bagian Depan
                      </label>
                      {item.has_ijazah_depan && (
                        <small style={{ color: "green" }}>✔ Sudah ada</small>
                      )}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        ref={fileDepanRef}
                        onChange={(e) =>
                          handleFileChange("depan", e.target.files[0])
                        }
                        disabled={uploading}
                      />
                    </div>
                  )}

                  {/* 3. BELAKANG */}
                  {(scopeIjazah === "lengkap" ||
                    scopeIjazah === "belakang") && (
                    <div className="file-input-group">
                      <label className="label-input">
                        File Ijazah Bagian Belakang
                      </label>
                      {item.has_ijazah_belakang && (
                        <small style={{ color: "green" }}>✔ Sudah ada</small>
                      )}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        ref={fileBelakangRef}
                        onChange={(e) =>
                          handleFileChange("belakang", e.target.files[0])
                        }
                        disabled={uploading}
                      />
                    </div>
                  )}
                </div>

                {/* FILE KK */}
                <label>Upload Kartu Keluarga</label>
                <div className="file-input-group">
                  <label className="label-input">
                    File Kartu Keluarga (KK)
                  </label>
                  {item.has_kk && (
                    <small style={{ color: "green" }}>✔ Sudah ada</small>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    ref={fileKkRef}
                    onChange={(e) => handleFileChange("kk", e.target.files[0])}
                    disabled={uploading}
                  />
                </div>
              </form>
            </div>
          </div>
          <div className="modal-footer">
            {pollError && (
              <div
                className="alert alert-danger"
                style={{ width: "100%", marginBottom: "10px" }}
              >
                {pollError}
              </div>
            )}

            {/* Pesan Peringatan Kecil (Opsional: Agar user paham kenapa tombol mati) */}
            {isSaveDisabled && !uploading && scopeIjazah === "lengkap" && (
              <div
                style={{
                  fontSize: "12px",
                  color: "#dc3545",
                  margin: "auto",
                  width: "100%",
                }}
              >
                Mode Lengkap: Harap isi <b>kedua file</b> (Depan & Belakang).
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
                  disabled={isSaveDisabled}
                  style={
                    isSaveDisabled
                      ? { opacity: 0.6, cursor: "not-allowed" }
                      : {}
                  }
                >
                  {uploading ? "Memproses..." : "Simpan"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* MODAL FEEDBACK BAWAAN */}
      <Modal
        isOpen={modalFeedback.isOpen}
        type={modalFeedback.type}
        title={modalFeedback.title}
        message={modalFeedback.message}
        onClose={closeFeedbackModal}
        onConfirm={modalFeedback.onConfirm}
      />

      {/* --- RENDER MODAL TUTORIAL --- */}
      <TutorialModal
        isOpen={tutorialConfig.isOpen}
        onClose={closeTutorial}
        title="Cara Kompres File PDF/Gambar"
        mediaSrc={TUTORIAL_IMAGE_URL}
        targetUrl={COMPRESS_WEBSITE_URL}
      />
    </>
  );
}
