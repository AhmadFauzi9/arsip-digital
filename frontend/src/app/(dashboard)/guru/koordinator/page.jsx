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

export default function KoordinatorPage() {
  const userCtx = useUser();
  const hasPermission = userCtx?.hasPermission || (() => true);
  const userLoading = userCtx?.loading;

  const canView = hasPermission("koordinator.manage");

  const [loading, setLoading] = useState(true);
  const [tahun, setTahun] = useState(""); // filter

  const [guruList, setGuruList] = useState([]);
  const [masterList, setMasterList] = useState([]);
  const [assignList, setAssignList] = useState([]);

  // form assign
  const [form, setForm] = useState({
    master_koordinator_id: "",
    guru_id: "",
    tahun_ajaran: "",
  });

  // quick add master
  const [newMaster, setNewMaster] = useState("");

  // edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({
    master_koordinator_id: "",
    guru_id: "",
    tahun_ajaran: "",
  });

  async function fetchAll() {
    setLoading(true);
    try {
      const [gRes, mRes, aRes] = await Promise.all([
        makeAuthenticatedRequest(api("/guru/list"), { method: "GET" }),
        makeAuthenticatedRequest(api("/master/koordinator"), { method: "GET" }),
        makeAuthenticatedRequest(
          api(
            `/koordinator/list${
              tahun.trim()
                ? `?tahun_ajaran=${encodeURIComponent(tahun.trim())}`
                : ""
            }`
          ),
          { method: "GET" }
        ),
      ]);

      setGuruList(Array.isArray(gRes?.data) ? gRes.data : []);
      setMasterList(Array.isArray(mRes?.data) ? mRes.data : []);
      setAssignList(Array.isArray(aRes?.data) ? aRes.data : []);
    } catch (err) {
      safeOpenModal(
        "error",
        err?.message || "Gagal memuat data koordinator",
        "Error"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!userLoading && canView) fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLoading, tahun]);

  const viewRows = useMemo(() => assignList || [], [assignList]);

  async function addMaster() {
    const nama = newMaster.trim();
    if (!nama)
      return safeOpenModal(
        "error",
        "Nama master koordinator wajib diisi.",
        "Validasi"
      );

    try {
      await makeAuthenticatedRequest(api("/master/koordinator"), {
        method: "POST",
        body: JSON.stringify({ nama }),
      });
      setNewMaster("");
      await fetchAll();
      safeOpenModal(
        "info",
        "Master koordinator berhasil ditambahkan.",
        "Berhasil"
      );
    } catch (err) {
      safeOpenModal(
        "error",
        err?.message || "Gagal menambah master koordinator",
        "Error"
      );
    }
  }

  async function createAssign() {
    const payload = {
      master_koordinator_id: Number(form.master_koordinator_id || 0),
      guru_id: Number(form.guru_id || 0),
      tahun_ajaran: (form.tahun_ajaran || tahun || "").trim(),
    };

    if (!payload.master_koordinator_id)
      return safeOpenModal("error", "Pilih jenis koordinator.", "Validasi");
    if (!payload.guru_id)
      return safeOpenModal("error", "Pilih guru.", "Validasi");
    if (!validTahunAjaran(payload.tahun_ajaran))
      return safeOpenModal(
        "error",
        "Tahun ajaran harus format 2025-2026.",
        "Validasi"
      );

    try {
      await makeAuthenticatedRequest(api("/koordinator/create"), {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setForm({ master_koordinator_id: "", guru_id: "", tahun_ajaran: "" });
      await fetchAll();
      safeOpenModal("info", "Koordinator berhasil diset.", "Berhasil");
    } catch (err) {
      safeOpenModal("error", err?.message || "Gagal set koordinator", "Error");
    }
  }

  function openEdit(row) {
    setEditing(row);
    setEditForm({
      master_koordinator_id: String(
        row?.master_koordinator_id || row?.MasterKoordinatorID || ""
      ),
      guru_id: String(row?.guru_id || row?.GuruID || ""),
      tahun_ajaran: row?.tahun_ajaran || "",
    });
    setEditOpen(true);
  }

  function closeEdit() {
    setEditOpen(false);
    setEditing(null);
    setEditForm({ master_koordinator_id: "", guru_id: "", tahun_ajaran: "" });
  }

  async function saveEdit() {
    if (!editing?.id) return;

    const payload = {
      master_koordinator_id: Number(editForm.master_koordinator_id || 0),
      guru_id: Number(editForm.guru_id || 0),
      tahun_ajaran: editForm.tahun_ajaran.trim(),
    };

    if (!payload.master_koordinator_id)
      return safeOpenModal("error", "Pilih jenis koordinator.", "Validasi");
    if (!payload.guru_id)
      return safeOpenModal("error", "Pilih guru.", "Validasi");
    if (!validTahunAjaran(payload.tahun_ajaran))
      return safeOpenModal(
        "error",
        "Tahun ajaran harus format 2025-2026.",
        "Validasi"
      );

    try {
      await makeAuthenticatedRequest(api(`/koordinator/${editing.id}`), {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      closeEdit();
      await fetchAll();
      safeOpenModal("info", "Update berhasil.", "Berhasil");
    } catch (err) {
      safeOpenModal(
        "error",
        err?.message || "Gagal update koordinator",
        "Error"
      );
    }
  }

  async function remove(row) {
    if (!row?.id) return;
    const ok = window.confirm("Hapus assignment koordinator ini?");
    if (!ok) return;

    try {
      await makeAuthenticatedRequest(api(`/koordinator/${row.id}`), {
        method: "DELETE",
      });
      await fetchAll();
      safeOpenModal("info", "Hapus berhasil.", "Berhasil");
    } catch (err) {
      safeOpenModal(
        "error",
        err?.message || "Gagal hapus koordinator",
        "Error"
      );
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
          <h2>Koordinator</h2>
          <p>
            Kamu tidak punya akses (butuh permission: <b>koordinator.manage</b>
            ).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card-header">
        <img
          src="/icons/settings-black.svg"
          alt="Koordinator"
          className="icons"
        />
        <div className="title">
          <h1>Koordinator</h1>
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
              value={tahun}
              onChange={(e) => setTahun(e.target.value)}
              placeholder="Filter tahun ajaran (2025-2026)"
              style={{ maxWidth: 260 }}
            />
            <button onClick={() => setTahun("")}>Reset</button>
          </div>
        </div>
      </div>

      <div className="card">
        {/* Master Koordinator quick add */}
        <div
          style={{
            padding: 8,
            border: "1px solid #ddd",
            borderRadius: 6,
            marginBottom: 12,
          }}
        >
          <h3 style={{ marginBottom: 8 }}>Master Koordinator</h3>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              value={newMaster}
              onChange={(e) => setNewMaster(e.target.value)}
              placeholder="Contoh: Koordinator Kurikulum"
              style={{ flex: 1 }}
            />
            <button onClick={addMaster}>Tambah</button>
          </div>
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 6 }}>
            Master ini dipakai sebagai pilihan “jenis koordinator”.
          </div>
        </div>

        {/* Assign Form */}
        <div
          style={{
            padding: 8,
            border: "1px solid #ddd",
            borderRadius: 6,
            marginBottom: 12,
          }}
        >
          <h3 style={{ marginBottom: 8 }}>Set Koordinator (Assignment)</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 10,
            }}
          >
            <div>
              <label>Jenis Koordinator</label>
              <select
                value={form.master_koordinator_id}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    master_koordinator_id: e.target.value,
                  }))
                }
              >
                <option value="">-- pilih --</option>
                {masterList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>Guru</label>
              <select
                value={form.guru_id}
                onChange={(e) =>
                  setForm((p) => ({ ...p, guru_id: e.target.value }))
                }
              >
                <option value="">-- pilih --</option>
                {guruList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama_lengkap} {g.nip_niy ? `(${g.nip_niy})` : ""}
                  </option>
                ))}
              </select>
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

            <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
              <button onClick={createAssign}>Simpan</button>
              <button
                onClick={() =>
                  setForm({
                    master_koordinator_id: "",
                    guru_id: "",
                    tahun_ajaran: "",
                  })
                }
              >
                Bersihkan
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="container-table">
          <table>
            <thead>
              <tr>
                <th style={{ width: 50 }}>No</th>
                <th style={{ width: 140 }}>Tahun Ajaran</th>
                <th>Jenis Koordinator</th>
                <th>Guru</th>
                <th style={{ width: 150 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Memuat data...</td>
                </tr>
              ) : viewRows.length === 0 ? (
                <tr>
                  <td colSpan={5}>Tidak ada data</td>
                </tr>
              ) : (
                viewRows.map((x, idx) => (
                  <tr key={x.id || idx}>
                    <td>{idx + 1}</td>
                    <td>{x.tahun_ajaran}</td>
                    <td>{x?.master_koordinator?.nama || "-"}</td>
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
            style={{ width: 560, maxWidth: "95vw" }}
          >
            <div className="modal-header">
              <h3>Edit Assignment Koordinator</h3>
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
                  <label>Jenis Koordinator</label>
                  <select
                    value={editForm.master_koordinator_id}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        master_koordinator_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">-- pilih --</option>
                    {masterList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label>Guru</label>
                  <select
                    value={editForm.guru_id}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, guru_id: e.target.value }))
                    }
                  >
                    <option value="">-- pilih --</option>
                    {guruList.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nama_lengkap} {g.nip_niy ? `(${g.nip_niy})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ gridColumn: "1 / span 2" }}>
                  <label>Tahun Ajaran</label>
                  <input
                    value={editForm.tahun_ajaran}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        tahun_ajaran: e.target.value,
                      }))
                    }
                    placeholder="2025-2026"
                  />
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
