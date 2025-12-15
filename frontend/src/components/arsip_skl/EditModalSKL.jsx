// src/components/arsip_skl/EditModalSkl.jsx
"use client";

import { useEffect, useState, useRef } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import { safeOpenModal, safeCloseModal } from "@/components/Modal";
import { handleUpdateSingleSKL } from "@/utils/sklActionHandler";

import "@/styles/components/modal-edit-ijazah.css";

export default function EditModalSkl({
  isOpen,
  onClose,
  items = [],
  onRefresh, // Ganti onSave jadi onRefresh
}) {
  const [rows, setRows] = useState([]);
  const [tahunOptions, setTahunOptions] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  // Validasi Ukuran File
  const MAX_FILE_SIZE_MB = 2;
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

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

  useEffect(() => {
    if (items && items.length) {
      const mapped = items.map((it) => {
        const rawTanggal =
          it.TanggalLahir ?? it.tanggal_lahir ?? it.Tanggal ?? it.tanggal ?? "";
        const converted = convertDateToDDMMYYYY(rawTanggal || "");
        const [dd, mm, yyyy] = (converted || "").split("/");

        let tahun_awal = "";
        let tahun_akhir = "";
        const rawTahun =
          it.TahunLulus ?? it.tahun_lulus ?? it.Tahun ?? it.tahun ?? "";
        if (rawTahun && typeof rawTahun === "string") {
          if (rawTahun.includes("-")) {
            [tahun_awal, tahun_akhir] = rawTahun.split("-");
          } else {
            tahun_awal = rawTahun;
          }
        }

        return {
          ID: it.ID ?? it.id ?? null,
          NamaSiswa: it.NamaSiswa ?? it.nama_siswa ?? it.nama ?? "",
          NISN: it.NISN ?? it.nisn ?? "",
          TempatLahir: it.TempatLahir ?? it.tempat_lahir ?? it.tempat ?? "",
          tanggal_dd: dd || "",
          tanggal_mm: mm || "",
          tanggal_yyyy: yyyy || "",
          Kelas: it.Kelas ?? it.kelas ?? "",
          tahun_awal: tahun_awal || "",
          tahun_akhir: tahun_akhir || "",
          Keterangan: it.Keterangan ?? it.keterangan ?? "",
          File: null,
        };
      });
      setRows(mapped);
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
      safeOpenModal(
        "error",
        `Ukuran file maksimal ${MAX_FILE_SIZE_MB}MB`,
        "File Ditolak"
      );
      return;
    }
    handleChange(idx, "File", file);
  };

  const validateRow = (r) => {
    if (!r.NamaSiswa?.trim() || r.NamaSiswa.length > 50)
      return "Nama siswa wajib diisi (maks 50).";
    if (!/^\d{10}$/.test(r.NISN || "")) return "NISN harus 10 digit angka.";
    if (!r.TempatLahir?.trim() || r.TempatLahir.length > 50)
      return "Tempat lahir wajib diisi.";
    if (!r.tanggal_dd || !r.tanggal_mm || !r.tanggal_yyyy)
      return "Tanggal lahir wajib diisi lengkap.";

    // Simple Date Validation
    const dd = Number(r.tanggal_dd);
    const mm = Number(r.tanggal_mm);
    if (dd < 1 || dd > 31 || mm < 1 || mm > 12 || r.tanggal_yyyy.length !== 4)
      return "Tanggal lahir tidak valid.";

    if (!r.Kelas?.trim() || r.Kelas.length > 20) return "Kelas wajib diisi.";
    if (!r.tahun_awal || !r.tahun_akhir) return "Tahun lulus wajib diisi.";
    if (Number(r.tahun_akhir) !== Number(r.tahun_awal) + 1)
      return "Format tahun harus selisih 1 (misal 2024-2025).";

    return null;
  };

  // === LOGIC PENYIMPANAN REKURSIF (Sama seperti Ijazah) ===
  const processRowUpdate = async (index, confirmations = {}) => {
    // 1. Base Case: Selesai semua baris
    if (index >= rows.length) {
      setIsSaving(false);
      safeCloseModal(); // Tutup modal loading
      onClose(); // Tutup modal edit
      if (onRefresh) onRefresh(); // Refresh tabel parent
      safeOpenModal("success", "Data SKL berhasil diperbarui.", "Berhasil");
      return;
    }

    // 2. Persiapan Payload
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
      // 3. Panggil API via Handler
      const result = await handleUpdateSingleSKL(
        r.ID,
        payloadData,
        r.File,
        confirmations
      );

      // 4. Handle Konfirmasi NISN
      if (result.require_nisn_confirm) {
        setIsSaving(false);
        safeOpenModal(
          "confirm",
          result.message || "NISN berubah. Lanjutkan?",
          "Konfirmasi Perubahan NISN",
          () => {
            // Jika User klik OK, close modal confirm, set saving true lagi
            safeCloseModal();
            setIsSaving(true);

            safeOpenModal(
              "loading",
              "Menyimpan perubahan NISN...",
              "Mohon Tunggu"
            );

            // Panggil ulang fungsi ini dengan flag true
            processRowUpdate(index, {
              ...confirmations,
              confirm_nisn_change: true,
            });
          }
        );
        return; // STOP execution here, wait for callback
      }

      // 5. Handle Konfirmasi File Overwrite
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

            processRowUpdate(index, {
              ...confirmations,
              confirm_file_overwrite: true,
            });
          }
        );
        return;
      }

      // 6. Handle Error dari Server
      if (result.error || (result.status && result.status >= 400)) {
        setIsSaving(false);
        safeOpenModal(
          "error",
          result.error || "Gagal menyimpan data.",
          "Gagal"
        );
        return;
      }

      // 7. Lanjut ke baris berikutnya
      await processRowUpdate(index + 1);
    } catch (err) {
      setIsSaving(false);
      safeOpenModal(
        "error",
        err.message || "Terjadi kesalahan sistem.",
        "Error"
      );
    }
  };

  const handleSubmit = () => {
    // 1. Validasi Client-side
    for (let i = 0; i < rows.length; i++) {
      const err = validateRow(rows[i]);
      if (err) {
        const msg = rows.length > 1 ? `Baris ${i + 1}: ${err}` : err;
        safeOpenModal("error", msg, "Validasi Gagal");
        return;
      }
    }

    // 2. Mulai Proses Simpan
    setIsSaving(true);
    safeOpenModal("loading", "Menyimpan data...", "Mohon Tunggu");
    processRowUpdate(0);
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
          <h2>{rows.length > 1 ? "Bulk Edit SKL" : "Edit SKL"}</h2>
          <button
            onClick={onClose}
            className="modal-close-btn"
            disabled={isSaving}
          >
            &times;
          </button>
        </div>

        <div className="modal-body">
          {/* ... (Render Table atau Form Input sama persis seperti sebelumnya) ... */}
          {rows.length > 1 ? (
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
                      <th className="textarea">Keterangan</th>
                      <th>File</th>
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
                          <div style={{ display: "flex", gap: 6 }}>
                            <input
                              className="tgl"
                              type="number"
                              placeholder="DD"
                              value={r.tanggal_dd}
                              onChange={(e) =>
                                handleChange(idx, "tanggal_dd", e.target.value)
                              }
                            />
                            <input
                              className="tgl"
                              type="number"
                              placeholder="MM"
                              value={r.tanggal_mm}
                              onChange={(e) =>
                                handleChange(idx, "tanggal_mm", e.target.value)
                              }
                            />
                            <input
                              className="tgl"
                              type="number"
                              placeholder="YYYY"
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
                          <div
                            style={{
                              display: "flex",
                              gap: 6,
                              alignItems: "center",
                            }}
                          >
                            <input
                              className="tahun"
                              type="text"
                              placeholder="2024"
                              value={r.tahun_awal}
                              onChange={(e) =>
                                handleChange(idx, "tahun_awal", e.target.value)
                              }
                            />
                            <span style={{ fontWeight: "bold" }}>—</span>
                            <input
                              className="tahun"
                              type="text"
                              placeholder="2025"
                              value={r.tahun_akhir}
                              onChange={(e) =>
                                handleChange(idx, "tahun_akhir", e.target.value)
                              }
                            />
                          </div>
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
            rows.map((r, idx) => (
              <div className="modal-body-inner" key={r.ID ?? idx}>
                <form className="edit-form">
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

                  <label>Keterangan</label>
                  <textarea
                    value={r.Keterangan}
                    onChange={(e) =>
                      handleChange(idx, "Keterangan", e.target.value)
                    }
                  />

                  <label>File (PDF)</label>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => handleFileChange(idx, e)}
                  />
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
