---
sidebar_position: 52
title: Modal Edit Ijazah
sidebar_label: EditModal.jsx
slug: Arsip-Digital/frontend/src/components/EditModal
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/components/EditModal.jsx`</Highlight>

`EditModal.jsx` adalah modal khusus untuk **edit data ijazah**, mendukung:
- **Single Edit**
- **Bulk Edit** (tampilan tabel)

Modal ini melakukan:
- mapping `items` ➜ `rows`
- validasi input
- upload optional PDF per baris (validasi ukuran via env)
- simpan berurutan (per baris) dengan dukungan **konfirmasi bertingkat** dari backend:
  - `require_nisn_confirm`
  - `require_file_confirm`

---

## 🧾 Props

| Prop | Tipe | Fungsi |
|---|---|---|
| `isOpen` | boolean | tampil/tidak |
| `onClose` | function | tutup modal |
| `items` | array | item yang diedit |
| `onSave` | function | callback sukses (fallback) |
| `onRefresh` | function | callback sukses (prioritas) |

---

## 🔐 Validasi Ukuran File

- Env: `NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB_FILE_IJAZAH` (default 2MB)
- Jika file terlalu besar: input di-reset dan tampil modal error.

---

## 🔁 Simpan Berurutan: `processRowUpdate(index, confirmations)`

Menggunakan rekursi agar mudah “pause & resume” saat perlu modal konfirmasi.

- Kirim `handleUpdateSingleIjazah(id, payload, file, confirmations)`
- Jika `require_nisn_confirm` → confirm → panggil ulang dengan `confirm_nisn_change: true`
- Jika `require_file_confirm` → confirm → panggil ulang dengan `confirm_file_overwrite: true`
- Jika sukses → lanjut ke baris berikutnya
- Jika semua selesai → panggil `onRefresh || onSave`, tutup modal, tampil modal sukses

---

## ✅ Full Code (Sumber Utuh)

~~~jsx
// src/components/EditModal.jsx
"use client";

import { useEffect, useState, useRef } from "react";
// Pastikan path import ini sesuai dengan lokasi file Modal.jsx Anda
import { safeOpenModal, safeCloseModal } from "@/components/Modal";
// Pastikan path import ini sesuai dengan lokasi file ijazahActionHandler.js
import { handleUpdateSingleIjazah } from "@/utils/ijazahActionHandler";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import "@/styles/components/modal-edit-ijazah.css";

export default function EditModal({
  isOpen,
  onClose,
  items,
  onSave,
  onRefresh,
  onError,
}) {
  const [rows, setRows] = useState([]);
  const [tahunOptions, setTahunOptions] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  // === VALIDASI UKURAN FILE ===
  const MAX_FILE_SIZE_MB = parseInt(
    process.env.NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB_FILE_IJAZAH || "2",
    10
  );
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

  const fileInputRef = useRef(null);

  // Ambil master tahun
  useEffect(() => {
    async function fetchTahun() {
      try {
        const res = await makeAuthenticatedRequest("/api/master/tahun", {
          method: "GET",
        });
        const arr = Array.isArray(res) ? res : res?.data ?? [];
        setTahunOptions(arr.map((t) => t.nama_tahun));
      } catch (err) {
        console.error("Gagal ambil master tahun:", err);
      }
    }
    fetchTahun();
  }, []);

  // Sync props items -> rows
  useEffect(() => {
    if (items && items.length) {
      setRows(
        items.map((it) => {
          let dd = "";
          let mm = "";
          let yyyy = "";
          if (it.TanggalLahir) {
            const converted = convertDateToDDMMYYYY(it.TanggalLahir);
            const parts = converted.split("/");
            dd = parts[0] || "";
            mm = parts[1] || "";
            yyyy = parts[2] || "";
          }

          let tahun_awal = "";
          let tahun_akhir = "";
          if (it.TahunLulus && typeof it.TahunLulus === "string") {
            if (it.TahunLulus.includes("-")) {
              [tahun_awal, tahun_akhir] = it.TahunLulus.split("-");
            } else {
              tahun_awal = it.TahunLulus;
            }
          }

          return {
            ID: it.ID ?? it.id,
            NamaSiswa: it.NamaSiswa || "",
            NISN: it.NISN || "",
            TempatLahir: it.TempatLahir || "",
            tanggal_dd: dd,
            tanggal_mm: mm,
            tanggal_yyyy: yyyy,
            Kelas: it.Kelas || "",
            tahun_awal,
            tahun_akhir,
            NoIjazah: it.NoIjazah || "",
            NoKeputusan: it.NoKeputusan || "",
            Keterangan: it.Keterangan || "",
            File: null,
          };
        })
      );
    } else {
      setRows([]);
    }
  }, [items]);

  const handleChange = (idx, field, value) => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r))
    );
  };

  const handleFileChange = (idx, e) => {
    const file = e.target.files[0];
    if (!file) {
      handleChange(idx, "File", null);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      e.target.value = "";
      // GANTI ALERT BIASA DENGAN MODAL ERROR
      safeOpenModal(
        "error",
        `Ukuran file terlalu besar. Maksimal ${MAX_FILE_SIZE_MB}MB.`,
        "File Ditolak"
      );
      return;
    }

    handleChange(idx, "File", file);
  };

  const validateRow = (r) => {
    if (!r.NamaSiswa.trim() || r.NamaSiswa.length > 50)
      return "Nama siswa wajib diisi (maks 50 karakter)";
    if (!/^\d{10}$/.test(r.NISN)) return "NISN harus 10 digit angka";
    if (!r.TempatLahir.trim() || r.TempatLahir.length > 50)
      return "Tempat lahir wajib diisi (maks 50 karakter)";
    if (!r.tanggal_dd || !r.tanggal_mm || !r.tanggal_yyyy)
      return "Tanggal lahir wajib diisi lengkap";

    // Validasi Tanggal Sederhana
    const d = Number(r.tanggal_dd);
    const m = Number(r.tanggal_mm);
    const y = r.tanggal_yyyy;
    if (
      isNaN(d) ||
      d < 1 ||
      d > 31 ||
      isNaN(m) ||
      m < 1 ||
      m > 12 ||
      y.length !== 4
    )
      return "Tanggal lahir tidak valid";

    if (!r.Kelas.trim() || r.Kelas.length > 20)
      return "Kelas wajib diisi (maks 20 karakter)";
    if (!r.tahun_awal || !r.tahun_akhir) return "Tahun lulus wajib diisi";
    if (Number(r.tahun_akhir) !== Number(r.tahun_awal) + 1)
      return "Format tahun lulus harus selisih 1 tahun (cth: 2024-2025)";

    return null;
  };

  // === REFACTOR: LOGIC SIMPAN DENGAN MODAL ===
  // Kita menggunakan rekursi (fungsi memanggil dirinya sendiri) untuk menangani konfirmasi modal
  // karena modal bersifat Async (User harus klik dulu baru lanjut).

  const processRowUpdate = async (index, confirmations = {}) => {
    // 1. Base Case: Jika semua baris sudah diproses
    if (index >= rows.length) {
      setIsSaving(false);

      safeCloseModal();

      // PERBAIKAN UTAMA: Support onRefresh atau onSave
      const handleSuccess = onRefresh || onSave;
      if (typeof handleSuccess === "function") {
        handleSuccess();
      }

      onClose(); // Tutup modal edit
      safeOpenModal("success", "Semua data berhasil diperbarui.", "Berhasil");
      return;
    }

    // 2. Persiapan Data
    const r = rows[index];
    const dd = String(r.tanggal_dd).padStart(2, "0");
    const mm = String(r.tanggal_mm).padStart(2, "0");
    const yyyy = String(r.tanggal_yyyy);

    const payloadData = {
      ...r,
      TanggalLahir: `${yyyy}-${mm}-${dd}`,
      TahunLulus: `${r.tahun_awal}-${r.tahun_akhir}`,
    };

    try {
      // 3. Kirim Request ke Backend
      // confirmations berisi flag seperti { confirm_nisn_change: true }
      const result = await handleUpdateSingleIjazah(
        r.ID,
        payloadData,
        r.File,
        confirmations
      );

      // 4. Handle Konfirmasi NISN (Conflict 1)
      if (result.require_nisn_confirm) {
        setIsSaving(false); // Stop loading spinner sementara agar user bisa baca modal
        safeOpenModal(
          "confirm",
          result.message || "NISN berubah. Lanjutkan?",
          "Konfirmasi Perubahan NISN",
          () => {
            // Callback jika user klik "OK"
            safeCloseModal();
            setIsSaving(true);

            safeOpenModal(
              "loading",
              "Menyimpan perubahan NISN...",
              "Mohon Tunggu"
            );

            // Panggil ulang fungsi ini dengan flag konfirmasi
            processRowUpdate(index, {
              ...confirmations,
              confirm_nisn_change: true,
            });
          }
        );
        return; // Stop eksekusi di sini, tunggu callback
      }

      // 5. Handle Konfirmasi File Overwrite (Conflict 2)
      if (result.require_file_confirm) {
        setIsSaving(false);
        safeOpenModal(
          "confirm",
          result.message || "File sudah ada. Timpa?",
          "Konfirmasi Timpa File",
          () => {
            safeCloseModal();
            setIsSaving(true);

            safeOpenModal("loading", "Mengupload file...", "Mohon Tunggu");
            // Panggil ulang fungsi ini dengan flag konfirmasi file
            // Pastikan confirm_nisn_change juga terbawa jika sebelumnya sudah di-set
            processRowUpdate(index, {
              ...confirmations,
              confirm_file_overwrite: true,
            });
          }
        );
        return;
      }

      // 6. Handle Error dari Backend (Misal: OCR Gagal)
      if (result.error || result.Error) {
        setIsSaving(false);
        safeOpenModal("error", result.error || result.Error, "Gagal Menyimpan");
        // Kita stop proses di sini agar user bisa memperbaiki data
        return;
      }

      // 7. Sukses untuk baris ini, lanjut ke baris berikutnya (index + 1)
      await processRowUpdate(index + 1);
    } catch (err) {
      setIsSaving(false);
      console.error(err);
      safeOpenModal(
        "error",
        `Terjadi kesalahan pada baris ke-${index + 1}: ${err.message}`,
        "Error Sistem"
      );
    }
  };

  const handleSubmit = () => {
    // 1. Validasi Client Side Dulu
    for (let i = 0; i < rows.length; i++) {
      const err = validateRow(rows[i]);
      if (err) {
        const msg = rows.length > 1 ? `Baris ${i + 1}: ${err}` : err;
        safeOpenModal("error", msg, "Validasi Gagal"); // Ganti onError/Alert
        return;
      }
    }

    // 2. Mulai Proses Simpan (Recursive)
    setIsSaving(true);
    safeOpenModal("loading", "Menyimpan data...", "Mohon Tunggu");
    processRowUpdate(0); // Mulai dari index 0
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div
        className={`custom-modal-content ${
          rows.length > 1 ? "modal-bulk" : ""
        }`}
      >
        <div className="modal-header">
          <h2>{rows.length > 1 ? "Bulk Edit Ijazah" : "Edit Ijazah"}</h2>
          <button
            onClick={onClose}
            className="modal-close-btn"
            disabled={isSaving}
          >
            &times;
          </button>
        </div>

        <div className="modal-body">
          {rows.length > 1 ? (
            // === BULK EDIT VIEW ===
            <div className="modal-body-inner">
              <div className="table-container">
                <table className="edit-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Nama Siswa</th>
                      <th>NISN</th>
                      <th>Tempat Lahir</th>
                      <th>Tanggal Lahir (Tgl - Bln - Thn)</th>
                      <th>Kelas</th>
                      <th>Tahun Lulus</th>
                      <th>No Ijazah</th>
                      <th>No Keputusan</th>
                      <th className="textarea">Keterangan</th>
                      <th>File (PDF, Max {MAX_FILE_SIZE_MB}MB)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, idx) => (
                      <tr key={r.ID ?? idx}>
                        <td className="nomor">{idx + 1}</td>
                        <td>
                          <input
                            value={r.NamaSiswa}
                            onChange={(e) =>
                              handleChange(idx, "NamaSiswa", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            value={r.NISN}
                            onChange={(e) =>
                              handleChange(idx, "NISN", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            value={r.TempatLahir}
                            onChange={(e) =>
                              handleChange(idx, "TempatLahir", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 4 }}>
                            <input
                              className="tgl"
                              type="number"
                              value={r.tanggal_dd}
                              onChange={(e) =>
                                handleChange(idx, "tanggal_dd", e.target.value)
                              }
                            />
                            <span
                              style={{
                                alignContent: "center",
                                fontWeight: "bold",
                              }}
                            >
                              —
                            </span>
                            <input
                              className="tgl"
                              type="number"
                              value={r.tanggal_mm}
                              onChange={(e) =>
                                handleChange(idx, "tanggal_mm", e.target.value)
                              }
                            />
                            <span
                              style={{
                                alignContent: "center",
                                fontWeight: "bold",
                              }}
                            >
                              —
                            </span>
                            <input
                              className="tgl"
                              type="number"
                              value={r.tanggal_yyyy}
                              onChange={(e) =>
                                handleChange(
                                  idx,
                                  "tanggal_yyyy",
                                  e.target.value
                                )
                              }
                            />
                          </div>
                        </td>
                        <td>
                          <input
                            className="kelas"
                            value={r.Kelas}
                            onChange={(e) =>
                              handleChange(idx, "Kelas", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 4 }}>
                            <input
                              className="tahun"
                              type="text"
                              value={r.tahun_awal}
                              onChange={(e) =>
                                handleChange(idx, "tahun_awal", e.target.value)
                              }
                            />
                            <span
                              style={{
                                alignContent: "center",
                                fontWeight: "bold",
                              }}
                            >
                              —
                            </span>
                            <input
                              className="tahun"
                              type="text"
                              value={r.tahun_akhir}
                              onChange={(e) =>
                                handleChange(idx, "tahun_akhir", e.target.value)
                              }
                            />
                          </div>
                        </td>
                        <td>
                          <input
                            value={r.NoIjazah}
                            onChange={(e) =>
                              handleChange(idx, "NoIjazah", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            value={r.NoKeputusan}
                            onChange={(e) =>
                              handleChange(idx, "NoKeputusan", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <textarea
                            value={r.Keterangan}
                            onChange={(e) =>
                              handleChange(idx, "Keterangan", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="file"
                            accept="application/pdf"
                            onChange={(e) => handleFileChange(idx, e)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            // === SINGLE EDIT VIEW ===
            rows.map((r, idx) => (
              <div className="modal-body-inner" key={r.ID ?? idx}>
                <form
                  className="edit-form"
                  onSubmit={(e) => e.preventDefault()}
                >
                  <label>Nama Siswa</label>
                  <input
                    value={r.NamaSiswa}
                    onChange={(e) =>
                      handleChange(idx, "NamaSiswa", e.target.value)
                    }
                  />

                  <label>NISN</label>
                  <input
                    value={r.NISN}
                    onChange={(e) => handleChange(idx, "NISN", e.target.value)}
                  />

                  <label>Tempat Lahir</label>
                  <input
                    value={r.TempatLahir}
                    onChange={(e) =>
                      handleChange(idx, "TempatLahir", e.target.value)
                    }
                  />

                  <label>Tanggal Lahir</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      type="number"
                      placeholder="DD"
                      value={r.tanggal_dd}
                      onChange={(e) =>
                        handleChange(idx, "tanggal_dd", e.target.value)
                      }
                    />
                    <span>—</span>
                    <input
                      type="number"
                      placeholder="MM"
                      value={r.tanggal_mm}
                      onChange={(e) =>
                        handleChange(idx, "tanggal_mm", e.target.value)
                      }
                    />
                    <span>—</span>
                    <input
                      type="number"
                      placeholder="YYYY"
                      value={r.tanggal_yyyy}
                      onChange={(e) =>
                        handleChange(idx, "tanggal_yyyy", e.target.value)
                      }
                    />
                  </div>

                  <label>Kelas</label>
                  <input
                    value={r.Kelas}
                    onChange={(e) => handleChange(idx, "Kelas", e.target.value)}
                  />

                  <label>Tahun Lulus</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      type="text"
                      placeholder="2024"
                      value={r.tahun_awal}
                      onChange={(e) =>
                        handleChange(idx, "tahun_awal", e.target.value)
                      }
                    />
                    <span>—</span>
                    <input
                      type="text"
                      placeholder="2025"
                      value={r.tahun_akhir}
                      onChange={(e) =>
                        handleChange(idx, "tahun_akhir", e.target.value)
                      }
                    />
                  </div>

                  <label>No Ijazah</label>
                  <input
                    value={r.NoIjazah}
                    onChange={(e) =>
                      handleChange(idx, "NoIjazah", e.target.value)
                    }
                  />

                  <label>No Keputusan</label>
                  <input
                    value={r.NoKeputusan}
                    onChange={(e) =>
                      handleChange(idx, "NoKeputusan", e.target.value)
                    }
                  />

                  <label>Keterangan</label>
                  <textarea
                    value={r.Keterangan}
                    onChange={(e) =>
                      handleChange(idx, "Keterangan", e.target.value)
                    }
                  />

                  <label>File (PDF) - Maks {MAX_FILE_SIZE_MB}MB</label>
                  <input
                    type="file"
                    accept="application/pdf"
                    ref={fileInputRef}
                    onChange={(e) => handleFileChange(idx, e)}
                  />
                  {r.File && (
                    <p
                      style={{
                        fontSize: "12px",
                        color: "green",
                        marginTop: "2px",
                      }}
                    >
                      File Baru Terpilih: {r.File.name} (
                      {(r.File.size / 1024 / 1024).toFixed(2)} MB)
                    </p>
                  )}
                </form>
              </div>
            ))
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-cancel" onClick={onClose} disabled={isSaving}>
            Batal
          </button>
          <button
            className="btn-save"
            onClick={handleSubmit}
            disabled={isSaving}
          >
            {isSaving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </div>
    </div>
  );
}

~~~
