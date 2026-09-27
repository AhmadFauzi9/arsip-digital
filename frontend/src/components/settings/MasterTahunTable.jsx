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
      <div className="glass-card bg-blue-50/70 border-blue-200/50 rounded-2xl p-4 mb-6 flex items-center gap-3 text-sm text-blue-900">
        <span className="text-xl">💡</span>
        <div>
          <b>Auto-Seed Info:</b> Data Tahun Ajaran otomatis dibuat ketika berkas siswa, ijazah, atau SKL diunggah.
          Gunakan tombol <b>Jadikan Aktif</b> untuk menentukan tahun ajaran yang sedang berjalan.
        </div>
      </div>

      <div className="glass-card overflow-hidden p-0 rounded-2xl mt-6">
        <div className="table-responsive">
          <table className="table" style={{ width: "100%", textAlign: "left" }}>
            <thead className="bg-slate-50/80 backdrop-blur border-b border-slate-200/60">
              <tr>
                <th className="text-xs uppercase tracking-wider font-bold text-slate-600 py-4" style={{ width: 60, paddingLeft: 20 }}>No</th>
                <th className="text-xs uppercase tracking-wider font-bold text-slate-600 py-4">Kode Tahun Ajaran</th>
                <th className="text-xs uppercase tracking-wider font-bold text-slate-600 py-4" style={{ width: 140, textAlign: "center" }}>Status</th>
                <th className="text-xs uppercase tracking-wider font-bold text-slate-600 py-4" style={{ width: 130, textAlign: "center" }}>Jumlah Kelas</th>
                <th className="text-xs uppercase tracking-wider font-bold text-slate-600 py-4" style={{ width: 130, textAlign: "center" }}>Jumlah Siswa</th>
                <th className="text-xs uppercase tracking-wider font-bold text-slate-600 py-4" style={{ width: 220, textAlign: "center", paddingRight: 20 }}>Aksi</th>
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
                    <tr key={item.id} className="hover:bg-white/50 transition-colors">
                      <td style={{ paddingLeft: 20 }}>{idx + 1}</td>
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
                              borderRadius: 6,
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
                          <span className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-full px-3 py-1 text-xs font-bold">
                            ● Aktif
                          </span>
                        ) : (
                          <span className="inline-block bg-slate-100 text-slate-500 rounded-full px-3 py-1 text-xs font-medium">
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
                      <td style={{ textAlign: "center", paddingRight: 20 }}>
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
                                className="bg-blue-600 text-white rounded-full px-4 py-1.5 text-xs font-bold hover:bg-blue-700 transition-all shadow-sm cursor-pointer"
                                onClick={() => handleSaveEdit(item.id)}
                                disabled={saving}
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                className="bg-slate-200 text-slate-700 rounded-full px-4 py-1.5 text-xs font-semibold hover:bg-slate-300 transition-all shadow-sm cursor-pointer"
                                onClick={cancelEdit}
                                disabled={saving}
                              >
                                Batal
                              </button>
                            </>
                          ) : (
                            <>
                              {!item.is_active && (
                                <button
                                  type="button"
                                  className="bg-[#23225a] text-white rounded-full px-4 py-1.5 text-xs font-bold hover:bg-black transition-all shadow-sm cursor-pointer whitespace-nowrap"
                                  onClick={() => handleSetActive(item.id, item.kode)}
                                  disabled={saving}
                                >
                                  Set Active
                                </button>
                              )}
                              <button
                                type="button"
                                className="bg-white border border-slate-200 text-slate-700 rounded-full px-4 py-1.5 text-xs font-semibold hover:bg-slate-50 transition-all shadow-sm cursor-pointer"
                                onClick={() => startEdit(item)}
                                disabled={saving}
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
    </div>
  );
}
