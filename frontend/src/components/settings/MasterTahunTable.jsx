// frontend/src/components/settings/MasterTahunTable.jsx
"use client";

import React, { useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function MasterTahunTable({
  data = [],
  loading = false,
  onRefresh,
  showSuccess,
  showError,
}) {
  const [editingId, setEditingId] = useState(null);
  const [editKode, setEditKode] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSetActive = async (id, kode) => {
    if (saving) return;
    setSaving(true);
    try {
      await makeAuthenticatedRequest(api(`/master/tahun/${id}/active`), {
        method: "PUT",
      });
      showSuccess?.(`Tahun ajaran ${kode} berhasil diaktifkan.`);
      onRefresh?.();
    } catch (err) {
      showError?.(err?.message || "Gagal mengaktifkan tahun ajaran.");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditKode(item.kode || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditKode("");
  };

  const handleSaveEdit = async (id) => {
    if (!editKode.trim()) {
      showError?.("Kode tahun ajaran tidak boleh kosong.");
      return;
    }
    setSaving(true);
    try {
      await makeAuthenticatedRequest(api(`/master/tahun/${id}`), {
        method: "PUT",
        body: JSON.stringify({ kode: editKode.trim() }),
      });
      showSuccess?.("Kode tahun ajaran berhasil diubah.");
      setEditingId(null);
      onRefresh?.();
    } catch (err) {
      showError?.(err?.message || "Gagal mengubah kode tahun ajaran.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div
        style={{
          background: "#e7f3ff",
          border: "1px solid #b6d4fe",
          borderRadius: 8,
          padding: "12px 16px",
          marginBottom: 16,
          display: "flex",
          alignItems: "center",
          gap: 12,
          fontSize: 13,
          color: "#084298",
        }}
      >
        <span style={{ fontSize: 18 }}>💡</span>
        <div>
          <b>Auto-Seed Info:</b> Data Tahun Ajaran otomatis dibuat ketika berkas siswa, ijazah, atau SKL diunggah.
          Gunakan tombol <b>Jadikan Aktif</b> untuk menentukan tahun ajaran yang sedang berjalan.
        </div>
      </div>

      <div className="table-responsive">
        <table className="table" style={{ width: "100%", textAlign: "left" }}>
          <thead>
            <tr>
              <th style={{ width: 60 }}>No</th>
              <th>Kode Tahun Ajaran</th>
              <th style={{ width: 140, textAlign: "center" }}>Status</th>
              <th style={{ width: 130, textAlign: "center" }}>Jumlah Kelas</th>
              <th style={{ width: 130, textAlign: "center" }}>Jumlah Siswa</th>
              <th style={{ width: 220, textAlign: "center" }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 24, color: "#666" }}>
                  Memuat data tahun ajaran...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 24, color: "#888" }}>
                  Belum ada data tahun ajaran. Unggah dokumen berkas siswa untuk auto-seed.
                </td>
              </tr>
            ) : (
              data.map((item, idx) => {
                const isEditing = editingId === item.id;
                return (
                  <tr key={item.id}>
                    <td>{idx + 1}</td>
                    <td>
                      {isEditing ? (
                        <input
                          type="text"
                          value={editKode}
                          onChange={(e) => setEditKode(e.target.value)}
                          disabled={saving}
                          style={{
                            padding: "4px 8px",
                            fontSize: 13,
                            borderRadius: 4,
                            border: "1px solid #0d6efd",
                            width: "120px",
                          }}
                        />
                      ) : (
                        <span style={{ fontWeight: 600, fontSize: 14 }}>{item.kode}</span>
                      )}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      {item.is_active ? (
                        <span
                          style={{
                            background: "#d1e7dd",
                            color: "#0f5132",
                            padding: "3px 8px",
                            borderRadius: 12,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          ● Aktif
                        </span>
                      ) : (
                        <span
                          style={{
                            background: "#f8f9fa",
                            color: "#6c757d",
                            padding: "3px 8px",
                            borderRadius: 12,
                            fontSize: 11,
                            fontWeight: 500,
                          }}
                        >
                          Non-Aktif
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: "center", fontWeight: 500 }}>
                      {item.jumlah_kelas || 0}
                    </td>
                    <td style={{ textAlign: "center", fontWeight: 500 }}>
                      {item.jumlah_siswa || 0}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <div
                        style={{
                          display: "flex",
                          gap: 6,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => handleSaveEdit(item.id)}
                              disabled={saving}
                              style={{ padding: "3px 8px", fontSize: 12 }}
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={cancelEdit}
                              disabled={saving}
                              style={{ padding: "3px 8px", fontSize: 12 }}
                            >
                              Batal
                            </button>
                          </>
                        ) : (
                          <>
                            {!item.is_active && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-success"
                                onClick={() => handleSetActive(item.id, item.kode)}
                                disabled={saving}
                                style={{ padding: "3px 8px", fontSize: 12, whiteSpace: "nowrap" }}
                              >
                                Set Active
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => startEdit(item)}
                              disabled={saving}
                              style={{ padding: "3px 8px", fontSize: 12 }}
                            >
                              Edit
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
