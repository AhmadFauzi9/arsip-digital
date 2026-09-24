// frontend/src/components/MasterKelasDropdown.jsx
"use client";

import React, { useState, useEffect } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function MasterKelasDropdown({
  value = "",
  onChange,
  placeholder = "-- Pilih atau Ketik Kelas --",
  disabled = false,
  style = {},
  className = "",
  id,
}) {
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function fetchKelas() {
      setLoading(true);
      try {
        const res = await makeAuthenticatedRequest(api("/master/kelas"), {
          method: "GET",
        });
        const data = Array.isArray(res)
          ? res
          : Array.isArray(res?.data)
            ? res.data
            : [];
        if (isMounted) {
          setKelasList(data);
        }
      } catch (err) {
        console.warn("Gagal memuat master kelas:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchKelas();
    return () => {
      isMounted = false;
    };
  }, []);

  // Format list kelas unik untuk datalist atau options
  const uniqueClassNames = Array.from(
    new Set(kelasList.map((k) => k.nama_kelas).filter(Boolean))
  ).sort();

  return (
    <div style={{ position: "relative", width: "100%", ...style }}>
      <input
        type="text"
        id={id}
        list="master-kelas-datalist"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={loading ? "Memuat kelas..." : placeholder}
        disabled={disabled || loading}
        className={className}
        style={{
          width: "100%",
          padding: "8px 12px",
          borderRadius: "6px",
          border: "1px solid #ccc",
          fontSize: "14px",
          boxSizing: "border-box",
        }}
      />
      <datalist id="master-kelas-datalist">
        {uniqueClassNames.map((nama) => {
          const detail = kelasList.find((k) => k.nama_kelas === nama);
          const ta = detail?.tahun_ajaran?.kode ? ` (${detail.tahun_ajaran.kode})` : "";
          const wali = detail?.wali_kelas?.nama_lengkap ? ` - Wali: ${detail.wali_kelas.nama_lengkap}` : "";
          return (
            <option key={nama} value={nama}>
              {nama}{ta}{wali}
            </option>
          );
        })}
      </datalist>
    </div>
  );
}
