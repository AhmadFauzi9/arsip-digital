// src/app/trash-ijazah/page.jsx
"use client";

import { useEffect, useState } from "react";
import Pagination from "@/components/Pagination";
import Modal, { buatPesanModal } from "@/components/Modal";
import Filters from "@/components/Filters";
import ActionButtons from "@/components/arsip_ijazah/ActionButtons";
import ToolbarTrashActions from "@/components/trash_ijazah/ToolbarTrashActions";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { applyFiltersAndSort, setFilter, setSort } from "@/utils/filterAndSort";
import { convertDateToDDMMYYYY } from "@/utils/formatter";

import "@/styles/arsip-ijazah.css";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

const ITEMS_PER_PAGE = 10;

export default function TrashIjazahPage() {
  const [data, setData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState([]);

  const [currentPage, setCurrentPage] = useState(1);

  const [modal, setModal] = useState({
    isOpen: false,
    type: "confirm",
    title: "Konfirmasi",
    message: "",
    onConfirm: null,
  });

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // === FUNGSI HELPER MODAL ===
  function showLoading(message = "Memproses...") {
    setModal({
      isOpen: true,
      type: "loading",
      title: "Mohon Tunggu",
      message: message,
      onConfirm: null,
    });
  }

  function hideModal() {
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));
  }

  // Fungsi ini tidak lagi digunakan oleh action buttons,
  // tetapi mungkin digunakan oleh Filter
  function openConfirm(message, onConfirm) {
    setModal({
      isOpen: true,
      type: "confirm",
      title: "Konfirmasi",
      message,
      onConfirm,
    });
  }

  const handlePageChange = (page) => {
    setCurrentPage(page);
    const tableContainer = document.querySelector(".container-ijazah-table");
    if (tableContainer) {
      tableContainer.scrollTop = 0;
    }
  };

  // ==========================================

  useEffect(() => {
    const saved = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(saved);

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

  // === LOGIKA PAGINATION & PEMOTONGAN DATA ===
  const totalItems = filtered.length;
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    } else if (totalPages === 0) {
      setCurrentPage(1);
    }
  }, [filtered.length, totalPages]);

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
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

      // *** LOGIKA BARU UNTUK CLASS BARIS ***
      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";
      // *************************************

      const ttl = [item.TempatLahir, convertDateToDDMMYYYY(item.TanggalLahir)]
        .filter(Boolean)
        .join(", ");

      return (
        <tr key={item.ID} className={rowClass}>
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
          <td style={{ whiteSpace: "nowrap" }}>{item.Kelas}</td>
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
    <div className="trash-ijazah-body">
      <div className="container">
        <div className="card-header">
          <img src="/icons/trash-black.svg" alt="Trash" className="icons" />
          <div className="title">
            <h1>Trash Arsip Ijazah</h1>
          </div>
          <div className="title">
            <div className="container-search">
              <input
                id="searchInput"
                type="text"
                placeholder="Cari Nama/NISN/Kelas/TTL/Tahun Lulus/No Ijazah..."
                onChange={handleSearch}
              />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="container-table">
            <div className="filters">
              <Filters
                data={data}
                onFiltered={(newFilteredData) => {
                  setFiltered(newFilteredData);
                  setCurrentPage(1);
                }}
              />
              <ToolbarTrashActions
                selectedItems={selectedItems}
                onClearSelection={() => setSelectedItems([])}
                // Meneruskan fungsi async untuk refresh data
                onActionSuccess={async () => {
                  await fetchData();
                }}
              />
            </div>

            <div className="container-ijazah-table">
              <table className="ijazah-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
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
                              dataToDisplay.map((d) => d.ID)
                            );
                            setSelectedItems(
                              selectedItems.filter(
                                (s) => !itemsToRemoveIds.has(s.ID)
                              )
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
                <tbody>{renderRows()}</tbody>
              </table>
            </div>

            <Pagination
              totalItems={totalItems}
              itemsPerPage={ITEMS_PER_PAGE}
              currentPage={currentPage}
              onPageChange={handlePageChange}
            />
          </div>
        </div>
      </div>

      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={hideModal}
        onConfirm={
          modal.type === "confirm"
            ? async () => {
                if (modal.onConfirm) {
                  await modal.onConfirm();
                }
              }
            : undefined
        }
      />
    </div>
  );
}
