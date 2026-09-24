// frontend/src/components/settings/MasterKelasTable.jsx
"use client";

import React, { useState } from "react";
import WaliKelasSelector from "./WaliKelasSelector";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function MasterKelasTable({
  data = [],
  tahunList = [],
  loading = false,
  selectedTahun = "",
  selectedTingkat = "",
  onFilterTahunChange,
  onFilterTingkatChange,
  onRefresh,
  showSuccess,
  showError,
}) {
  const [updatingId, setUpdatingId] = useState(null);

  const handleUpdateWali = async (kelasId, guruId) => {
    setUpdatingId(kelasId);
    try {
      await makeAuthenticatedRequest(api(`/master/kelas/${kelasId}/wali`), {
        method: "PUT",
        body: JSON.stringify({ wali_kelas_id: guruId || null }),
      });
      showSuccess?.("Wali kelas berhasil diperbarui.");
      onRefresh?.();
    } catch (err) {
      showError?.(err?.message || "Gagal memperbarui wali kelas.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div>
      {/* FILTER CONTROLS */}
      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: 16,
          background: "#f8f9fa",
          padding: "10px 14px",
          borderRadius: 8,
          border: "1px solid #e9ecef",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: "#495057" }}>
            Tahun Ajaran:
          </label>
          <select
            value={selectedTahun}
            onChange={(e) => onFilterTahunChange?.(e.target.value)}
            style={{
              padding: "6px 12px",
              borderRadius: 6,
              border: "1px solid #ced4da",
              fontSize: 13,
            }}
          >
            <option value="">Semua Tahun Ajaran</option>
            {tahunList.map((t) => (
              <option key={t.id} value={t.id}>
                {t.kode} {t.is_active ? "● (Aktif)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: "#495057" }}>
            Tingkat:
          </label>
          <select
            value={selectedTingkat}
            onChange={(e) => onFilterTingkatChange?.(e.target.value)}
            style={{
              padding: "6px 12px",
              borderRadius: 6,
              border: "1px solid #ced4da",
              fontSize: 13,
            }}
          >
            <option value="">Semua Tingkat</option>
            <option value="7">Kelas 7</option>
            <option value="8">Kelas 8</option>
            <option value="9">Kelas 9</option>
          </select>
        </div>

        <div style={{ marginLeft: "auto", fontSize: 13, color: "#6c757d" }}>
          Total Kelas: <b>{data.length}</b>
        </div>
      </div>

      {/* TABLE */}
      <div className="table-responsive">
        <table className="table" style={{ width: "100%", textAlign: "left" }}>
          <thead>
            <tr>
              <th style={{ width: 50 }}>No</th>
              <th style={{ width: 110 }}>Nama Kelas</th>
              <th style={{ width: 90, textAlign: "center" }}>Tingkat</th>
              <th style={{ width: 140 }}>Tahun Ajaran</th>
              <th style={{ minWidth: 260 }}>Wali Kelas</th>
              <th style={{ width: 120, textAlign: "center" }}>Jumlah Siswa</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 24, color: "#666" }}>
                  Memuat data kelas...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 24, color: "#888" }}>
                  Tidak ada kelas ditemukan untuk filter ini.
                </td>
              </tr>
            ) : (
              data.map((item, idx) => {
                const isUpdating = updatingId === item.id;
                const taKode = item.tahun_ajaran?.kode || "-";
                return (
                  <tr key={item.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: 14,
                          color: "#0d6efd",
                        }}
                      >
                        Kelas {item.nama_kelas}
                      </span>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <span
                        style={{
                          background: "#e9ecef",
                          padding: "2px 8px",
                          borderRadius: 4,
                          fontWeight: 600,
                          fontSize: 12,
                        }}
                      >
                        {item.tingkat}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: 13, color: "#495057" }}>
                        {taKode}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <WaliKelasSelector
                          value={item.wali_kelas_id}
                          onChange={(guruId) => handleUpdateWali(item.id, guruId)}
                          disabled={isUpdating}
                        />
                        {isUpdating && (
                          <span style={{ fontSize: 11, color: "#0d6efd" }}>
                            Menyimpan...
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: "center", fontWeight: 600 }}>
                      {item.jumlah_siswa || 0}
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
