// src/app/trash-ijazah/page.jsx
"use client";

import { useEffect, useState } from "react";
import Pagination from "@/components/Pagination";
import Modal, { safeOpenModal, safeCloseModal, buatPesanModal } from "@/components/Modal";
import Filters from "@/components/Filters";
import ActionButtons from "@/components/arsip_ijazah/ActionButtons";
import ToolbarTrashActions from "@/components/trash_ijazah/ToolbarTrashActions";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import { applyFiltersAndSort, setFilter, setSort } from "@/utils/filterAndSort";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Icon from "@/components/ui/Icon";

import "@/styles/arsip-ijazah.css";

export default function TrashIjazahPage() {
  const [data, setData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [modal, setModal] = useState({
    isOpen: false,
    type: "confirm",
    title: "Konfirmasi",
    message: "",
    onConfirm: null,
  });

  function hideModal() {
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));
  }

  const handlePageChange = (page) => {
    setCurrentPage(page);
    const tableContainer = document.querySelector(".container-ijazah-table");
    if (tableContainer) {
      tableContainer.scrollTop = 0;
    }
  };

  useEffect(() => {
    try {
      if (Modal.initializeHelpers) {
        Modal.initializeHelpers(setModal);
      }
    } catch (e) {
      console.warn("Gagal inisialisasi helper modal:", e);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const result = await makeAuthenticatedRequest(api("/ijazah/trash"), {
        method: "GET",
      });
      const arr = Array.isArray(result) ? result : result?.data ?? [];
      setData(arr);
      setFiltered(applyFiltersAndSort(arr));
    } catch (err) {
      console.error("Gagal fetch trash:", err);
      setData([]);
      setFiltered([]);
    } finally {
      setLoading(false);
      setSelectedItems([]);
    }
  }

  const handleSearch = (e) => {
    setFilter("search", e.target.value);
    setFiltered(applyFiltersAndSort(data));
    setCurrentPage(1);
  };

  const handleItemsPerPageChange = (newVal) => {
    const total = filtered.length;
    let val = newVal;
    if (newVal === -1 || newVal === 0 || newVal === "all") {
      val = total || 1;
    } else {
      val = Number(newVal) || 10;
    }
    setItemsPerPage(val);
    setCurrentPage(1);
  };

  // === LOGIKA PAGINATION & PEMOTONGAN DATA ===
  const itemsPerPageToUse =
    itemsPerPage === 0 || itemsPerPage === -1
      ? filtered.length || 1
      : Number(itemsPerPage) || 10;
  const totalItems = filtered.length;
  const totalPages = Math.ceil(totalItems / itemsPerPageToUse);

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    } else if (currentPage === 0 && totalPages > 0) {
      setCurrentPage(1);
    } else if (totalPages === 0) {
      setCurrentPage(1);
    }
  }, [filtered.length, totalPages, itemsPerPageToUse]);

  const startIndex = (currentPage - 1) * itemsPerPageToUse;
  const endIndex = startIndex + itemsPerPageToUse;
  const dataToDisplay = filtered.slice(startIndex, endIndex);

  function renderRows() {
    if (loading) {
      return (
        <tr>
          <td colSpan={11}>Memuat data...</td>
        </tr>
      );
    }
    if (!totalItems) {
      return (
        <tr>
          <td colSpan={11}>Tidak ada data di sampah.</td>
        </tr>
      );
    }

    return dataToDisplay.map((item, index) => {
      const displayIndex = startIndex + index + 1;

      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";

      const ttl = [item.TempatLahir, convertDateToDDMMYYYY(item.TanggalLahir)]
        .filter(Boolean)
        .join(", ");

      return (
        <tr key={`trash-ijazah-${item.ID ?? item.id ?? "row"}-${index}`} className={rowClass}>
          <td>
            <input
              type="checkbox"
              className="select-item"
              checked={selectedItems.some((s) => s.ID === item.ID)}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedItems([...selectedItems, item]);
                } else {
                  setSelectedItems(
                    selectedItems.filter((s) => s.ID !== item.ID)
                  );
                }
              }}
            />
          </td>
          <td style={{ textAlign: "center" }}>{displayIndex}</td>
          <td className="keterangan">{item.NamaSiswa}</td>
          <td>{item.NISN}</td>
          <td style={{ whiteSpace: "nowrap" }}>{item.Kelas || item.kelas || "-"}</td>
          <td style={{ whiteSpace: "nowrap" }}>{ttl}</td>
          <td style={{ whiteSpace: "nowrap" }}>{item.TahunLulus}</td>
          <td>{item.NoIjazah}</td>
          <td>{item.NoKeputusan}</td>
          <td className="keterangan">
            <div className="scrollbar-ket">{item.Keterangan || "-"}</div>
          </td>
          <ActionButtons
            item={item}
            context="trash"
            // Meneruskan fungsi async untuk refresh data
            onActionSuccess={async () => {
              await fetchData();
            }}
          />
        </tr>
      );
    });
  }

  return (
    <div className="w-full space-y-6">
      {/* HEADER */}
      <div className="glass-card bg-white/85 backdrop-blur-xl rounded-2xl p-4 sm:px-6 sm:py-4 shadow-[0_8px_32px_rgba(0,0,0,0.06)] border border-white/60 flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20 flex-shrink-0">
            <Icon
              src="/icons/trash-white.svg"
              alt="Trash"
              className="w-5 h-5 text-white"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-800">Trash Arsip Ijazah</h1>
            <Breadcrumb />
          </div>
        </div>
        <div className="w-full sm:w-auto flex-1 max-w-sm sm:max-w-xs">
          <input
            type="text"
            id="searchInput"
            className="w-full box-border px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 placeholder-slate-400 focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all shadow-sm"
            placeholder="Cari Nama / NISN / Kelas / TTL / No Ijazah..."
            onChange={handleSearch}
          />
        </div>
      </div>

      {/* MAIN CARD: FILTER TOOLBAR & TABEL */}
      <div className="glass-card bg-white/90 backdrop-blur-xl rounded-2xl p-5 md:p-6 border border-white/60 shadow-sm">
        {/* BARIS FILTER & AKSI */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 w-full mb-4">
          <Filters
            data={data}
            onFiltered={(newFilteredData) => {
              setFiltered(newFilteredData);
              setCurrentPage(1);
              if (itemsPerPage === filtered.length) {
                setItemsPerPage(newFilteredData.length);
              }
            }}
            itemsPerPage={itemsPerPage}
            totalFilteredItems={filtered.length}
            onItemsPerPageChange={handleItemsPerPageChange}
          />
          <ToolbarTrashActions
            selectedItems={selectedItems}
            onClearSelection={() => setSelectedItems([])}
            onActionSuccess={async () => {
              await fetchData();
            }}
          />
        </div>

        {/* CONTAINER TABEL */}
        <div className="container-table">
          <div className="container-ijazah-table">
            <table className="ijazah-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      id="selectAll"
                      checked={
                        selectedItems.length > 0 &&
                        dataToDisplay.length > 0 &&
                        dataToDisplay.every((d) =>
                          selectedItems.some((s) => s.ID === d.ID)
                        )
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          const itemsToAdd = dataToDisplay.filter(
                            (d) => !selectedItems.some((s) => s.ID === d.ID)
                          );
                          setSelectedItems([...selectedItems, ...itemsToAdd]);
                        } else {
                          const itemsToRemoveIds = new Set(
                            dataToDisplay.map((d) => d.ID),
                          );
                          setSelectedItems(
                            selectedItems.filter(
                              (s) => !itemsToRemoveIds.has(s.ID),
                            ),
                          );
                        }
                      }}
                    />
                  </th>
                  <th>No</th>
                  <th>Nama</th>
                  <th>NISN</th>
                  <th>Kelas</th>
                  <th>TTL</th>
                  <th>Tahun Lulus</th>
                  <th>No Ijazah</th>
                  <th>No Keputusan</th>
                  <th>Keterangan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody id="tbody">{renderRows()}</tbody>
            </table>
          </div>
        </div>

        {/* PAGINATION */}
        <div className="mt-4 flex justify-center sm:justify-start">
          <Pagination
            totalItems={totalItems}
            itemsPerPage={itemsPerPageToUse}
            currentPage={currentPage}
            onPageChange={handlePageChange}
          />
        </div>
      </div>

      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={hideModal}
        onConfirm={async () => {
          try {
            if (modal.onConfirm) await modal.onConfirm();
          } catch (error) {
            console.error("Error during modal confirmation:", error);
          }
        }}
      />
    </div>
  );
}
