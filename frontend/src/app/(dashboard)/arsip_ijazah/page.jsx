// src/app/arsip-ijazah/page.jsx
"use client";

import { useEffect, useState } from "react";
import EditModal from "@/components/arsip_ijazah/EditModal";
import Modal, { safeOpenModal, safeCloseModal } from "@/components/Modal";
import Pagination from "@/components/Pagination";
import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { api } from "@/utils/config";
import { applyFiltersAndSort, setFilter, setSort } from "@/utils/filterAndSort";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import ActionButtons from "@/components/arsip_ijazah/ActionButtons";
import Filters from "@/components/Filters";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ToolbarActions from "@/components/arsip_ijazah/ToolbarIjazahActions";
import {
  UploadBatchIjazahModal,
  UploadSatuanIjazahModal,
} from "@/components/arsip_ijazah/uploadIjazahFormModal";

import "@/styles/arsip-ijazah.css";
import "@/styles/style.css";

export default function ArsipIjazahPage() {
  const [data, setData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState([]);

  // modal upload (single & batch) - dibuka dari toolbar, sama seperti pola berkas_siswa
  const [isUploadSingleOpen, setIsUploadSingleOpen] = useState(false);
  const [isUploadBatchOpen, setIsUploadBatchOpen] = useState(false);

  // modal state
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

  // === FUNGSI HELPER MODAL LOKAL ===
  const openModal = (type, message, title = "", onConfirm = null) => {
    setModal({ isOpen: true, type, title, message, onConfirm });
  };
  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));

  const handleValidationError = (message) => {
    safeCloseModal();
    const displayMessage = message;
    safeOpenModal("error", displayMessage, "Validasi Gagal");
  };

  useEffect(() => {
    try {
      if (Modal.initializeHelpers) Modal.initializeHelpers(setModal);
    } catch (e) {
      console.warn("Modal.initializeHelpers not available yet:", e);
    }
  }, []);

  // === Fungsi fetchData Global ===
  async function fetchData() {
    setLoading(true);
    try {
      const result = await makeAuthenticatedRequest(api("/ijazah/list"), {
        method: "GET",
      });
      const arr = Array.isArray(result) ? result : (result?.data ?? []);
      setData(arr);
    } catch (err) {
      console.error("Gagal fetch arsip ijazah:", err);
      safeOpenModal(
        "error",
        err?.message || "Gagal memuat data arsip.",
        "Peringatan",
      );
    } finally {
      setLoading(false);
    }
  }

  const handleUploadSingleSuccess = async () => {
    // Tutup modal upload lalu refresh data agar tabel Arsip Ijazah ikut update
    setIsUploadSingleOpen(false);
    setSelectedItems([]);
    await fetchData();
  };

  useEffect(() => {
    setSort("Kelas", "asc");
    fetchData();

    const handleAutoRefresh = () => {
      console.log("Menerima sinyal refresh otomatis...");
      fetchData();
    };
    window.addEventListener("reloadArsipIjazah", handleAutoRefresh);

    return () => {
      window.removeEventListener("reloadArsipIjazah", handleAutoRefresh);
    };
  }, []);

  useEffect(() => {
    setFiltered(applyFiltersAndSort(data));
  }, [data]);

  // Event listener for CustomEvent openEditIjazah
  useEffect(() => {
    const listener = (e) => {
      console.log("openEditIjazah event received:", e.detail);
      const detail = e.detail;
      if (!detail) return;
      const items = Array.isArray(detail) ? detail : [detail];
      setEditItems(items);
      setIsEditOpen(true);
    };
    window.addEventListener("openEditIjazah", listener);
    return () => window.removeEventListener("openEditIjazah", listener);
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

  // Fungsi ini HANYA bertugas merefresh data setelah EditModal selesai bekerja
  const handleEditSuccess = async () => {
    closeEditModal();
    setSelectedItems([]); // Reset seleksi
    await fetchData(); // Refresh data dari server
  };

  const onActionSuccess = async () => {
    await fetchData();
    setSelectedItems([]);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    const tableContainer = document.querySelector(".container-ijazah-table");
    if (tableContainer) {
      tableContainer.scrollTop = 0;
    }
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
  };

  const totalItems = filtered.length;
  const itemsPerPageToUse = itemsPerPage > 0 ? itemsPerPage : totalItems;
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
          <td colSpan={13}>Memuat data...</td>
        </tr>
      );
    }
    if (!totalItems) {
      return (
        <tr>
          <td colSpan={13}>Tidak ada data ijazah</td>
        </tr>
      );
    }

    return dataToDisplay.map((item, index) => {
      const displayIndex = startIndex + index + 1;
      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";
      const tempat = item.TempatLahir || item.tempat_lahir || "";
      const tanggal = item.TanggalLahir || item.tanggal_lahir || "";
      const ttl = [tempat, convertDateToDDMMYYYY(tanggal)]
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
                if (e.target.checked) {
                  setSelectedItems([...selectedItems, item]);
                } else {
                  setSelectedItems(
                    selectedItems.filter((s) => s.ID !== item.ID),
                  );
                }
              }}
            />
          </td>
          <td className="nomor">{displayIndex}</td>
          <td className="keterangan">{item.NamaSiswa}</td>
          <td className="nisn">{item.NISN}</td>
          <td className="kelas">{item.Kelas || item.kelas || "-"}</td>
          <td className="ttl">{ttl}</td>
          <td className="tahun-lulus">{item.TahunLulus}</td>
          <td className="no-ijazah">{item.NoIjazah}</td>
          <td className="no-keputusan">{item.NoKeputusan}</td>
          <td className="keterangan">
            <div className="scrollbar-ket">{item.Keterangan || "-"}</div>
          </td>
          <ActionButtons
            item={item}
            context="archive"
            onActionSuccess={onActionSuccess}
          />
        </tr>
      );
    });
  }

  return (
    <div className="w-full space-y-6">
      {/* HEADER */}
      <div className="glass-card bg-white/85 backdrop-blur-xl rounded-2xl p-5 md:p-4 shadow-[0_8px_32px_rgba(0,0,0,0.06)] border border-white/60 flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <img
              src="/icons/archive-white.svg"
              alt="Arsip"
              className="w-5 h-5"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Arsip Ijazah</h1>
            <Breadcrumb />
          </div>
        </div>
        <div className="w-full sm:w-80">
          <input
            type="text"
            id="searchInput"
            className="w-full px-4 py-2.5 rounded-full bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all shadow-sm"
            placeholder="Cari Nama / NISN / Kelas / TTL / No Ijazah..."
            onChange={handleSearch}
          />
        </div>
      </div>

      {/* FILTER BAR & ACTIONS */}
      <div className="glass-card bg-white/85 backdrop-blur-xl rounded-2xl p-4 border border-white/60 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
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
          <ToolbarActions
            selectedItems={selectedItems}
            onUploadSingle={() => setIsUploadSingleOpen(true)}
            onUploadBatch={() => setIsUploadBatchOpen(true)}
            onBulkEdit={(items) => {
              if (!items.length) {
                safeOpenModal(
                  "info",
                  "Pilih minimal 1 item untuk diedit",
                  "Peringatan",
                );
                return;
              }
              setEditItems(items);
              setIsEditOpen(true);
            }}
            onClearSelection={() => setSelectedItems([])}
            onActionSuccess={onActionSuccess}
            openModal={openModal}
          />
        </div>
      </div>

      {/* TABLE WRAPPER */}
      <div className="glass-card bg-white/90 backdrop-blur-xl rounded-2xl p-4 sm:p-5 border border-white/60 shadow-sm">
        <div className="container-ijazah-table border border-slate-200/80 rounded-xl sm:p-2 overflow-hidden shadow-sm bg-white">
          <div className="overflow-x-auto">
            <table className="ijazah-table w-full text-left border-collapse">
              <thead className="bg-slate-50/90 backdrop-blur sticky top-0 border-b border-slate-200/80">
                <tr>
                  <th className="p-3 text-center w-10">
                    <input
                      type="checkbox"
                      id="selectAll"
                      className="rounded border-slate-300 text-violet-600 focus:ring-violet-500 cursor-pointer"
                      checked={
                        selectedItems.length > 0 &&
                        dataToDisplay.length > 0 &&
                        dataToDisplay.every((d) =>
                          selectedItems.some((s) => s.ID === d.ID),
                        )
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          const itemsToAdd = dataToDisplay.filter(
                            (d) => !selectedItems.some((s) => s.ID === d.ID),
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
                  <th className="p-3 text-xs font-semibold text-slate-700 tracking-wider">
                    No
                  </th>
                  <th className="p-3 text-xs font-semibold text-slate-700 tracking-wider">
                    Nama
                  </th>
                  <th className="p-3 text-xs font-semibold text-slate-700 tracking-wider">
                    NISN
                  </th>
                  <th className="p-3 text-xs font-semibold text-slate-700 tracking-wider">
                    Kelas
                  </th>
                  <th className="p-3 text-xs font-semibold text-slate-700 tracking-wider">
                    TTL
                  </th>
                  <th className="p-3 text-xs font-semibold text-slate-700 tracking-wider">
                    Tahun Lulus
                  </th>
                  <th className="p-3 text-xs font-semibold text-slate-700 tracking-wider">
                    No Ijazah
                  </th>
                  <th className="p-3 text-xs font-semibold text-slate-700 tracking-wider">
                    No Keputusan
                  </th>
                  <th className="p-3 text-xs font-semibold text-slate-700 tracking-wider">
                    Keterangan
                  </th>
                  <th
                    colSpan={3}
                    className="p-3 text-xs font-semibold text-slate-700 tracking-wider text-center"
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody id="tbody">{renderRows()}</tbody>
            </table>
          </div>
        </div>
        <div className="pt-4 flex justify-center sm:justify-end">
          <Pagination
            totalItems={totalItems}
            itemsPerPage={itemsPerPageToUse}
            currentPage={currentPage}
            onPageChange={handlePageChange}
          />
        </div>
      </div>

      {/* === MODAL UPLOAD (dipanggil dari toolbar, seperti pola berkas_siswa) === */}
      <UploadSatuanIjazahModal
        isOpen={isUploadSingleOpen}
        onClose={() => setIsUploadSingleOpen(false)}
        onSuccess={handleUploadSingleSuccess}
      />
      <UploadBatchIjazahModal
        isOpen={isUploadBatchOpen}
        onClose={() => setIsUploadBatchOpen(false)}
      />

      <EditModal
        isOpen={isEditOpen}
        onClose={closeEditModal}
        items={editItems}
        onRefresh={handleEditSuccess}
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
