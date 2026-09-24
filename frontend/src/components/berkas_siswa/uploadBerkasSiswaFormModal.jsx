// src/components/berkas_siswa/uploadBerkasSiswaFormModal.jsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import "@/styles/components/modal-edit-berkas-siswa.css";
import "@/styles/components/modal-edit-ijazah.css";
import Modal from "@/components/Modal";
import TutorialModal from "@/components/TutorialModal";
import MasterKelasDropdown from "@/components/MasterKelasDropdown";
import MasterTahunDropdown from "@/components/MasterTahunDropdown";
import { validateMetadata } from "@/utils/validation";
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

  const handleSuccess = async () => {
    closeFeedbackModal();
    try {
      await onSuccess();
      onClose();
    } catch (error) {
      console.error("Refresh data failed after upload:", error);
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
          let displayTingkat = "";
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
            if (!isValid) invalidRows.push({ baris: i + 1 });
          }

          if (invalidRows.length > 0) {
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

    try {
      setUploading(true);
      await validateExcelFile(excelFile, tingkat);
    } catch (validationError) {
      setUploading(false);
      openFeedbackModal("error", validationError, "Data Tidak Sesuai");
      return;
    }

    openFeedbackModal(
      "loading",
      "Mohon tunggu, sedang memproses data...",
      "Uploading"
    );

    if (tingkat) fd.append("tingkat", tingkat);

    try {
      const res = await makeAuthenticatedRequest(
        "/api/berkas_siswa/upload_batch",
        {
          method: "POST",
          body: fd,
          credentials: "include",
        }
      );

      setUploading(false);
      closeFeedbackModal();
      formElement.reset();
      if (fileInputRef.current) fileInputRef.current.value = "";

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

  const FORM_ID = "batchUploadBerkasSiswaForm";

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
                    id={FORM_ID}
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
                  </form>
                </div>
              </div>

              {/* ✅ Tombol dipindah ke modal-footer (di luar form) */}
              <div
                className="modal-footer"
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

                {/* ✅ Submit dari luar form: tetap trigger handleSubmit */}
                <button
                  type="submit"
                  form={FORM_ID}
                  className="btn btn-primary"
                  disabled={uploading}
                >
                  {uploading ? "Memvalidasi..." : "Upload"}
                </button>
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
        onClose={
          modalFeedback.type === "success" ? handleSuccess : closeFeedbackModal
        }
        onConfirm={modalFeedback.onConfirm}
      />
    </>
  );
}

// =================================================================================
// KOMPONEN 2: UPLOAD SATUAN (STYLE ASLI + LOGIC FIX)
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
  const COMPRESS_IMAGE_URL =
    "https://imagecompressor.11zon.com/en/image-compressor/";
  const COMPRESS_PDF_URL = "https://bigpdf.11zon.com/en/compress-pdf/";

  // Screenshot tutorial (taruh file di: frontend/public/tutorial/...)
  // Kamu boleh tambah/kurangi langkahnya sesuai kebutuhan
  const PDF_TUTORIAL_SLIDES = [
    { src: "/tutorial/compress-pdf/step_1_pdf.png", alt: "Langkah 1" },
    { src: "/tutorial/compress-pdf/step_2_pdf.png", alt: "Langkah 2" },
  ];

  const IMAGE_TUTORIAL_SLIDES = [
    { src: "/tutorial/compress-image/step_1_image.png", alt: "Langkah 1" },
    { src: "/tutorial/compress-image/step_2_image.png", alt: "Langkah 2" },
  ];

  const isEditMode = !!(item && (item.id || item.ID));

  // --- STATE FORM ---
  const [form, setForm] = useState({
    induk: "",
    nisn: "",
    nama_siswa: "",
    kelas: "",
    tahun_ajaran: "",
    keterangan: "BELUM LENGKAP",
  });

  const [scopeIjazah, setScopeIjazah] = useState("lengkap");
  const [fileIjazahDepan, setFileIjazahDepan] = useState(null);
  const [fileIjazahBelakang, setFileIjazahBelakang] = useState(null);
  const [fileIjazahGabung, setFileIjazahGabung] = useState(null);
  const [fileKK, setFileKK] = useState(null);

  const [uploading, setUploading] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [pollError, setPollError] = useState("");
  const [jobId, setJobId] = useState(null);

  const [modalFeedback, setModalFeedback] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });
  const [tutorialConfig, setTutorialConfig] = useState({
    isOpen: false,
    title: "",
    targetUrl: "",
    mediaItems: null,
  });
  const fileDepanRef = useRef(null);
  const fileBelakangRef = useRef(null);
  const fileGabungRef = useRef(null);
  const fileKkRef = useRef(null);
  const pollingIntervalRef = useRef(null);

  // --- BADGE FILE EXISTING (STYLE SIMPLE) ---
  const ExistingBadge = ({ hasFile }) => {
    if (!isEditMode || !hasFile) return null;
    return <small>✔ Sudah Ada</small>;
  };

  const resetFormState = () => {
    setForm({
      induk: "",
      nisn: "",
      nama_siswa: "",
      kelas: "VII A",
      tahun_ajaran: "2024-2025",
      keterangan: "BELUM LENGKAP",
    });
    setFileIjazahDepan(null);
    setFileIjazahBelakang(null);
    setFileIjazahGabung(null);
    setFileKK(null);
    setScopeIjazah("lengkap");
    // RESET MODAL AGAR TIDAK MUNCUL HANTU
    setModalFeedback({
      isOpen: false,
      type: "info",
      title: "",
      message: "",
      onConfirm: null,
    });

    if (fileDepanRef.current) fileDepanRef.current.value = "";
    if (fileBelakangRef.current) fileBelakangRef.current.value = "";
    if (fileGabungRef.current) fileGabungRef.current.value = "";
    if (fileKkRef.current) fileKkRef.current.value = "";
  };

  const detectTutorialKind = (file) => {
    if (!file) return "image";
    const type = String(file.type || "").toLowerCase();
    const name = String(file.name || "").toLowerCase();
    if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
    if (type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(name))
      return "image";
    return "image";
  };

  const openTutorial = (file) => {
    const kind = detectTutorialKind(file);
    const isPdf = kind === "pdf";

    setTutorialConfig({
      isOpen: true,
      title: isPdf ? "Cara Kompres File PDF" : "Cara Kompres Gambar JPG/PNG",
      targetUrl: isPdf ? COMPRESS_PDF_URL : COMPRESS_IMAGE_URL,
      mediaItems: isPdf ? PDF_TUTORIAL_SLIDES : IMAGE_TUTORIAL_SLIDES,
    });
  };
  const closeTutorial = () =>
    setTutorialConfig((prev) => ({ ...prev, isOpen: false }));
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
          { method: "GET", credentials: "include" }
        );
        if (response.status === "completed") {
          clearInterval(pollingIntervalRef.current);
          setIsPolling(false);
          closeFeedbackModal(); // Tutup loading
          closeUploadModal(); // Tutup form
          onSave(); // Refresh Data
          // JANGAN PANGGIL MODAL SUCCESS DISINI AGAR TIDAK TUMPUK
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

  useEffect(() => {
    if (isOpen) {
      if (isEditMode) {
        setForm({
          induk: item.induk || item.Induk || "",
          nisn: item.nisn || item.NISN || "",
          nama_siswa: item.nama_siswa || item.NamaSiswa || "",
          kelas: item.kelas || item.Kelas || "VII A",
          tahun_ajaran: item.tahun_ajaran || item.TahunAjaran || "2024-2025",
          keterangan: (item.keterangan || "LENGKAP").toUpperCase().trim(),
        });
        setFileIjazahDepan(null);
        setFileIjazahBelakang(null);
        setFileIjazahGabung(null);
        setFileKK(null);
        setScopeIjazah("lengkap");
      } else {
        resetFormState();
        setForm((prev) => ({
          ...prev,
          kelas: item?.kelas || "VII A",
          tahun_ajaran: item?.tahun_ajaran || "2024-2025",
        }));
      }
    }
  }, [isOpen, item, isEditMode]);

  const closeUploadModal = () => {
    if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    setIsPolling(false);
    setUploading(false);
    resetFormState();
    onClose();
  };

  const isFileIncomplete = (() => {
    if (scopeIjazah === "lengkap") {
      const hasDepan = !!fileIjazahDepan;
      const hasBelakang = !!fileIjazahBelakang;
      return (hasDepan && !hasBelakang) || (!hasDepan && hasBelakang);
    }
    return false;
  })();

  if (!isOpen) return null;

  const handleFileChange = (type, file) => {
    if (!file) {
      if (type === "depan") setFileIjazahDepan(null);
      if (type === "belakang") setFileIjazahBelakang(null);
      if (type === "gabung") setFileIjazahGabung(null);
      if (type === "kk") setFileKK(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeInMB = (file.size / (1024 * 1024)).toFixed(2);
      const errorMessageContent = (
        <span
          style={{ display: "block", lineHeight: "1.5", textAlign: "center" }}
        >
          Ukuran file <b>{sizeInMB} MB</b> terlalu besar.
          <br />
          Maksimal file yang diizinkan adalah <b>{MAX_FILE_SIZE_MB} MB</b>.
          <br />
          <span
            onClick={() => openTutorial(file)}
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
        errorMessageContent,
        "Ukuran File Terlalu Besar"
      );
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

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateMetadata(form);
    if (Object.keys(errors).length > 0) {
      const firstError = Object.values(errors)[0];
      openFeedbackModal("error", firstError, "Validasi Gagal");
      return;
    }
    if (isFileIncomplete) {
      openFeedbackModal(
        "error",
        "Untuk mode 'Lengkap', Anda harus mengunggah Bagian Depan DAN Belakang.",
        "File Tidak Lengkap"
      );
      return;
    }
    await handleUploadFiles();
  };

  const handleUploadFiles = async (isConfirmed = false) => {
    if (!isConfirmed) openFeedbackModal("loading", "Mengirim data...");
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

    if (scopeIjazah === "lengkap") {
      if (fileIjazahDepan)
        formData.append("file_ijazah_depan", fileIjazahDepan);
      if (fileIjazahBelakang)
        formData.append("file_ijazah_belakang", fileIjazahBelakang);
    } else if (scopeIjazah === "lengkap_gabung" && fileIjazahGabung) {
      formData.append("file_ijazah_depan", fileIjazahGabung);
      formData.append("file_ijazah_belakang", fileIjazahGabung);
    } else if (scopeIjazah === "depan" && fileIjazahDepan) {
      formData.append("file_ijazah_depan", fileIjazahDepan);
    } else if (scopeIjazah === "belakang" && fileIjazahBelakang) {
      formData.append("file_ijazah_belakang", fileIjazahBelakang);
    }
    if (fileKK) formData.append("file_kk", fileKK);

    const targetId = isEditMode ? item.id || item.ID : "";

    try {
      const res = await makeAuthenticatedRequest(
        `/api/berkas_siswa/upload_satuan/${targetId}`,
        { method: "POST", body: formData, credentials: "include" }
      );
      closeFeedbackModal();
      if (res.job_id) startPolling(res.job_id);
      else throw new Error("Respon server tidak valid.");
    } catch (err) {
      setUploading(false);
      let errorMessage =
        err.response?.message || err.message || "Terjadi kesalahan.";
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

  // Logic: Tombol hanya disable jika sedang uploading. Metadata dicek via Modal onClick.
  const isSaveDisabled = uploading;

  return (
    <>
      <div className="modal-overlay">
        <div className="custom-modal-content">
          <div className="modal-header">
            <h2>{isEditMode ? "Edit & Upload Berkas" : "Tambah Siswa Baru"}</h2>
            <button onClick={closeUploadModal} className="modal-close-btn">
              &times;
            </button>
          </div>
          <div className="modal-body">
            <div className="modal-body-inner">
              <form className="edit-form" onSubmit={handleSubmit}>
                {/* BARIS 1: NISN & INDUK */}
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

                {/* BARIS 2: NAMA SISWA */}
                <label>Nama Siswa</label>
                <input
                  type="text"
                  value={form.nama_siswa}
                  onChange={(e) => handleChange("nama_siswa", e.target.value)}
                  disabled={uploading}
                />

                {/* BARIS 3: KELAS & TAHUN */}
                <div
                  className="form-row"
                  style={{ display: "flex", gap: "10px" }}
                >
                  <div style={{ flex: 1 }}>
                    <label>Kelas</label>
                    <MasterKelasDropdown
                      value={form.kelas}
                      onChange={(val) => handleChange("kelas", val)}
                      disabled={uploading}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label>Tahun Ajaran</label>
                    <MasterTahunDropdown
                      value={form.tahun_ajaran}
                      onChange={(val) => handleChange("tahun_ajaran", val)}
                      disabled={uploading}
                    />
                  </div>
                </div>

                {/* BARIS 4: KETERANGAN */}
                <label>Keterangan</label>
                <select
                  style={{ height: "33px" }}
                  value={form.keterangan}
                  onChange={(e) => handleChange("keterangan", e.target.value)}
                  disabled={uploading}
                >
                  <option value="LENGKAP">Lengkap</option>
                  <option value="BELUM LENGKAP">Belum Lengkap</option>

                  {/* Opsi Kurang Spesifik */}
                  <option value="KURANG IJAZAH">Kurang Ijazah (Semua)</option>
                  <option value="KURANG IJAZAH (DEPAN)">
                    Kurang Ijazah (Depan)
                  </option>
                  <option value="KURANG IJAZAH (BELAKANG)">
                    Kurang Ijazah (Belakang)
                  </option>
                  <option value="KURANG KK">Kurang KK</option>

                  {/* Opsi Blur/Masalah Kualitas */}
                  <option value="IJAZAH BLUR">Ijazah Blur (Semua)</option>
                  <option value="IJAZAH DEPAN BLUR">Ijazah Depan Blur</option>
                  <option value="IJAZAH BELAKANG BLUR">
                    Ijazah Belakang Blur
                  </option>
                  <option value="KK BLUR">KK Blur</option>

                  {/* Opsi Kombinasi (Opsional, jika sering terjadi) */}
                  <option value="KURANG KK & IJAZAH BLUR">
                    Kurang KK & Ijazah Blur
                  </option>
                </select>

                {/* BAGIAN UPLOAD IJAZAH */}
                <label
                  style={{
                    marginTop: "15px",
                    display: "block",
                    fontWeight: "bold",
                  }}
                >
                  Upload Ijazah
                </label>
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

                  {scopeIjazah === "lengkap_gabung" && (
                    <div className="file-input-group">
                      <label className="label-input">
                        File Ijazah Utuh{" "}
                        <ExistingBadge
                          hasFile={
                            item.has_ijazah_depan && item.has_ijazah_belakang
                          }
                        />
                      </label>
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

                  {(scopeIjazah === "lengkap" || scopeIjazah === "depan") && (
                    <div className="file-input-group">
                      <label className="label-input">
                        File Ijazah Depan{" "}
                        <ExistingBadge hasFile={item.has_ijazah_depan} />
                      </label>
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

                  {(scopeIjazah === "lengkap" ||
                    scopeIjazah === "belakang") && (
                    <div className="file-input-group">
                      <label className="label-input">
                        File Ijazah Belakang{" "}
                        <ExistingBadge hasFile={item.has_ijazah_belakang} />
                      </label>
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

                {/* BAGIAN UPLOAD KK */}
                <label
                  style={{
                    marginTop: "10px",
                    display: "block",
                    fontWeight: "bold",
                  }}
                >
                  Upload KK
                </label>
                <div className="file-input-group">
                  <label className="label-input">
                    File KK <ExistingBadge hasFile={item.has_kk} />
                  </label>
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

            {isFileIncomplete && !uploading && (
              <div
                className="alert alert-danger"
                style={{
                  fontSize: "12px",
                  color: "#dc3545",
                  margin: "auto",
                  width: "100%",
                }}
              >
                Harap isi <b>kedua file</b> (Depan & Belakang).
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
                  {uploading
                    ? "Memproses..."
                    : isEditMode
                    ? "Simpan"
                    : "Tambah"}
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
      <TutorialModal
        isOpen={tutorialConfig.isOpen}
        onClose={closeTutorial}
        title={tutorialConfig.title || "Cara Kompres File PDF/Gambar"}
        mediaItems={tutorialConfig.mediaItems}
        targetUrl={tutorialConfig.targetUrl}
      />
    </>
  );
}
