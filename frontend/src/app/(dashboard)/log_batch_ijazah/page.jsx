// src/app/log-batch-ijazah/page.jsx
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

export default function LogBatchIjazahPage() {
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
  const [sortBy, setSortBy] = useState("StartTimeDesc");
  const [search, setSearch] = useState("");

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

  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));

  useEffect(() => {
    try {
      if (Modal && typeof Modal.initializeHelpers === "function") {
        Modal.initializeHelpers(setModal);
      }
    } catch (e) {
      console.warn("Modal.initializeHelpers not available:", e);
    }
  }, []);

  useEffect(() => {
    setIsSidebarCollapsed(localStorage.getItem("sidebarCollapsed") === "true");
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
        "/api/log_uploaded/log_batch_ijazahs/list",
        { method: "GET" }
      );
      const arr = Array.isArray(result?.data)
        ? result.data
        : result.data || result || [];
      setLogData(arr);
      setFiltered(arr);
      if (selectAllRef.current) selectAllRef.current.checked = false;
    } catch (err) {
      console.error("Fetch error:", err);
      safeOpenModal("error", err.message || "Gagal memuat data.", "Kesalahan");
    } finally {
      setLoading(false);
    }
  }

  const onActionSuccess = async () => {
    await fetchData();
    setSelectedIds(new Set());
  };

  // === Apply filters & sort ===
  function applyFilters() {
    let arr = [...logData];
    const kw = search.trim().toLowerCase();
    const alasanKw = filterAlasan.trim().toLowerCase();

    if (kw) {
      arr = arr.filter((it) => {
        const b = (safeGet(it, "BatchID", "batch_id") || "")
          .toString()
          .toLowerCase();
        const m = (safeGet(it, "Message", "message", "Keterangan") || "")
          .toString()
          .toLowerCase();
        const s = (safeGet(it, "status", "status") || "")
          .toString()
          .toLowerCase();
        return b.includes(kw) || m.includes(kw) || s.includes(kw);
      });
    }

    if (alasanKw) {
      arr = arr.filter((it) =>
        (safeGet(it, "Message", "message", "Keterangan") || "")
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

    if (sortBy === "NamaFileAsc" || sortBy === "NamaFileDesc") {
      arr.sort((a, b) => {
        const ma = (
          safeGet(a, "Message", "message", "Keterangan") || ""
        ).toString();
        const mb = (
          safeGet(b, "Message", "message", "Keterangan") || ""
        ).toString();
        return sortBy === "NamaFileAsc"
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

  const selectedItemsArray = Array.from(selectedIds)
    .map((id) => logData.find((r) => (r.ID ?? r.id) === id))
    .filter(Boolean);

  // === Pagination & Items Per Page ===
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
    if (currentPage > totalPages && totalPages > 0) setCurrentPage(totalPages);
    else if (currentPage === 0 && totalPages > 0) setCurrentPage(1);
    else if (totalPages === 0) setCurrentPage(1);
  }, [filtered.length, totalPages, itemsPerPageToUse]);

  const startIndex = (currentPage - 1) * (itemsPerPageToUse || 1);
  const endIndex = startIndex + (itemsPerPageToUse || totalItems);
  const dataToDisplay = filtered.slice(startIndex, endIndex);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    document.querySelector(".container-ijazah-table")?.scrollTo(0, 0);
  };

  // === Checkbox Logic ===
  const toggleSelectAll = (checked) => {
    setSelectedIds((prev) => {
      const newSet = new Set(prev);
      const currentVisibleIds = dataToDisplay
        .map((r) => r.ID ?? r.id)
        .filter(Boolean);
      if (checked) currentVisibleIds.forEach((id) => newSet.add(id));
      else currentVisibleIds.forEach((id) => newSet.delete(id));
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

  // === 🔥 EXPORT EXCEL HANDLER (PERBAIKAN) ===
  const handleExport = async (itemsToExport) => {
    // 1. Tentukan data (Selected atau All Filtered)
    const dataToMap =
      Array.isArray(itemsToExport) && itemsToExport.length > 0
        ? itemsToExport
        : filtered;

    if (dataToMap.length === 0) {
      safeOpenModal("info", "Tidak ada data untuk diekspor.", "Info");
      return;
    }

    // 2. Mapping Data (Sama persis dengan kolom tabel)
    const excelData = dataToMap.map((item, index) => {
      const uploaderRaw = safeGet(item, "uploaded_by");
      const uploaderText = uploaderRaw === 1 ? "admin" : uploaderRaw || "-";

      const rawDate = safeGet(
        item,
        "StartTime",
        "start_time",
        "CreatedAt",
        "created_at"
      );
      const formattedDate = rawDate
        ? convertDateToDDMMYYYY(rawDate, true)
        : "-";

      return {
        No: index + 1,
        "Batch Id": safeGet(item, "BatchID", "batch_id") || "-",
        status: safeGet(item, "status", "status") || "-",
        "Total File": safeGet(item, "TotalFiles", "total_files") || "0",
        "File Diproses":
          safeGet(item, "FilesProcessed", "files_processed") || "0",
        "File Sukses": safeGet(item, "FilesSukses", "files_sukses") || "0",
        "File Gagal": safeGet(item, "FilesGagal", "files_gagal") || "0",
        message: safeGet(item, "message", "message", "keterangan") || "-",
        "Tanggal Upload": formattedDate,
        Uploader: uploaderText,
      };
    });

    // 3. Export
    try {
      await exportLogToExcel(excelData, "Log_Batch_Upload_Ijazah.xlsx");
      safeOpenModal("info", "Data berhasil diekspor ke Excel.", "Berhasil");
    } catch (e) {
      console.error("Export error:", e);
      safeOpenModal("error", "Gagal membuat file Excel.", "Error");
    }
  };

  // === Delete Handler ===
  async function handleDeleteSingle(id) {
    safeOpenModal(
      "confirm",
      "Yakin ingin menghapus data ini?",
      "Konfirmasi",
      async () => {
        safeOpenModal("loading", "Menghapus data...");
        try {
          // Endpoint Delete Single untuk Log Batch
          await makeAuthenticatedRequest(
            `/api/log_uploaded/log_batch_ijazahs/delete/${id}`,
            { method: "DELETE" }
          );
          await onActionSuccess();
          safeCloseModal();
          safeOpenModal("info", "Data berhasil dihapus.", "Sukses");
        } catch (err) {
          safeCloseModal();
          safeOpenModal("error", err.message || "Gagal hapus.", "Error");
        }
      }
    );
  }

  function renderRows() {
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
              onChange={() =>
                setSelectedIds((prev) => {
                  const s = new Set(prev);
                  s.has(id) ? s.delete(id) : s.add(id);
                  return s;
                })
              }
            />
          </td>
          <td style={{ textAlign: "center" }}>{displayIndex}</td>
          <td>{safeGet(item, "BatchID", "batch_id")}</td>
          <td style={{ textAlign: "center" }}>
            {safeGet(item, "status", "status")}
          </td>
          <td style={{ textAlign: "center" }}>
            {safeGet(item, "TotalFiles", "total_files")}
          </td>
          <td style={{ textAlign: "center" }}>
            {safeGet(item, "FilesProcessed", "files_processed")}
          </td>
          <td style={{ textAlign: "center" }}>
            {safeGet(item, "FilesSukses", "files_sukses")}
          </td>
          <td style={{ textAlign: "center" }}>
            {safeGet(item, "FilesGagal", "files_gagal")}
          </td>
          <td className="keterangan">
            <div className="scrollbar-ket">
              {safeGet(item, "message", "message", "Keterangan") || "-"}
            </div>
          </td>
          <td style={{ textAlign: "center" }}>
            {convertDateToDDMMYYYY(
              safeGet(
                item,
                "StartTime",
                "start_time",
                "CreatedAt",
                "created_at"
              )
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
  }

  return (
    <div className="arsip-ijazah-body">
      <div className="container">
        <div className="card-header">
          <img
            src="/icons/log-black.svg"
            alt="Log Icon"
            width={24}
            height={24}
            className="icons"
          />
          <div className="title">
            <h1>Log Batch Upload Ijazah</h1>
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
                deleteEndpoint="/log_uploaded/log_batch_ijazahs/delete/batch"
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
                    <th>Jml File</th>
                    <th>Diproses</th>
                    <th>Sukses</th>
                    <th>Gagal</th>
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
            console.error("Error modal confirmation:", error);
          }
        }}
      />
    </div>
  );
}
