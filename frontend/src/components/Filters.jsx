// FILE: src/components/Filters.jsx (VERSI DIPERBAIKI DENGAN PENGURUTAN)

"use client";

import React from "react";
import { setFilter, setSort, applyFiltersAndSort } from "@/utils/filterAndSort";
import ItemsPerPageSelector from "./ItemsPerPageSelector";

export default function Filters({
  data,
  onFiltered,
  itemsPerPage,
  totalFilteredItems,
  onItemsPerPageChange,
}) {
  const handleSort = (e) => {
    const val = e.target.value;
    if (val === "NamaSiswa") setSort("NamaSiswa", "asc");
    else if (val === "Kelas") setSort("Kelas", "asc");
    else if (val === "TahunLulus") setSort("TahunLulus", "asc");
    else setSort(null);
    onFiltered(applyFiltersAndSort(data));
  };

  const handleFilterKelas = (e) => {
    setFilter("kelas", e.target.value);
    onFiltered(applyFiltersAndSort(data));
  };

  const handleFilterTahun = (e) => {
    setFilter("tahun", e.target.value);
    onFiltered(applyFiltersAndSort(data));
  };

  const handleFilterKet = (e) => {
    setFilter("keterangan", e.target.value);
    onFiltered(applyFiltersAndSort(data));
  };

  // --- LOGIKA PEMBUATAN DAN PENGURUTAN OPSI FILTER ---

  // Opsi Kelas (diurutkan A-Z)
  const classOptions = [
    ...new Set(data.map((d) => d.Kelas || d.kelas).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b));

  // Opsi Tahun Lulus (diurutkan dari terkecil ke terbesar)
  const yearOptions = [
    ...new Set(
      data.map((d) => d.TahunLulus || d.tahun_kelulusan).filter(Boolean)
    ),
  ]
    // Menggunakan regex untuk mengekstrak tahun awal (misal 2024 dari 2024-2025) untuk pengurutan
    .sort((a, b) => {
      const yearA = parseInt(a.match(/^\d{4}/)?.[0] || "0");
      const yearB = parseInt(b.match(/^\d{4}/)?.[0] || "0");
      return yearA - yearB;
    });

  // --- AKHIR LOGIKA PEMBUATAN DAN PENGURUTAN OPSI FILTER ---

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0">
      <ItemsPerPageSelector
        itemsPerPage={itemsPerPage}
        totalFilteredItems={totalFilteredItems}
        onItemsPerPageChange={onItemsPerPageChange}
      />

      {/* 2. URUTKAN (Sort Select) */}
      <select
        id="sortSelect"
        onChange={handleSort}
        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200/80 rounded-lg text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 transition-all cursor-pointer shadow-sm hover:bg-slate-100/70"
      >
        <option value="">Urutkan</option>
        <option value="NamaSiswa">Nama A → Z</option>
        <option value="Kelas">Kelas A → Z</option>
        <option value="TahunLulus">Tahun Lulus</option>
      </select>

      {/* 3. FILTER KELAS (Menggunakan classOptions yang sudah diurutkan) */}
      <select
        id="filterKelas"
        onChange={handleFilterKelas}
        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200/80 rounded-lg text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 transition-all cursor-pointer shadow-sm hover:bg-slate-100/70"
      >
        <option value="">Semua Kelas</option>
        {classOptions.map((k) => (
          <option key={k} value={k}>
            {k}
          </option>
        ))}
      </select>

      {/* 4. FILTER TAHUN (Menggunakan yearOptions yang sudah diurutkan) */}
      <select
        id="filterTahun"
        onChange={handleFilterTahun}
        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200/80 rounded-lg text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 transition-all cursor-pointer shadow-sm hover:bg-slate-100/70"
      >
        <option value="">Semua Tahun</option>
        {yearOptions.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>

      {/* 5. FILTER KETERANGAN */}
      <input
        id="filterKeterangan"
        type="text"
        placeholder="Filter keterangan..."
        onChange={handleFilterKet}
        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200/80 rounded-lg text-slate-700 placeholder-slate-400 outline-none focus:bg-white focus:border-violet-400 focus:ring-2 focus:ring-violet-100 transition-all shadow-sm w-28 sm:w-36 md:w-44 min-w-[110px] max-w-[170px]"
      />
    </div>
  );
}
