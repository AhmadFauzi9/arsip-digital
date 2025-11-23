// src/components/EditModal.jsx
"use client";

import { useEffect, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import "@/styles/components/modal-edit-ijazah.css";

export default function EditModal({ isOpen, onClose, items, onSave, onError }) {
  const [rows, setRows] = useState([]);
  const [tahunOptions, setTahunOptions] = useState([]);

  // Ambil master tahun (opsional, masih dipakai di UI jika perlu)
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

  // Sync props items -> rows (pecah tanggal & tahun jadi field terpisah)
  useEffect(() => {
    if (items && items.length) {
      setRows(
        items.map((it) => {
          // convertDateToDDMMYYYY mengembalikan dd/mm/yyyy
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

          // pecah tahun lulus (YYYY-YYYY atau YYYY)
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

  // handler perubahan field
  const handleChange = (idx, field, value) => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r))
    );
  };

  // validasi (mirip UploadForm)
  const validateRow = (r) => {
    if (!r.NamaSiswa.trim() || r.NamaSiswa.length > 50)
      return "Nama siswa wajib diisi (maks 50 karakter)";
    if (!/^\d{10}$/.test(r.NISN)) return "NISN harus 10 digit angka";
    if (!r.TempatLahir.trim() || r.TempatLahir.length > 50)
      return "Tempat lahir wajib diisi (maks 50 karakter)";
    if (!r.tanggal_dd || !r.tanggal_mm || !r.tanggal_yyyy)
      return "Tanggal lahir wajib diisi lengkap (dd - mm - yyyy)";
    if (
      isNaN(Number(r.tanggal_dd)) ||
      isNaN(Number(r.tanggal_mm)) ||
      isNaN(Number(r.tanggal_yyyy)) ||
      Number(r.tanggal_dd) < 1 ||
      Number(r.tanggal_dd) > 31 ||
      Number(r.tanggal_mm) < 1 ||
      Number(r.tanggal_mm) > 12 ||
      r.tanggal_yyyy.length !== 4
    )
      return "Tanggal lahir tidak valid";
    if (!r.Kelas.trim() || r.Kelas.length > 20)
      return "Kelas wajib diisi (maks 20 karakter)";
    if (!r.tahun_awal || !r.tahun_akhir)
      return "Tahun lulus wajib diisi (contoh: 2024 - 2025)";
    if (
      isNaN(Number(r.tahun_awal)) ||
      isNaN(Number(r.tahun_akhir)) ||
      r.tahun_awal.length !== 4 ||
      r.tahun_akhir.length !== 4
    )
      return "Format tahun lulus tidak valid";
    if (Number(r.tahun_akhir) !== Number(r.tahun_awal) + 1)
      return "Format tahun lulus tidak valid. Contoh: 2024-2025";
    return null;
  };

  // Saat tekan Simpan: validasi semua row lalu gabung tanggal menjadi ISO (YYYY-MM-DD)
  // dan tahun menjadi 'YYYY-YYYY' lalu panggil onSave(readyRows)
  const handleSubmit = () => {
    for (let i = 0; i < rows.length; i++) {
      const err = validateRow(rows[i]);
      if (err) {
        let errorMessage;
        // Jika bulk -> lampirkan nomor baris
        if (rows.length > 1) {
          errorMessage = `Baris ${i + 1}: ${err}`;
        } else {
          errorMessage = err;
        }

        if (onError) {
          onError(`${errorMessage}`);
        }
        return;
      }
    }

    // Bentuk ulang fields:
    const readyRows = rows.map((r) => {
      const dd = String(r.tanggal_dd).padStart(2, "0");
      const mm = String(r.tanggal_mm).padStart(2, "0");
      const yyyy = String(r.tanggal_yyyy);
      // Gunakan ISO 'YYYY-MM-DD' supaya parent dapat mem-parse new Date(...)
      const tanggalISO = `${yyyy}-${mm}-${dd}`;

      const tahunLulus = `${r.tahun_awal}-${r.tahun_akhir}`;

      // Kembalikan object sesuai ekspektasi parent (gunakan keys yang parent cek)
      return {
        ...r,
        TanggalLahir: tanggalISO,
        TahunLulus: tahunLulus,
      };
    });

    onSave(readyRows);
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
          <button onClick={onClose} className="modal-close-btn">
            &times;
          </button>
        </div>

        <div className="modal-body">
          {rows.length > 1 ? (
            // BULK EDIT: tabel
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
                          <div style={{ display: "flex", gap: 4 }}>
                            <input
                              className="tgl"
                              type="number"
                              name="tanggal_dd"
                              placeholder="DD"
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
                              name="tanggal_mm"
                              placeholder="MM"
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
                              name="tanggal_yyyy"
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
                          <div style={{ display: "flex", gap: 4 }}>
                            <input
                              className="tahun"
                              type="text"
                              name="tahun_awal"
                              placeholder="2024"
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
                              name="tahun_akhir"
                              placeholder="2025"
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
                            onChange={(e) =>
                              handleChange(idx, "File", e.target.files[0])
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            // SINGLE EDIT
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
                      name="tanggal_dd"
                      placeholder="DD"
                      value={r.tanggal_dd}
                      onChange={(e) =>
                        handleChange(idx, "tanggal_dd", e.target.value)
                      }
                    />
                    <span
                      style={{ alignContent: "center", fontWeight: "bold" }}
                    >
                      —
                    </span>
                    <input
                      type="number"
                      name="tanggal_mm"
                      placeholder="MM"
                      value={r.tanggal_mm}
                      onChange={(e) =>
                        handleChange(idx, "tanggal_mm", e.target.value)
                      }
                    />
                    <span
                      style={{ alignContent: "center", fontWeight: "bold" }}
                    >
                      —
                    </span>
                    <input
                      type="number"
                      name="tanggal_yyyy"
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
                      name="tahun_awal"
                      placeholder="2024"
                      value={r.tahun_awal}
                      onChange={(e) =>
                        handleChange(idx, "tahun_awal", e.target.value)
                      }
                    />
                    <span
                      style={{ alignContent: "center", fontWeight: "bold" }}
                    >
                      —
                    </span>
                    <input
                      type="text"
                      name="tahun_akhir"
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
                  <label>File (PDF)</label>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) =>
                      handleChange(idx, "File", e.target.files[0])
                    }
                  />
                </form>
              </div>
            ))
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-cancel" onClick={onClose}>
            Batal
          </button>
          <button className="btn-save" onClick={handleSubmit}>
            Simpan
          </button>
        </div>
      </div>
    </div>
  );
}
