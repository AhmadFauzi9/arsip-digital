// src/components/EditModalSkl.jsx
"use client";

import { useEffect, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { convertDateToDDMMYYYY } from "@/utils/formatter";

import "@/styles/components/modal-edit-ijazah.css";

export default function EditModalSkl({
  isOpen,
  onClose,
  items = [],
  onSave,
  onError,
}) {
  const [rows, setRows] = useState([]);
  const [tahunOptions, setTahunOptions] = useState([]);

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

  const validateRow = (r) => {
    if (
      !r.NamaSiswa ||
      r.NamaSiswa.trim().length === 0 ||
      r.NamaSiswa.length > 50
    )
      return "Nama siswa wajib diisi (maks 50 karakter).";
    if (!/^\d{10}$/.test(r.NISN || ""))
      return "Jumlah NISN harus 10 digit angka.";
    if (
      !r.TempatLahir ||
      r.TempatLahir.trim().length === 0 ||
      r.TempatLahir.length > 50
    )
      return "Tempat lahir wajib diisi (maks 50 karakter).";

    if (!r.tanggal_dd || !r.tanggal_mm || !r.tanggal_yyyy)
      return "Tanggal lahir wajib diisi lengkap (dd - mm - yyyy).";

    const dd = Number(r.tanggal_dd);
    const mm = Number(r.tanggal_mm);
    const yyyy = Number(r.tanggal_yyyy);
    if (
      isNaN(dd) ||
      isNaN(mm) ||
      isNaN(yyyy) ||
      dd < 1 ||
      dd > 31 ||
      mm < 1 ||
      mm > 12 ||
      r.tanggal_yyyy.length !== 4
    ) {
      return "Tanggal lahir tidak valid.";
    }

    if (!r.Kelas || r.Kelas.trim().length === 0 || r.Kelas.length > 20)
      return "Kelas wajib diisi (maks 20 karakter).";

    if (!r.tahun_awal || !r.tahun_akhir)
      return "Tahun lulus wajib diisi (contoh: 2024 - 2025).";
    if (
      isNaN(Number(r.tahun_awal)) ||
      isNaN(Number(r.tahun_akhir)) ||
      r.tahun_awal.length !== 4 ||
      r.tahun_akhir.length !== 4
    ) {
      return "Format tahun lulus tidak valid (gunakan angka 4 digit).";
    }
    if (Number(r.tahun_akhir) !== Number(r.tahun_awal) + 1)
      return "Format tahun lulus tidak valid. Contoh: 2024-2025";

    return null;
  };

  const handleSubmit = () => {
    for (let i = 0; i < rows.length; i++) {
      const err = validateRow(rows[i]);
      if (err) {
        let errorMessage;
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

    const readyRows = rows.map((r) => {
      const dd = String(r.tanggal_dd).padStart(2, "0");
      const mm = String(r.tanggal_mm).padStart(2, "0");
      const yyyy = String(r.tanggal_yyyy);
      const tanggalISO = `${yyyy}-${mm}-${dd}`;
      const tahunLulus = `${r.tahun_awal}-${r.tahun_akhir}`;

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
          <h2>{rows.length > 1 ? "Bulk Edit SKL" : "Edit SKL"}</h2>
          <button onClick={onClose} className="modal-close-btn">
            &times;
          </button>
        </div>

        <div className="modal-body">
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
                              name="tanggal_dd"
                              placeholder="DD"
                              value={r.tanggal_dd}
                              onChange={(e) =>
                                handleChange(idx, "tanggal_dd", e.target.value)
                              }
                            />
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
