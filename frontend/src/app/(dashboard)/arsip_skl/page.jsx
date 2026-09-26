// FILE: src/app/skl/page.jsx
"use client";

import React, { useEffect, useState } from "react";
import EditModalSkl from "@/components/arsip_skl/EditModalSKL";
import Pagination from "@/components/Pagination";
import Modal, { safeOpenModal, safeCloseModal } from "@/components/Modal";
import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { applyFiltersAndSort, setFilter, setSort } from "@/utils/filterAndSort";
import ActionButtonsSKL from "@/components/arsip_skl/ActionButtonsSKL";
import Filters from "@/components/Filters";
import ToolbarSKLAction from "@/components/arsip_skl/ToolbarSKLAction";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import Breadcrumb from "@/components/ui/Breadcrumb";

import "@/styles/arsip-ijazah.css";

export default function ListSKLPage() {
  const [data, setData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState([]);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editItems, setEditItems] = useState([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const openModal = (type, message, title = "", onConfirm = null) => {
    setModal({ isOpen: true, type, title, message, onConfirm });
  };
  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));

  const handleValidationError = (message) => {
    safeCloseModal();
    safeOpenModal("error", message, "Validasi Gagal");
  };

  useEffect(() => {
    try {
      if (Modal.initializeHelpers) Modal.initializeHelpers(setModal);
    } catch (e) {
      console.warn("Modal.initializeHelpers not available yet:", e);
    }
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const result = await makeAuthenticatedRequest("/api/skl/list", {
        method: "GET",
      });
      const arr = Array.isArray(result) ? result : result?.data ?? [];
      setData(arr);
    } catch (err) {
      console.error("Gagal fetch SKL:", err);
      safeOpenModal("error", "Gagal memuat data SKL.", "Error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setSort("Kelas", "asc");
    fetchData();

    const handleAutoRefresh = () => {
      console.log("Menerima sinyal refresh otomatis (SKL)...");
      fetchData();
    };
    window.addEventListener("reloadArsipSKL", handleAutoRefresh);

    return () => {
      window.removeEventListener("reloadArsipSKL", handleAutoRefresh);
    };
  }, []);

  useEffect(() => {
    setFiltered(applyFiltersAndSort(data));
  }, [data]);

  useEffect(() => {
    const listener = (e) => {
      const detail = e.detail;
      if (!detail) return;
      const items = Array.isArray(detail) ? detail : [detail];
      setEditItems(items);
      setIsEditOpen(true);
    };
    window.addEventListener("openEditSKL", listener);
    return () => window.removeEventListener("openEditSKL", listener);
  }, []);

  const handleSearch = (e) => {
    setFilter("search", e.target.value);
    setFiltered(applyFiltersAndSort(data));
    setCurrentPage(1);
  };

  const closeEditModal = () => {
    setIsEditOpen(false);
    setEditItems([]);
  };

  const handleItemsPerPageChange = (newVal) => {
    setItemsPerPage(newVal);
    setCurrentPage(1);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    const tableContainer = document.querySelector(".container-ijazah-table");
    if (tableContainer) {
      tableContainer.scrollTop = 0;
    }
  };

  const handleClearSelection = () => setSelectedItems([]);

  const onActionSuccess = async () => {
    await fetchData();
    handleClearSelection();
  };

  const totalItems = filtered.length;
  // Pastikan itemsPerPageToUse valid (minimal 1)
  const itemsPerPageToUse = itemsPerPage > 0 ? itemsPerPage : totalItems;
  const totalPages = Math.ceil(totalItems / itemsPerPageToUse);

  // Reset halaman jika data berubah atau sorting berubah
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    } else if (currentPage === 0 && totalPages > 0) {
      setCurrentPage(1);
    } else if (totalPages === 0) {
      setCurrentPage(1); // Reset ke 1 jika tidak ada data
    }
    // Tambahkan itemsPerPageToUse ke dependency array
  }, [filtered.length, totalPages, itemsPerPageToUse]);

  const startIndex = (currentPage - 1) * itemsPerPageToUse;
  const endIndex = startIndex + itemsPerPageToUse;
  const dataToDisplay = filtered.slice(startIndex, endIndex);

  function renderRows() {
    if (loading)
      return (
        <tr>
          <td colSpan={10}>Memuat data...</td>
        </tr>
      );
    if (!totalItems)
      return (
        <tr>
          <td colSpan={10}>Tidak ada data SKL.</td>
        </tr>
      );

    return dataToDisplay.map((item, index) => {
      const displayIndex = startIndex + index + 1;
      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";
      const ttl = [
        item.TempatLahir,
        item.TanggalLahir ? convertDateToDDMMYYYY(item.TanggalLahir) : "",
      ]
        .filter(Boolean)
        .join(", ");

      return (
        <tr key={item.ID || index} className={rowClass}>
          <td>
            <input
              type="checkbox"
              className="select-item"
              checked={selectedItems.some((s) => s.ID === item.ID)}
              onChange={(e) => {
                if (e.target.checked)
                  setSelectedItems([...selectedItems, item]);
                else
                  setSelectedItems(
                    selectedItems.filter((s) => s.ID !== item.ID)
                  );
              }}
            />
          </td>
          <td style={{ textAlign: "center" }}>{displayIndex}</td>
          <td className="keterangan">{item.NamaSiswa}</td>
          <td>{item.NISN}</td>
          <td style={{ whiteSpace: "nowrap", textAlign: "center" }}>
            {item.Kelas || item.kelas || "-"}
          </td>
          <td style={{ whiteSpace: "nowrap" }}>{ttl}</td>
          <td style={{ whiteSpace: "nowrap" }}>{item.TahunLulus}</td>
          <td className="keterangan">
            <div className="scrollbar-ket">{item.Keterangan || "-"}</div>
          </td>
          <ActionButtonsSKL
            item={item}
            context="archive"
            onActionSuccess={onActionSuccess}
          />
        </tr>
      );
    });
  }

  return (
    <div className="arsip-ijazah-body">
      <div className="container">
        <div className="card-header">
          <img
            src="/icons/certificate-2-black.svg"
            alt="SKL"
            className="icons"
          />
          <div className="title">
            <h1>SKL (Surat Keterangan Lulus)</h1>
            <Breadcrumb />
          </div>
          <div className="title">
            <div className="container-search">
              <input
                type="text"
                id="searchInput"
                placeholder="Cari Nama/NISN/Kelas/TTL/Tahun Lulus..."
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
                  // Jika user pilih "All", sesuaikan itemsPerPage
                  if (itemsPerPage === filtered.length) {
                    setItemsPerPage(newFilteredData.length);
                  }
                }}
                itemsPerPage={itemsPerPage}
                totalFilteredItems={filtered.length}
                onItemsPerPageChange={handleItemsPerPageChange}
              />

              <ToolbarSKLAction
                selectedItems={selectedItems}
                onBulkEdit={(items) => {
                  if (!items.length) {
                    openModal(
                      "info",
                      "Pilih minimal 1 item untuk diedit",
                      "Peringatan"
                    );
                    return;
                  }
                  setEditItems(items);
                  setIsEditOpen(true);
                }}
                onClearSelection={handleClearSelection}
                onActionSuccess={onActionSuccess}
                onOpenModal={openModal}
              />
            </div>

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
                    <th>Keterangan</th>
                    <th colSpan={3}>Aksi</th>
                  </tr>
                </thead>
                <tbody id="tbody">{renderRows()}</tbody>
              </table>
            </div>

            <Pagination
              totalItems={totalItems}
              itemsPerPage={itemsPerPageToUse}
              currentPage={currentPage}
              onPageChange={handlePageChange}
            />
          </div>
        </div>
      </div>

      <EditModalSkl
        isOpen={isEditOpen}
        onClose={closeEditModal}
        items={editItems}
        onRefresh={onActionSuccess}
        onError={handleValidationError}
      />

      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={closeModal}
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
