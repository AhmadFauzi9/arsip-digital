// frontend/src/components/MasterTahunDropdown.jsx
"use client";

import React, { useState, useEffect } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function MasterTahunDropdown({
  value = "",
  onChange,
  placeholder = "-- Pilih atau Ketik Tahun Ajaran --",
  disabled = false,
  style = {},
  className = "",
  id,
}) {
  const [tahunList, setTahunList] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function fetchTahun() {
      setLoading(true);
      try {
        const res = await makeAuthenticatedRequest(api("/master/tahun"), {
          method: "GET",
        });
        const data = Array.isArray(res)
          ? res
          : Array.isArray(res?.data)
            ? res.data
            : [];
        if (isMounted) {
          setTahunList(data);
        }
      } catch (err) {
        console.warn("Gagal memuat master tahun:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchTahun();
    return () => {
      isMounted = false;
    };
  }, []);

  const uniqueCodes = Array.from(
    new Set(tahunList.map((t) => t.kode || t.nama_tahun).filter(Boolean))
  ).sort().reverse();

  return (
    <div style={{ position: "relative", width: "100%", ...style }}>
      <input
        type="text"
        id={id}
        list="master-tahun-datalist"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={loading ? "Memuat tahun ajaran..." : placeholder}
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
      <datalist id="master-tahun-datalist">
        {uniqueCodes.map((kode) => (
          <option key={kode} value={kode}>
            {kode}
          </option>
        ))}
      </datalist>
    </div>
  );
}
