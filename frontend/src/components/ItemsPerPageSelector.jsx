// FILE: src/components/ItemsPerPageSelector.jsx

"use client";
import React from "react";

// Opsi jumlah item per halaman, termasuk 'All'
const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100, "All"];

/**
 * Komponen Selector untuk memilih jumlah item per halaman.
 * @param {object} props
 * @param {number|'All'} props.itemsPerPage - Nilai item per halaman saat ini (bisa berupa angka atau string 'All').
 * @param {number} props.totalFilteredItems - Jumlah total item yang sudah difilter/dicari.
 * @param {function} props.onItemsPerPageChange - Handler saat nilai berubah.
 */
export default function ItemsPerPageSelector({
  itemsPerPage,
  totalFilteredItems,
  onItemsPerPageChange,
}) {
  // Tentukan nilai yang akan ditampilkan di select. Jika itemsPerPage sama dengan total, tampilkan 'All'.
  const displayValue =
    itemsPerPage === totalFilteredItems ? "All" : itemsPerPage;

  const handleChange = (e) => {
    const value = e.target.value;
    const newItemsPerPage =
      value === "All" ? totalFilteredItems : Number(value);

    // Panggil handler dari parent dengan nilai baru yang sudah diconvert ke number atau totalFilteredItems
    onItemsPerPageChange(newItemsPerPage);
  };

  return (
    <select
      value={displayValue}
      onChange={handleChange}
      className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200/80 rounded-lg text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 transition-all cursor-pointer shadow-sm hover:bg-slate-100/70"
    >
      {ITEMS_PER_PAGE_OPTIONS.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}
