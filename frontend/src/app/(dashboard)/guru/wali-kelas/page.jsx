"use client";

import { useEffect, useMemo, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import { safeOpenModal } from "@/components/Modal";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { useUser } from "@/context/UserContext";

import "@/styles/style.css";
import "@/styles/table.css";
import "@/styles/form.css";
import "@/styles/components/modal.css";

const tahunRe = /^\d{4}-\d{4}$/;
function validTahunAjaran(s) {
  const t = String(s || "").trim();
  if (!tahunRe.test(t)) return false;
  const a = Number(t.slice(0, 4));
  const b = Number(t.slice(5, 9));
  return Number.isFinite(a) && Number.isFinite(b) && b === a + 1;
}

export default function WaliKelasPage() {
  const userCtx = useUser();
  const hasPermission = userCtx?.hasPermission || (() => true);
  const userLoading = userCtx?.loading;

  const canView = hasPermission("wali_kelas.manage");

  const [loading, setLoading] = useState(true);
  const [list, setList] = useState([]);
  const [guruList, setGuruList] = useState([]);

  const [tahunFilter, setTahunFilter] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const [form, setForm] = useState({
    kelas: "",
    tahun_ajaran: "",
    jumlah_siswa: "",
    guru_id: "",
  });

  async function fetchAll() {
    setLoading(true);
    try {
      const [wkRes, gRes] = await Promise.all([
        makeAuthenticatedRequest(api("/wali_kelas/list"), { method: "GET" }),
        makeAuthenticatedRequest(api("/guru/list"), { method: "GET" }),
      ]);

      const wkArr = Array.isArray(wkRes?.data) ? wkRes.data : [];
      const gArr = Array.isArray(gRes?.data) ? gRes.data : [];

      setList(wkArr);
      setGuruList(gArr);
    } catch (err) {
      safeOpenModal(
        "error",
        err?.message || "Gagal memuat data wali kelas",
        "Error"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!userLoading && canView) fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLoading]);

  const filtered = useMemo(() => {
    const t = tahunFilter.trim();
    if (!t) return list;
    return (list || []).filter((x) => String(x?.tahun_ajaran || "") === t);
  }, [list, tahunFilter]);

  function resetForm() {
    setForm({ kelas: "", tahun_ajaran: "", jumlah_siswa: "", guru_id: "" });
  }

  async function create() {
    const payload = {
      kelas: form.kelas.trim(),
      tahun_ajaran: form.tahun_ajaran.trim(),
      jumlah_siswa: Number(form.jumlah_siswa || 0),
      guru_id: Number(form.guru_id || 0),
    };

    if (!payload.kelas)
      return safeOpenModal("error", "Kelas wajib diisi.", "Validasi");
    if (!validTahunAjaran(payload.tahun_ajaran))
      return safeOpenModal(
        "error",
        "Tahun ajaran harus format 2025-2026.",
        "Validasi"
      );
    if (!payload.guru_id)
      return safeOpenModal("error", "Guru wajib dipilih.", "Validasi");

    try {
      await makeAuthenticatedRequest(api("/wali_kelas/create"), {
        method: "POST",
        body: JSON.stringify(payload),
      });
      resetForm();
      await fetchAll();
      safeOpenModal("info", "Wali kelas berhasil dibuat.", "Berhasil");
    } catch (err) {
      safeOpenModal(
        "error",
        err?.message || "Gagal membuat wali kelas",
        "Error"
      );
    }
  }

  function openEdit(row) {
    setEditing(row);
    setForm({
      kelas: row?.kelas || "",
      tahun_ajaran: row?.tahun_ajaran || "",
      jumlah_siswa: String(row?.jumlah_siswa ?? ""),
      guru_id: String(row?.guru_id ?? row?.GuruID ?? ""),
    });
    setEditOpen(true);
  }

  function closeEdit() {
    setEditOpen(false);
    setEditing(null);
    resetForm();
  }

  async function saveEdit() {
    if (!editing?.id) return;

    const payload = {
      kelas: form.kelas.trim(),
      tahun_ajaran: form.tahun_ajaran.trim(),
      jumlah_siswa: Number(form.jumlah_siswa || 0),
      guru_id: Number(form.guru_id || 0),
    };

    if (!payload.kelas)
      return safeOpenModal("error", "Kelas wajib diisi.", "Validasi");
    if (!validTahunAjaran(payload.tahun_ajaran))
      return safeOpenModal(
        "error",
        "Tahun ajaran harus format 2025-2026.",
        "Validasi"
      );
    if (!payload.guru_id)
      return safeOpenModal("error", "Guru wajib dipilih.", "Validasi");

    try {
      await makeAuthenticatedRequest(api(`/wali_kelas/${editing.id}`), {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      closeEdit();
      await fetchAll();
      safeOpenModal("info", "Update wali kelas berhasil.", "Berhasil");
    } catch (err) {
      safeOpenModal(
        "error",
        err?.message || "Gagal update wali kelas",
        "Error"
      );
    }
  }

  async function remove(row) {
    if (!row?.id) return;
    const ok = window.confirm(
      `Hapus wali kelas ${row?.kelas || ""} (${row?.tahun_ajaran || ""}) ?`
    );
    if (!ok) return;

    try {
      await makeAuthenticatedRequest(api(`/wali_kelas/${row.id}`), {
        method: "DELETE",
      });
      await fetchAll();
      safeOpenModal("info", "Hapus berhasil.", "Berhasil");
    } catch (err) {
      safeOpenModal("error", err?.message || "Gagal hapus wali kelas", "Error");
    }
  }

  if (userLoading) {
    return (
      <div className="container">
        <div className="card">Memuat user...</div>
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="container">
        <div className="card">
          <h2>Wali Kelas</h2>
          <p>
            Kamu tidak punya akses (butuh permission: <b>wali_kelas.manage</b>).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card-header">
        <img
          src="/icons/archive-black.svg"
          alt="Wali Kelas"
          className="icons"
        />
        <div className="title">
          <h1>Wali Kelas</h1>
          <Breadcrumb />
          <div
            style={{
              display: "flex",
              gap: 8,
              marginTop: 8,
              alignItems: "center",
            }}
          >
            <input
              value={tahunFilter}
              onChange={(e) => setTahunFilter(e.target.value)}
              placeholder="Filter tahun ajaran (contoh 2025-2026)"
              style={{ maxWidth: 260 }}
            />
            <button onClick={() => setTahunFilter("")}>Reset</button>
          </div>
        </div>
      </div>

      <div className="card">
        {/* Form tambah */}
        <div
          style={{
            padding: 8,
            border: "1px solid #ddd",
            borderRadius: 6,
            marginBottom: 12,
          }}
        >
          <h3 style={{ marginBottom: 8 }}>Tambah Wali Kelas</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 10,
            }}
          >
            <div>
              <label>Kelas</label>
              <input
                value={form.kelas}
                onChange={(e) =>
                  setForm((p) => ({ ...p, kelas: e.target.value }))
                }
              />
            </div>
            <div>
              <label>Tahun Ajaran</label>
              <input
                value={form.tahun_ajaran}
                onChange={(e) =>
                  setForm((p) => ({ ...p, tahun_ajaran: e.target.value }))
                }
                placeholder="2025-2026"
              />
            </div>
            <div>
              <label>Jumlah Siswa</label>
              <input
                type="number"
                value={form.jumlah_siswa}
                onChange={(e) =>
                  setForm((p) => ({ ...p, jumlah_siswa: e.target.value }))
                }
              />
            </div>

            <div style={{ gridColumn: "1 / span 2" }}>
              <label>Guru</label>
              <select
                value={form.guru_id}
                onChange={(e) =>
                  setForm((p) => ({ ...p, guru_id: e.target.value }))
                }
              >
                <option value="">-- pilih guru --</option>
                {guruList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama_lengkap} {g.nip_niy ? `(${g.nip_niy})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
              <button onClick={create}>Simpan</button>
              <button onClick={resetForm}>Bersihkan</button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="container-table">
          <table>
            <thead>
              <tr>
                <th style={{ width: 50 }}>No</th>
                <th style={{ width: 120 }}>Kelas</th>
                <th style={{ width: 120 }}>Tahun</th>
                <th style={{ width: 120 }}>Jumlah Siswa</th>
                <th>Guru</th>
                <th style={{ width: 140 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Memuat data...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>Tidak ada data</td>
                </tr>
              ) : (
                filtered.map((x, idx) => (
                  <tr key={x.id || idx}>
                    <td>{idx + 1}</td>
                    <td>{x.kelas}</td>
                    <td>{x.tahun_ajaran}</td>
                    <td>{x.jumlah_siswa ?? 0}</td>
                    <td>{x?.guru?.nama_lengkap || "-"}</td>
                    <td className="btn-action">
                      <button
                        onClick={() => openEdit(x)}
                        style={{ marginRight: 6 }}
                      >
                        Edit
                      </button>
                      <button onClick={() => remove(x)}>Hapus</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Edit */}
      {editOpen && (
        <div className="modal-overlay">
          <div
            className="modal-box modal-info"
            style={{ width: 540, maxWidth: "95vw" }}
          >
            <div className="modal-header">
              <h3>Edit Wali Kelas</h3>
              <button className="modal-close" onClick={closeEdit}>
                ✖
              </button>
            </div>

            <div className="modal-body">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                }}
              >
                <div>
                  <label>Kelas</label>
                  <input
                    value={form.kelas}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, kelas: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label>Tahun Ajaran</label>
                  <input
                    value={form.tahun_ajaran}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, tahun_ajaran: e.target.value }))
                    }
                    placeholder="2025-2026"
                  />
                </div>
                <div>
                  <label>Jumlah Siswa</label>
                  <input
                    type="number"
                    value={form.jumlah_siswa}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, jumlah_siswa: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label>Guru</label>
                  <select
                    value={form.guru_id}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, guru_id: e.target.value }))
                    }
                  >
                    <option value="">-- pilih guru --</option>
                    {guruList.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nama_lengkap} {g.nip_niy ? `(${g.nip_niy})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-primary" onClick={saveEdit}>
                Simpan
              </button>
              <button className="btn btn-secondary" onClick={closeEdit}>
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
