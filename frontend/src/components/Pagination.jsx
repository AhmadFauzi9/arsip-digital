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
    <nav className="pagination-controls flex flex-col items-center sm:items-end">
      <ul className="flex items-center gap-1 sm:gap-1.5 list-none p-0 m-0">
        {/* Tombol Ke Halaman Awal (<<) */}
        <li>
          <button
            onClick={() => onPageChange(1)}
            disabled={!showDoubleArrowStart}
            className="btn-pagination nav-arrow min-w-[28px] h-7 px-1.5 flex items-center justify-center rounded-lg text-xs font-medium border transition-all duration-150 active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed disabled:active:scale-100 disabled:bg-white/80 disabled:border-slate-300/80 disabled:text-slate-400 disabled:hover:bg-white/80 disabled:hover:text-slate-400 disabled:hover:border-slate-300/80 disabled:hover:scale-100 disabled:hover:shadow-none bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-violet-100/80 hover:border-violet-400 hover:text-violet-700 hover:font-semibold hover:shadow-sm hover:scale-105"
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
            className="btn-pagination nav-arrow min-w-[28px] h-7 px-1.5 flex items-center justify-center rounded-lg text-xs font-medium border transition-all duration-150 active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed disabled:active:scale-100 disabled:bg-white/80 disabled:border-slate-300/80 disabled:text-slate-400 disabled:hover:bg-white/80 disabled:hover:text-slate-400 disabled:hover:border-slate-300/80 disabled:hover:scale-100 disabled:hover:shadow-none bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-violet-100/80 hover:border-violet-400 hover:text-violet-700 hover:font-semibold hover:shadow-sm hover:scale-105"
            aria-label="Halaman Sebelumnya"
          >
            &#8249;
          </button>
        </li>

        {/* Nomor Halaman Utama */}
        {pageNumbers.map((number) => {
          const isActive = currentPage === number;
          return (
            <li key={number}>
              <button
                onClick={() => onPageChange(number)}
                className={`btn-pagination min-w-[28px] h-7 px-2 flex items-center justify-center rounded-lg text-xs transition-all duration-150 active:scale-95 ${
                  isActive
                    ? "active bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold shadow-sm border border-violet-600/30"
                    : "bg-slate-50 border border-slate-200/80 text-slate-600 font-medium hover:bg-violet-100/80 hover:border-violet-400 hover:text-violet-700 hover:font-semibold hover:shadow-sm hover:scale-105"
                }`}
                aria-current={isActive ? "page" : undefined}
              >
                {number}
              </button>
            </li>
          );
        })}

        {/* Tombol Selanjutnya (>) */}
        <li>
          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="btn-pagination nav-arrow min-w-[28px] h-7 px-1.5 flex items-center justify-center rounded-lg text-xs font-medium border transition-all duration-150 active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed disabled:active:scale-100 disabled:bg-white/80 disabled:border-slate-300/80 disabled:text-slate-400 disabled:hover:bg-white/80 disabled:hover:text-slate-400 disabled:hover:border-slate-300/80 disabled:hover:scale-100 disabled:hover:shadow-none bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-violet-100/80 hover:border-violet-400 hover:text-violet-700 hover:font-semibold hover:shadow-sm hover:scale-105"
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
            className="btn-pagination nav-arrow min-w-[28px] h-7 px-1.5 flex items-center justify-center rounded-lg text-xs font-medium border transition-all duration-150 active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed disabled:active:scale-100 disabled:bg-white/80 disabled:border-slate-300/80 disabled:text-slate-400 disabled:hover:bg-white/80 disabled:hover:text-slate-400 disabled:hover:border-slate-300/80 disabled:hover:scale-100 disabled:hover:shadow-none bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-violet-100/80 hover:border-violet-400 hover:text-violet-700 hover:font-semibold hover:shadow-sm hover:scale-105"
            aria-label="Halaman Terakhir"
          >
            &raquo;
          </button>
        </li>
      </ul>
      <div className="pagination-info text-xs text-slate-500 font-normal mt-1.5 text-center sm:text-right">
        Halaman {currentPage} dari {totalPages} ({totalItems} total data)
      </div>
    </nav>
  );
}
