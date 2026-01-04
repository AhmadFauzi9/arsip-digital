// src/app/(dashboard)/log-batch-skl/page.jsx
"use client";

import { useEffect, useState, useRef } from "react";
import Modal, { safeOpenModal, safeCloseModal } from "@/components/Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import { exportLogToExcel } from "@/utils/exportLogExcel";
import Pagination from "@/components/Pagination";
import ToolbarLogActions from "@/components/logs/ToolbarLogActions";
import ItemsPerPageSelector from "@/components/ItemsPerPageSelector";
import FilterLog from "@/components/logs/FilterLog";
import Breadcrumb from "@/components/ui/Breadcrumb";

import "@/styles/arsip-ijazah.css";

function safeGet(item, ...keys) {
  for (const k of keys) {
    if (item == null) continue;
    if (k in item && item[k] != null) return item[k];
    const low = k.toLowerCase();
    for (const key of Object.keys(item)) {
      if (key.toLowerCase() === low && item[key] != null) return item[k];
    }
  }
  return undefined;
}

export default function LogUploadedPage() {
  const [logData, setLogData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const selectAllRef = useRef(null);

  // === Filter states ===
  const [filterAlasan, setFilterAlasan] = useState("");
  const [filterTahun, setFilterTahun] = useState("");
  const [filterBulan, setFilterBulan] = useState("");
  const [filterTanggal, setFilterTanggal] = useState("");

  // PERBAIKAN 1: Set default sort ke "StartTimeDesc" (Terbaru)
  const [sortBy, setSortBy] = useState("StartTimeDesc");

  const [search, setSearch] = useState("");

  // === Option sets ===
  const [years, setYears] = useState([]);
  const [months, setMonths] = useState([]);
  const [dates, setDates] = useState([]);

  // === Sidebar & pagination ===
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // === Modal global ===
  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // Fungsi openModal/closeModal lokal sebagai pembungkus setModal
  const openModal = (type, message, title = "", onConfirm = null) => {
    setModal({ isOpen: true, type, title, message, onConfirm });
  };
  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));

  // Inisialisasi helper modal global
  useEffect(() => {
    try {
      if (Modal && typeof Modal.initializeHelpers === "function") {
        Modal.initializeHelpers(setModal);
      }
    } catch (e) {
      console.warn("Modal.initializeHelpers not available:", e);
    }
  }, []);

  // === Lifecycle ===
  useEffect(() => {
    const savedCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(savedCollapsed);
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [
    logData,
    filterAlasan,
    filterTahun,
    filterBulan,
    filterTanggal,
    sortBy,
    search,
  ]);

  // === Fetch data ===
  async function fetchData() {
    setLoading(true);
    try {
      const result = await makeAuthenticatedRequest(
        "/api/log_uploaded/log_batch_skls/list",
        { method: "GET" }
      );
      const arr = Array.isArray(result?.data)
        ? result.data
        : result.data || result || [];
      setLogData(arr);
      populateDateFilters(arr);
      setFiltered(arr);
      if (selectAllRef.current) selectAllRef.current.checked = false;
    } catch (err) {
      console.error("Fetch error:", err);
      safeOpenModal("error", err.message || "Gagal memuat data.", "Kesalahan");
    } finally {
      setLoading(false);
    }
  }

  // Fungsi untuk refresh data dan clear selection
  const onActionSuccess = async () => {
    await fetchData();
    setSelectedIds(new Set()); // Kosongkan selected ids
  };

  // === Populate filter tanggal ===
  function populateDateFilters(data) {
    const ys = new Set(),
      ms = new Set(),
      ds = new Set();
    data.forEach((item) => {
      const t = safeGet(
        item,
        "StartTime",
        "start_time",
        "CreatedAt",
        "created_at"
      );
      if (!t) return;
      const dt = new Date(t);
      if (!isNaN(dt)) {
        ys.add(dt.getFullYear());
        ms.add(dt.getMonth() + 1);
        ds.add(dt.getDate());
      }
    });
    setYears([...ys].sort((a, b) => b - a));
    setMonths([...ms].sort((a, b) => a - b));
    setDates([...ds].sort((a, b) => a - b));
  }

  // === Apply filters & sort ===
  function applyFilters() {
    let arr = [...logData];
    const kw = search.trim().toLowerCase();
    const alasanKw = filterAlasan.trim().toLowerCase();

    if (kw) {
      arr = arr.filter((it) => {
        const b = (safeGet(it, "batch_id", "BatchId", "BatchID") || "")
          .toString()
          .toLowerCase();
        const m = (safeGet(it, "message", "Message", "Keterangan") || "")
          .toString()
          .toLowerCase();
        const s = (safeGet(it, "status", "Status") || "")
          .toString()
          .toLowerCase();
        return b.includes(kw) || m.includes(kw) || s.includes(kw);
      });
    }

    if (alasanKw) {
      arr = arr.filter((it) =>
        (safeGet(it, "message", "Message", "Keterangan") || "")
          .toString()
          .toLowerCase()
          .includes(alasanKw)
      );
    }

    if (filterTahun || filterBulan || filterTanggal) {
      arr = arr.filter((it) => {
        const t = safeGet(
          it,
          "StartTime",
          "start_time",
          "CreatedAt",
          "created_at"
        );
        const dt = new Date(t);
        if (isNaN(dt)) return false;
        return (
          (!filterTahun || dt.getFullYear().toString() === filterTahun) &&
          (!filterBulan || (dt.getMonth() + 1).toString() === filterBulan) &&
          (!filterTanggal || dt.getDate().toString() === filterTanggal)
        );
      });
    }

    // Sorting Logic
    if (sortBy === "NamaFileGagalAsc" || sortBy === "NamaFileGagalDesc") {
      arr.sort((a, b) => {
        const ma = (
          safeGet(a, "message", "Message", "Keterangan") || ""
        ).toString();
        const mb = (
          safeGet(b, "message", "Message", "Keterangan") || ""
        ).toString();
        return sortBy === "NamaFileGagalAsc"
          ? ma.localeCompare(mb)
          : mb.localeCompare(ma);
      });
    } else if (sortBy === "StartTimeAsc" || sortBy === "StartTimeDesc") {
      arr.sort((a, b) => {
        const ta = new Date(
          safeGet(a, "StartTime", "start_time", "CreatedAt", "created_at") || 0
        );
        const tb = new Date(
          safeGet(b, "StartTime", "start_time", "CreatedAt", "created_at") || 0
        );
        return sortBy === "StartTimeAsc" ? ta - tb : tb - ta;
      });
    }

    setFiltered(arr);
    setCurrentPage(1);
    setSelectedIds(new Set());
    if (selectAllRef.current) selectAllRef.current.checked = false;
  }

  /* hitung selected items array dari filtered/visible data */
  const selectedItemsArray = Array.from(selectedIds)
    .map((id) => logData.find((r) => (r.ID ?? r.id) === id))
    .filter(Boolean);

  // === Items Per Page & Pagination Logic ===
  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    const tableContainer = document.querySelector(".container-ijazah-table");
    if (tableContainer) tableContainer.scrollTop = 0;
    setSelectedIds(new Set());
  };
  const totalItems = filtered.length;
  const itemsPerPageToUse =
    itemsPerPage > 0 && itemsPerPage < totalItems ? itemsPerPage : totalItems;
  const totalPages = Math.ceil(totalItems / (itemsPerPageToUse || 1));
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    } else if (currentPage === 0 && totalPages > 0) {
      setCurrentPage(1);
    } else if (totalPages === 0) {
      setCurrentPage(1);
    }
  }, [filtered.length, totalPages, itemsPerPageToUse]);
  const startIndex = (currentPage - 1) * (itemsPerPageToUse || 1);
  const endIndex = startIndex + (itemsPerPageToUse || totalItems);
  const dataToDisplay = filtered.slice(startIndex, endIndex);
  const handlePageChange = (page) => {
    setCurrentPage(page);
    document.querySelector(".container-ijazah-table")?.scrollTo(0, 0);
  };

  // === Checkbox logic ===
  const toggleSelectAll = (checked) => {
    setSelectedIds((prevSelectedIds) => {
      const newSet = new Set(prevSelectedIds);
      const currentVisibleIds = dataToDisplay
        .map((r) => r.ID ?? r.id)
        .filter(Boolean);

      if (checked) {
        currentVisibleIds.forEach((id) => newSet.add(id));
      } else {
        currentVisibleIds.forEach((id) => newSet.delete(id));
      }

      return newSet;
    });
  };

  useEffect(() => {
    if (selectAllRef.current) {
      const visibleSelectedCount = dataToDisplay.filter((d) =>
        selectedIds.has(d.ID ?? d.id)
      ).length;
      const totalVisible = dataToDisplay.length;

      selectAllRef.current.indeterminate =
        visibleSelectedCount > 0 && visibleSelectedCount < totalVisible;

      selectAllRef.current.checked =
        totalVisible > 0 && visibleSelectedCount === totalVisible;
    }
  }, [selectedIds, dataToDisplay]);

  // === ACTION HANDLERS (Export - DIPERBAIKI) ===
  const handleExport = async (itemsToExport) => {
    const dataToMap =
      Array.isArray(itemsToExport) && itemsToExport.length
        ? itemsToExport
        : filtered;

    if (dataToMap.length === 0) {
      safeOpenModal(
        "info",
        "Tidak ada data yang dapat diekspor. Pilih data atau hapus filter.",
        "Peringatan"
      );
      return;
    }

    // PERBAIKAN 2: Map data agar sesuai dengan header tabel UI
    const data = dataToMap.map((item) => ({
      "Batch Id": safeGet(item, "BatchId", "batch_id") || "",
      Status: safeGet(item, "Status", "status") || "",
      "Jumlah File": safeGet(item, "TotalFiles", "total_files") || 0,
      "File Diproses": safeGet(item, "FilesProcessed", "files_processed") || 0,
      "File Sukses": safeGet(item, "FilesSukses", "files_sukses") || 0,
      "File Gagal": safeGet(item, "FilesGagal", "files_gagal") || 0,
      Keterangan: safeGet(item, "Keterangan", "message") || "",
      "Tanggal Upload": convertDateToDDMMYYYY(
        safeGet(item, "StartTime", "start_time", "CreatedAt", "created_at") ||
          "",
        true
      ),
      Uploader:
        safeGet(item, "UpdatedBy", "uploaded_by") === 1
          ? "admin"
          : safeGet(item, "UpdatedBy", "uploaded_by") || "",
    }));

    await exportLogToExcel(data, "log_batch_skl.xlsx");
  };

  // Fungsi delete batch
  async function handleDeleteSingle(id) {
    safeOpenModal(
      "confirm",
      "Yakin ingin menghapus data ini?",
      "Konfirmasi",
      async () => {
        safeOpenModal("loading", "Menghapus data...");
        try {
          await makeAuthenticatedRequest(
            `/api/log_uploaded/log_batch_skls/delete/${id}`,
            { method: "DELETE" }
          );

          await onActionSuccess();
          safeCloseModal();
          openModal("info", "Data berhasil dihapus.", "Sukses");
        } catch (err) {
          safeCloseModal();
          console.error(err);
          safeOpenModal(
            "error",
            err.message || "Gagal menghapus data.",
            "Kesalahan"
          );
        }
      }
    );
  }

  // === Render table ===
  const renderRows = () => {
    if (loading)
      return (
        <tr>
          <td colSpan={12}>Memuat data...</td>
        </tr>
      );
    if (!filtered.length)
      return (
        <tr>
          <td colSpan={12}>Tidak ada data log.</td>
        </tr>
      );

    return dataToDisplay.map((item, idx) => {
      const id = item.ID ?? item.id;
      const displayIndex = startIndex + idx + 1;
      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";

      return (
        <tr key={id || idx} className={rowClass}>
          <td style={{ textAlign: "center" }}>
            <input
              type="checkbox"
              className="select-item"
              checked={selectedIds.has(id)}
              onChange={() => {
                setSelectedIds((prev) => {
                  const s = new Set(prev);
                  s.has(id) ? s.delete(id) : s.add(id);
                  return s;
                });
              }}
            />
          </td>
          <td style={{ textAlign: "center" }}>{startIndex + idx + 1}</td>
          <td>{safeGet(item, "batch_id", "BatchId")}</td>
          <td>{safeGet(item, "status", "Status")}</td>
          <td>{safeGet(item, "total_files", "TotalFiles")}</td>
          <td>{safeGet(item, "files_processed", "FilesProcessed")}</td>
          <td>{safeGet(item, "files_sukses", "FilesSukses")}</td>
          <td>{safeGet(item, "files_gagal", "FilesGagal")}</td>
          <td className="keterangan">
            <div className="scrollbar-ket">
              {safeGet(item, "message", "Message", "Keterangan") || "-"}
            </div>
          </td>
          <td style={{ textAlign: "center" }}>
            {convertDateToDDMMYYYY(
              safeGet(
                item,
                "start_time",
                "StartTime",
                "created_at",
                "CreatedAt"
              ),
              true
            )}
          </td>
          <td style={{ textAlign: "center" }}>
            {safeGet(item, "uploaded_by") === 1 ? "admin" : ""}
          </td>
          <td className="btn-action">
            <button
              className="btn-delete"
              title="Hapus"
              onClick={() => handleDeleteSingle(id)}
            >
              <img
                src="/icons/delete-red.svg"
                width={18}
                height={18}
                alt="Hapus"
              />
            </button>
          </td>
        </tr>
      );
    });
  };

  return (
    <div className="arsip-ijazah-body">
      <div className="container">
        <div className="card-header">
          <img
            src="/icons/log-black.svg"
            alt="Log Icon"
            width={24}
            height={24}
          />
          <div className="title">
            <h1>Log Upload Batch SKL</h1>
            <Breadcrumb />
          </div>
          <div className="title">
            <div className="container-search">
              <input
                type="text"
                placeholder="Cari..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="container-table">
            <div className="filters">
              <ItemsPerPageSelector
                itemsPerPage={itemsPerPage}
                totalFilteredItems={filtered.length}
                onItemsPerPageChange={handleItemsPerPageChange}
              />

              <FilterLog
                data={logData}
                filter={{
                  tahun: filterTahun,
                  bulan: filterBulan,
                  tanggal: filterTanggal,
                  alasan: filterAlasan,
                  sortBy: sortBy,
                }}
                onFilterChange={(key, value) => {
                  if (key === "tahun") setFilterTahun(value);
                  if (key === "bulan") setFilterBulan(value);
                  if (key === "tanggal") setFilterTanggal(value);
                  if (key === "alasan") setFilterAlasan(value);
                  if (key === "sortBy") setSortBy(value);
                }}
              />

              <ToolbarLogActions
                selectedItems={selectedItemsArray}
                deleteEndpoint="/log_uploaded/log_batch_skls/delete/batch"
                onExport={handleExport}
                onClearSelection={() => setSelectedIds(new Set())}
                onActionSuccess={onActionSuccess}
                openModal={safeOpenModal}
              />
            </div>

            <div className="container-ijazah-table">
              <table className="ijazah-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        ref={selectAllRef}
                        type="checkbox"
                        onChange={(e) => toggleSelectAll(e.target.checked)}
                      />
                    </th>
                    <th>No</th>
                    <th>Batch Id</th>
                    <th>Status</th>
                    <th>Jumlah File</th>
                    <th>File Diproses</th>
                    <th>File Sukses</th>
                    <th>File Gagal</th>
                    <th>Keterangan</th>
                    <th>Tanggal Upload</th>
                    <th>Uploader</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>{renderRows()}</tbody>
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
          } finally {
            closeModal();
          }
        }}
      />
    </div>
  );
}
