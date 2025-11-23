// src/components/FilterLog.jsx
"use client";

import React, { useMemo } from "react";
import "@/styles/arsip-ijazah.css";

/**
 * FilterLog.jsx
 * --------------------------------------------
 * Tampilan dan urutan identik seperti di log-batch-skl/page.jsx.
 * Opsi tahun, bulan, dan tanggal otomatis diambil dari data log.
 * Struktur bersih dan modular seperti Filters.jsx.
 */
export default function FilterLog({
  data = [],
  filter = {},
  onFilterChange = () => {},
}) {
  // === Generate opsi filter dari data yang ada ===
  const { years, months, dates } = useMemo(() => {
    const ys = new Set();
    const ms = new Set();
    const ds = new Set();

    data.forEach((item) => {
      const t =
        item.StartTime || item.start_time || item.CreatedAt || item.created_at;
      if (!t) return;
      const dt = new Date(t);
      if (isNaN(dt)) return;
      ys.add(dt.getFullYear());
      ms.add(dt.getMonth() + 1);
      ds.add(dt.getDate());
    });

    return {
      years: [...ys].sort((a, b) => b - a),
      months: [...ms].sort((a, b) => a - b),
      dates: [...ds].sort((a, b) => a - b),
    };
  }, [data]);

  return (
    <>
      {/* === SORT === */}
      <select
        value={filter.sortBy || ""}
        onChange={(e) => onFilterChange("sortBy", e.target.value)}
      >
        <option value="">Short</option>
        <option value="NamaFileGagalAsc">Nama File A → Z</option>
        <option value="NamaFileGagalDesc">Nama File Z → A</option>
        <option value="StartTimeAsc">Tanggal Upload ↑</option>
        <option value="StartTimeDesc">Tanggal Upload ↓</option>
      </select>

      {/* === TANGGAL === */}
      <select
        value={filter.tanggal || ""}
        onChange={(e) => onFilterChange("tanggal", e.target.value)}
      >
        <option value="">Tanggal</option>
        {dates.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>

      {/* === BULAN === */}
      <select
        value={filter.bulan || ""}
        onChange={(e) => onFilterChange("bulan", e.target.value)}
      >
        <option value="">Bulan</option>
        {months.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>

      {/* === TAHUN === */}
      <select
        value={filter.tahun || ""}
        onChange={(e) => onFilterChange("tahun", e.target.value)}
      >
        <option value="">Tahun</option>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>

      {/* === FILTER ALASAN === */}
      <input
        id="filterKeterangan"
        type="text"
        placeholder="Filter Alasan..."
        value={filter.alasan || ""}
        onChange={(e) => onFilterChange("alasan", e.target.value)}
      />
    </>
  );
}
