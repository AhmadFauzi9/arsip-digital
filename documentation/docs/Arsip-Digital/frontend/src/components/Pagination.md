---
sidebar_position: 53
title: Komponen Pagination Tabel
sidebar_label: Pagination.jsx
slug: Arsip-Digital/frontend/src/components/Pagination
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/components/Pagination.jsx`</Highlight>

`Pagination.jsx` adalah komponen reusable untuk navigasi halaman pada tabel.

Fitur:
- tidak tampil jika `totalItems <= itemsPerPage`
- menampilkan maksimal **5 tombol nomor** (windowed pagination)
- tombol `«`, `‹`, `›`, `»`
- info: `Halaman X dari Y (Z total data)`

---

## 🧾 Props

| Prop | Tipe | Fungsi |
|---|---|---|
| `totalItems` | number | total item (setelah filter) |
| `itemsPerPage` | number | item per halaman |
| `currentPage` | number | halaman aktif |
| `onPageChange` | function | ubah halaman |

---

## ✅ Full Code (Sumber Utuh)

~~~jsx
// src/components/Pagination.jsx
import React from "react";

import "@/styles/components/pagination.css"; // Impor CSS baru

/**
 * Komponen reusable untuk kontrol pagination
 * @param {number} totalItems - Jumlah total item yang ada (setelah filter)
 * @param {number} itemsPerPage - Jumlah item per halaman
 * @param {number} currentPage - Halaman yang sedang aktif
 * @param {function} onPageChange - Callback ketika halaman berubah
 */
export default function Pagination({
  totalItems,
  itemsPerPage,
  currentPage,
  onPageChange,
}) {
  const totalPages = Math.ceil(totalItems / itemsPerPage);

  // Tidak perlu pagination jika total item <= itemsPerPage
  if (totalItems <= itemsPerPage) return null;

  // Logika Tombol Tampilan Tengah (maksimal 5 tombol, termasuk tombol tepi jika ada)
  const pageNumbers = [];
  const maxButtons = 5;
  let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2));
  let endPage = Math.min(totalPages, currentPage + Math.floor(maxButtons / 2));

  // Penyesuaian agar selalu menampilkan 5 tombol jika totalPages >= 5
  if (endPage - startPage + 1 < maxButtons) {
    if (currentPage <= Math.floor(maxButtons / 2) + 1) {
      // Jika di halaman awal, dorong endPage ke kanan
      endPage = Math.min(totalPages, maxButtons);
    } else if (currentPage >= totalPages - Math.floor(maxButtons / 2)) {
      // Jika di halaman akhir, dorong startPage ke kiri
      startPage = Math.max(1, totalPages - maxButtons + 1);
    }
  }

  // Final check untuk memastikan tepat 5 tombol di tengah jika totalPages >= 5
  if (totalPages > maxButtons) {
    if (endPage - startPage + 1 < maxButtons) {
      if (startPage === 1) endPage = maxButtons;
      if (endPage === totalPages) startPage = totalPages - maxButtons + 1;
    }
  }

  for (let i = startPage; i <= endPage; i++) {
    pageNumbers.push(i);
  }

  // Logika tampilan tombol navigasi tepi (<< dan >>)
  const showDoubleArrowStart = currentPage !== 1;
  const showDoubleArrowEnd = currentPage !== totalPages;

  return (
    <nav className="pagination-controls">
      <ul>
        {/* Tombol Ke Halaman Awal (<<) */}
        <li>
          <button
            onClick={() => onPageChange(1)}
            disabled={!showDoubleArrowStart}
            className="btn-pagination nav-arrow"
            aria-label="Halaman Pertama"
          >
            &laquo;
          </button>
        </li>

        {/* Tombol Sebelumnya (<) */}
        <li>
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="btn-pagination nav-arrow"
            aria-label="Halaman Sebelumnya"
          >
            &#8249;
          </button>
        </li>

        {/* Nomor Halaman Utama */}
        {pageNumbers.map((number) => (
          <li key={number}>
            <button
              onClick={() => onPageChange(number)}
              className={`btn-pagination ${
                currentPage === number ? "active" : ""
              }`}
              aria-current={currentPage === number ? "page" : undefined}
            >
              {number}
            </button>
          </li>
        ))}

        {/* Tombol Selanjutnya (>) */}
        <li>
          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="btn-pagination nav-arrow"
            aria-label="Halaman Selanjutnya"
          >
            &#8250;
          </button>
        </li>

        {/* Tombol Ke Halaman Akhir (>>) */}
        <li>
          <button
            onClick={() => onPageChange(totalPages)}
            disabled={!showDoubleArrowEnd}
            className="btn-pagination nav-arrow"
            aria-label="Halaman Terakhir"
          >
            &raquo;
          </button>
        </li>
      </ul>
      <div className="pagination-info">
        Halaman {currentPage} dari {totalPages} ({totalItems} total data)
      </div>
    </nav>
  );
}

~~~
