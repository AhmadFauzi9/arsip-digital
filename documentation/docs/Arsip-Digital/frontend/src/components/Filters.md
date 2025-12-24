---
sidebar_position: 50
title: Filter & Sort Tabel Arsip Ijazah
sidebar_label: Filters.jsx
slug: Arsip-Digital/frontend/src/components/Filters
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/components/Filters.jsx`</Highlight>

`Filters.jsx` adalah komponen kontrol **Sort + Filter** untuk tabel Arsip Ijazah.

Komponen ini memanggil util global `filterAndSort`:

- `setSort(field, direction)`
- `setFilter(key, value)`
- `applyFiltersAndSort(data)`

Lalu mengembalikan hasil ke parent melalui callback `onFiltered(...)`.

---

## 🧾 Props

| Prop | Tipe | Fungsi |
|---|---|---|
| `data` | array | dataset mentah dari parent |
| `onFiltered` | function | menerima hasil `applyFiltersAndSort(data)` |
| `itemsPerPage` | number | nilai pilihan per halaman |
| `totalFilteredItems` | number | total item setelah filter |
| `onItemsPerPageChange` | function | mengubah jumlah item per halaman (dipakai `ItemsPerPageSelector`) |

---

## 🧩 Kontrol yang Disediakan

1) **ItemsPerPageSelector** (komponen terpisah)  
2) **Sort**: NamaSiswa, Kelas, TahunLulus  
3) **Filter**:
- Kelas (dropdown, opsi diurutkan A–Z)
- Tahun (dropdown, urut berdasarkan tahun awal dari format `YYYY-YYYY`)
- Keterangan (input text)

---

## ✅ Full Code (Sumber Utuh)

~~~jsx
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
    <div className="container-filters">
      <ItemsPerPageSelector
        itemsPerPage={itemsPerPage}
        totalFilteredItems={totalFilteredItems}
        onItemsPerPageChange={onItemsPerPageChange}
      />

      {/* 2. URUTKAN (Sort Select) */}
      <select id="sortSelect" onChange={handleSort}>
        <option value="">Short</option>
        <option value="NamaSiswa">Nama A → Z</option>
        <option value="Kelas">Kelas A → Z</option>
        <option value="TahunLulus">Tahun Lulus</option>
      </select>

      {/* 3. FILTER KELAS (Menggunakan classOptions yang sudah diurutkan) */}
      <select id="filterKelas" onChange={handleFilterKelas}>
        <option value="">Kelas</option>
        {classOptions.map((k) => (
          <option key={k} value={k}>
            {k}
          </option>
        ))}
      </select>

      {/* 4. FILTER TAHUN (Menggunakan yearOptions yang sudah diurutkan) */}
      <select id="filterTahun" onChange={handleFilterTahun}>
        <option value="">Tahun</option>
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
      />
    </div>
  );
}

~~~
