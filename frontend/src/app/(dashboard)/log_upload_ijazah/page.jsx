// src/app/(dashboard)/log_upload_ijazah/page.jsx
"use client";

import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import Modal, { safeOpenModal, safeCloseModal } from "@/components/Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { convertDateToDDMMYYYY, formatDateTime } from "@/utils/formatter";
import { exportLogToExcel } from "@/utils/exportLogExcel";
import Pagination from "@/components/Pagination";
import ToolbarLogActions from "@/components/logs/ToolbarLogActions";
import ItemsPerPageSelector from "@/components/ItemsPerPageSelector";
import FilterLog from "@/components/logs/FilterLog";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Icon from "@/components/ui/Icon";

import "@/styles/arsip-ijazah.css";
import "@/styles/style.css";

function safeGet(item, ...keys) {
  for (const k of keys) {
    if (item == null) continue;
    if (k in item && item[k] != null) return item[k];
    const low = k.toLowerCase();
    for (const key of Object.keys(item)) {
      if (key.toLowerCase() === low && item[key] != null) return item[key];
    }
  }
  return undefined;
}

function getStatusBadge(statusRaw, sukses = 0, gagal = 0) {
  const s = String(statusRaw || "").toLowerCase();
  if (s === "selesai" || s === "completed" || (gagal === 0 && sukses > 0)) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
        Selesai Penuh
      </span>
    );
  }
  if (
    s === "gagal sebagian" ||
    s === "completed with errors" ||
    (sukses > 0 && gagal > 0)
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
        Selesai Sebagian
      </span>
    );
  }
  if (
    s === "gagal total" ||
    s.startsWith("failed") ||
    (gagal > 0 && sukses === 0)
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
        Gagal
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 border border-sky-300">
      <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse"></span>
      Diproses
    </span>
  );
}

export default function LogUploadedPage() {
  const [logData, setLogData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [selectedDetailBatch, setSelectedDetailBatch] = useState(null);
  const [mounted, setMounted] = useState(false);
  const selectAllRef = useRef(null);

  // === Filter states ===
  const [filterAlasan, setFilterAlasan] = useState("");
  const [filterTahun, setFilterTahun] = useState("");
  const [filterBulan, setFilterBulan] = useState("");
  const [filterTanggal, setFilterTanggal] = useState("");
  const [sortBy, setSortBy] = useState("StartTimeDesc");
  const [search, setSearch] = useState("");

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
    setMounted(true);
    const savedCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(savedCollapsed);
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

  // === Kunci scroll body saat modal terbuka ===
  useEffect(() => {
    if (selectedDetailBatch) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [selectedDetailBatch]);

  // === FETCH DATA ===
  async function fetchData() {
    setLoading(true);
    try {
      // Mengambil daftar master batch log yang memuat child files
      const result = await makeAuthenticatedRequest(
        "/api/log_uploaded/log_batch_ijazahs/list",
        { method: "GET" },
      );
      let list = [];
      if (Array.isArray(result?.data)) {
        list = result.data;
      } else if (Array.isArray(result?.data?.data)) {
        list = result.data.data;
      } else if (Array.isArray(result)) {
        list = result;
      }
      setLogData(list);
      setFiltered(list);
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

  // === FILTERS ===
  function applyFilters() {
    let arr = Array.isArray(logData) ? [...logData] : [];
    const kw = search.trim().toLowerCase();
    const alasanKw = filterAlasan.trim().toLowerCase();

    if (kw) {
      arr = arr.filter((it) => {
        const b = (safeGet(it, "BatchID", "batch_id") || "")
          .toString()
          .toLowerCase();
        const fn = (safeGet(it, "FileName", "nama_file", "NamaFile") || "")
          .toString()
          .toLowerCase();
        const m = (safeGet(it, "Message", "message", "Keterangan") || "")
          .toString()
          .toLowerCase();
        const s = (safeGet(it, "Status", "status") || "")
          .toString()
          .toLowerCase();

        // Match batch level
        if (
          b.includes(kw) ||
          fn.includes(kw) ||
          m.includes(kw) ||
          s.includes(kw)
        )
          return true;

        // Match nested files
        const files = safeGet(it, "Files", "files") || [];
        return files.some((f) => {
          const cfn = (safeGet(f, "NamaFile", "nama_file") || "").toLowerCase();
          const cfk = (
            safeGet(f, "Keterangan", "keterangan") || ""
          ).toLowerCase();
          return cfn.includes(kw) || cfk.includes(kw);
        });
      });
    }

    if (alasanKw) {
      arr = arr.filter((it) =>
        (safeGet(it, "Message", "message", "Keterangan") || "")
          .toString()
          .toLowerCase()
          .includes(alasanKw),
      );
    }

    if (filterTahun || filterBulan || filterTanggal) {
      arr = arr.filter((it) => {
        const t = safeGet(
          it,
          "StartTime",
          "start_time",
          "CreatedAt",
          "created_at",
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
          safeGet(a, "FileName", "nama_file", "NamaFile") || ""
        ).toString();
        const mb = (
          safeGet(b, "FileName", "nama_file", "NamaFile") || ""
        ).toString();
        return sortBy === "NamaFileAsc"
          ? ma.localeCompare(mb)
          : mb.localeCompare(ma);
      });
    } else if (sortBy === "StartTimeAsc" || sortBy === "StartTimeDesc") {
      arr.sort((a, b) => {
        const ta = new Date(
          safeGet(a, "StartTime", "start_time", "CreatedAt", "created_at") || 0,
        );
        const tb = new Date(
          safeGet(b, "StartTime", "start_time", "CreatedAt", "created_at") || 0,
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
    .map((id) =>
      (Array.isArray(logData) ? logData : []).find(
        (r) => (r.ID ?? r.id) === id,
      ),
    )
    .filter(Boolean);

  // === Pagination Logic ===
  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    const tableContainer = document.querySelector(".container-ijazah-table");
    if (tableContainer) tableContainer.scrollTop = 0;
    setSelectedIds(new Set());
  };
  const safeFiltered = Array.isArray(filtered) ? filtered : [];
  const totalItems = safeFiltered.length;
  const itemsPerPageToUse =
    itemsPerPage > 0 && itemsPerPage < totalItems ? itemsPerPage : totalItems;
  const totalPages = Math.ceil(totalItems / (itemsPerPageToUse || 1));

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) setCurrentPage(totalPages);
    else if (currentPage === 0 && totalPages > 0) setCurrentPage(1);
    else if (totalPages === 0) setCurrentPage(1);
  }, [safeFiltered.length, totalPages, itemsPerPageToUse]);

  const startIndex = (currentPage - 1) * (itemsPerPageToUse || 1);
  const endIndex = startIndex + (itemsPerPageToUse || totalItems);
  const dataToDisplay = safeFiltered.slice(startIndex, endIndex);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    document.querySelector(".container-ijazah-table")?.scrollTo(0, 0);
  };

  // === Checkbox logic ===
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
        selectedIds.has(d.ID ?? d.id),
      ).length;
      const totalVisible = dataToDisplay.length;
      selectAllRef.current.indeterminate =
        visibleSelectedCount > 0 && visibleSelectedCount < totalVisible;
      selectAllRef.current.checked =
        totalVisible > 0 && visibleSelectedCount === totalVisible;
    }
  }, [selectedIds, dataToDisplay]);

  // === EXPORT EXCEL HANDLER ===
  const handleExport = async (itemsToExport) => {
    const dataToMap =
      Array.isArray(itemsToExport) && itemsToExport.length > 0
        ? itemsToExport
        : filtered;

    if (dataToMap.length === 0) {
      safeOpenModal(
        "info",
        "Tidak ada data yang dapat diekspor.",
        "Peringatan",
      );
      return;
    }

    const excelRows = [];
    let rowCounter = 1;

    dataToMap.forEach((batch) => {
      const batchId = safeGet(batch, "BatchID", "batch_id") || "-";
      const batchFileName =
        safeGet(batch, "FileName", "nama_file", "NamaFile") || "-";
      const status = safeGet(batch, "Status", "status") || "-";
      const totalFiles = safeGet(batch, "TotalFiles", "total_files") || 0;
      const sukses = safeGet(batch, "FilesSukses", "files_sukses") || 0;
      const gagal = safeGet(batch, "FilesGagal", "files_gagal") || 0;
      const batchMessage = safeGet(batch, "Message", "message") || "-";
      const rawDate = safeGet(
        batch,
        "StartTime",
        "start_time",
        "CreatedAt",
        "created_at",
      );
      const formattedDate = rawDate
        ? convertDateToDDMMYYYY(rawDate, true)
        : "-";
      const uploader =
        safeGet(batch, "UploadedBy", "uploaded_by") === 1 ? "admin" : "user";
      const files = safeGet(batch, "Files", "files") || [];

      if (files.length === 0) {
        excelRows.push({
          No: rowCounter++,
          "Batch ID": batchId,
          "Nama File / Arsip": batchFileName,
          Status: status,
          "Total File": totalFiles,
          Sukses: sukses,
          Gagal: gagal,
          "Nama File Detail": "-",
          "Status File": "-",
          "Keterangan / Alasan": batchMessage,
          "Tanggal Upload": formattedDate,
          Uploader: uploader,
        });
      } else {
        files.forEach((f) => {
          excelRows.push({
            No: rowCounter++,
            "Batch ID": batchId,
            "Nama File / Arsip": batchFileName,
            Status: status,
            "Total File": totalFiles,
            Sukses: sukses,
            Gagal: gagal,
            "Nama File Detail": safeGet(f, "NamaFile", "nama_file") || "-",
            "Status File": safeGet(f, "Status", "status") || "-",
            "Keterangan / Alasan":
              safeGet(f, "Keterangan", "keterangan") || batchMessage,
            "Tanggal Upload": formattedDate,
            Uploader: uploader,
          });
        });
      }
    });

    try {
      await exportLogToExcel(excelRows, "Log_Upload_Ijazah_Unified.xlsx");
      safeOpenModal("info", "Data log berhasil diekspor ke Excel.", "Berhasil");
    } catch (e) {
      console.error("Export error:", e);
      safeOpenModal("error", "Gagal membuat file Excel.", "Error");
    }
  };

  // === Delete Handlers ===
  async function handleDeleteBatch(id) {
    safeOpenModal(
      "confirm",
      "Yakin ingin menghapus batch log ini beserta seluruh riwayat file di dalamnya?",
      "Konfirmasi",
      async () => {
        safeOpenModal("loading", "Menghapus data...");
        try {
          await makeAuthenticatedRequest(
            `/api/log_uploaded/log_batch_ijazahs/delete/${id}`,
            { method: "DELETE" },
          );
          await onActionSuccess();
          safeCloseModal();
          safeOpenModal("info", "Data batch log berhasil dihapus.", "Sukses");
        } catch (err) {
          safeCloseModal();
          safeOpenModal("error", err.message || "Gagal hapus.", "Error");
        }
      },
    );
  }

  async function handleDeleteChildFile(fileId) {
    safeOpenModal(
      "confirm",
      "Hapus catatan log untuk file ini?",
      "Konfirmasi Hapus File Log",
      async () => {
        safeOpenModal("loading", "Menghapus riwayat file...");
        try {
          await makeAuthenticatedRequest(
            `/api/log_uploaded/log_ijazahs/delete/${fileId}`,
            { method: "DELETE" },
          );
          await onActionSuccess();
          safeCloseModal();
          safeOpenModal("info", "Catatan file log berhasil dihapus.", "Sukses");
        } catch (err) {
          safeCloseModal();
          safeOpenModal(
            "error",
            err.message || "Gagal menghapus file log.",
            "Error",
          );
        }
      },
    );
  }

  function renderRows() {
    if (loading)
      return (
        <tr>
          <td colSpan={13} style={{ textAlign: "center", padding: "1.5rem" }}>
            Memuat data log upload ijazah...
          </td>
        </tr>
      );
    if (!safeFiltered.length)
      return (
        <tr>
          <td colSpan={13} style={{ textAlign: "center", padding: "1.5rem" }}>
            Tidak ada data log.
          </td>
        </tr>
      );

    return dataToDisplay.map((item, idx) => {
      const id = item.ID ?? item.id;
      const batchId = safeGet(item, "BatchID", "batch_id");
      const fileName =
        safeGet(item, "FileName", "nama_file", "NamaFile") || "-";
      const files = Array.isArray(item.files)
        ? item.files
        : Array.isArray(item.Files)
          ? item.Files
          : safeGet(item, "files", "Files") || [];
      const displayIndex = startIndex + idx + 1;
      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";
      const totalFiles = safeGet(item, "TotalFiles", "total_files") || 0;
      const processed = safeGet(item, "FilesProcessed", "files_processed") || 0;
      const sukses = safeGet(item, "FilesSukses", "files_sukses") || 0;
      const gagal = safeGet(item, "FilesGagal", "files_gagal") || 0;
      const status = safeGet(item, "Status", "status");
      const message =
        safeGet(item, "keterangan", "Keterangan", "message", "Message") || "-";
      const itemType = safeGet(item, "type", "Type");
      const isMultiFileBatch =
        (itemType === "batch" || totalFiles > 1) &&
        (totalFiles > 1 || files.length > 1);
      const isFailed =
        String(status || "")
          .toLowerCase()
          .includes("gagal") ||
        String(status || "")
          .toLowerCase()
          .includes("fail") ||
        gagal > 0;

      return (
        <React.Fragment key={id || idx}>
          <tr className={rowClass}>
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
            <td className="font-mono text-xs font-semibold text-slate-800">
              {batchId}
            </td>
            <td
              className="font-medium text-xs text-slate-700 max-w-[180px] truncate"
              title={fileName}
            >
              {fileName}
            </td>
            <td style={{ textAlign: "center" }}>
              {getStatusBadge(status, sukses, gagal)}
            </td>
            <td style={{ textAlign: "center" }}>{totalFiles}</td>
            <td style={{ textAlign: "center" }}>{processed}</td>
            <td
              style={{
                textAlign: "center",
                color: "#059669",
                fontWeight: "600",
              }}
            >
              {sukses}
            </td>
            <td
              style={{
                textAlign: "center",
                color: gagal > 0 ? "#e11d48" : "#64748b",
                fontWeight: "600",
              }}
            >
              {gagal}
            </td>
            <td className="keterangan">
              <div
                className="scrollbar-ket text-xs text-slate-600"
                title={message}
              >
                {message}
              </div>
            </td>
            <td style={{ textAlign: "center" }}>
              {formatDateTime(
                safeGet(
                  item,
                  "StartTime",
                  "start_time",
                  "CreatedAt",
                  "created_at",
                ),
              )}
            </td>
            <td style={{ textAlign: "center" }}>
              {safeGet(item, "UploadedBy", "uploaded_by") === 1
                ? "admin"
                : "user"}
            </td>
            <td className="btn-action">
              <div className="flex items-center justify-center gap-1.5">
                {isMultiFileBatch ? (
                  <button
                    type="button"
                    className="p-1.5 rounded-lg text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 border border-indigo-200/80 transition-all shadow-sm flex items-center justify-center"
                    onClick={() => setSelectedDetailBatch(item)}
                    title="Lihat Rincian File Batch"
                  >
                    <Icon
                      src="/icons/info-circle.svg"
                      className="w-4 h-4 bg-indigo-600"
                    />
                  </button>
                ) : isFailed ? (
                  <button
                    type="button"
                    className="p-1.5 rounded-lg text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 border border-indigo-200/80 transition-all shadow-sm flex items-center justify-center"
                    onClick={() => setSelectedDetailBatch(item)}
                    title="Lihat Rincian Upload Gagal"
                  >
                    <Icon
                      src="/icons/info-circle.svg"
                      className="w-4 h-4 bg-indigo-600"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="p-1.5 rounded-lg opacity-30 cursor-not-allowed text-slate-400 border border-slate-200 bg-slate-50 transition-all flex items-center justify-center"
                    title="Upload berhasil (tidak ada rincian kesalahan)"
                  >
                    <Icon
                      src="/icons/info-circle.svg"
                      className="w-4 h-4 bg-slate-400"
                    />
                  </button>
                )}
                <button
                  className="btn-delete p-1.5"
                  title="Hapus Batch Log"
                  onClick={() => handleDeleteBatch(id)}
                >
                  <Icon
                    src="/icons/delete-red.svg"
                    alt="Hapus"
                    className="w-4 h-4"
                  />
                </button>
              </div>
            </td>
          </tr>
        </React.Fragment>
      );
    });
  }

  return (
    <div className="w-full space-y-6">
      {/* HEADER */}
      <div className="glass-card bg-white/85 backdrop-blur-xl rounded-2xl p-4 sm:px-6 sm:py-4 shadow-[0_8px_32px_rgba(0,0,0,0.06)] border border-white/60 flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20 flex-shrink-0">
            <img
              src="/icons/log-white.svg"
              alt="Log Icon"
              className="w-5 h-5"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-800">
              Log Upload Ijazah
            </h1>
            <Breadcrumb />
          </div>
        </div>
        <div className="w-full sm:w-auto flex-1 max-w-sm sm:max-w-xs">
          <input
            type="text"
            id="searchInput"
            className="w-full box-border px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 placeholder-slate-400 focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all shadow-sm"
            placeholder="Cari Batch ID / File / Status / Alasan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* MAIN CARD: FILTER TOOLBAR & TABEL */}
      <div className="glass-card bg-white/90 backdrop-blur-xl rounded-2xl p-5 md:p-6 border border-white/60 shadow-sm">
        {/* BARIS FILTER & AKSI */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 w-full mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <ItemsPerPageSelector
              itemsPerPage={itemsPerPage}
              totalFilteredItems={safeFiltered.length}
              onItemsPerPageChange={handleItemsPerPageChange}
            />
            <FilterLog
              data={Array.isArray(logData) ? logData : []}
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
          </div>

          <ToolbarLogActions
            selectedItems={selectedItemsArray}
            deleteEndpoint="/log_uploaded/log_batch_ijazahs/delete/batch"
            onExport={handleExport}
            onClearSelection={() => setSelectedIds(new Set())}
            onActionSuccess={onActionSuccess}
            openModal={safeOpenModal}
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
                      ref={selectAllRef}
                      type="checkbox"
                      id="selectAll"
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                    />
                  </th>
                  <th>No</th>
                  <th>Batch Id</th>
                  <th>Nama File</th>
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

      {/* === MODAL RINCIAN FILE BATCH (PORTAL TO BODY) === */}
      {mounted &&
        selectedDetailBatch &&
        createPortal(
          (() => {
            const modalBatchId =
              safeGet(selectedDetailBatch, "BatchID", "batch_id") || "-";
            const modalFileName =
              safeGet(
                selectedDetailBatch,
                "FileName",
                "nama_file",
                "NamaFile",
              ) || "-";
            const modalTotalFiles =
              safeGet(selectedDetailBatch, "TotalFiles", "total_files") || 0;
            const modalSukses =
              safeGet(selectedDetailBatch, "FilesSukses", "files_sukses") || 0;
            const modalGagal =
              safeGet(selectedDetailBatch, "FilesGagal", "files_gagal") || 0;
            const modalFiles = Array.isArray(selectedDetailBatch.files)
              ? selectedDetailBatch.files
              : Array.isArray(selectedDetailBatch.Files)
                ? selectedDetailBatch.Files
                : safeGet(selectedDetailBatch, "files", "Files") || [];
            const isBatchModal =
              safeGet(selectedDetailBatch, "type", "Type") === "batch" ||
              modalTotalFiles > 1 ||
              modalFiles.length > 1;
            const modalMessage =
              safeGet(
                selectedDetailBatch,
                "keterangan",
                "Keterangan",
                "message",
                "Message",
              ) || "-";

            return (
              <div
                className="fixed inset-0 z-[999999] w-screen h-screen bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
                style={{
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  width: "100vw",
                  height: "100vh",
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget)
                    setSelectedDetailBatch(null);
                }}
              >
                {!isBatchModal ? (
                  /* COMPACT ALERT MODAL FOR SINGLE UPLOAD ERROR */
                  <div
                    className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="px-4 py-3 flex items-center justify-between bg-rose-50/40">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 text-rose-600 flex items-center justify-center flex-shrink-0">
                          <Icon
                            src="/icons/info-circle.svg"
                            className="w-9 h-9"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h2 className="text-2xl font-bold text-slate-800">
                              Detail
                            </h2>
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
                              {modalBatchId}
                            </span>
                          </div>
                          <span
                            className="text-[11px]  ml-0.5 text-slate-500 truncate max-w-md mt-0.5 leading-normal justify-start"
                            title={modalFileName}
                          >
                            File:{" "}
                            <span className="font-medium text-slate-700">
                              {modalFileName}
                            </span>
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedDetailBatch(null)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors text-xs font-semibold"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="p-3 flex-1 flex flex-col space-y-3">
                      <div className="p-3 rounded-xl bg-rose-50/80 border border-rose-200/80 text-rose-800 text-xs font-medium leading-relaxed break-words shadow-sm">
                        {modalMessage ||
                          "Tidak ada rincian keterangan kegagalan."}
                      </div>
                    </div>
                    <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setSelectedDetailBatch(null)}
                        className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-sm"
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                ) : (
                  /* BATCH DETAIL MODAL */
                  <div
                    className="bg-white rounded-2xl shadow-2xl border border-slate-200/80 w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* MODAL HEADER */}
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 shadow-sm">
                          <Icon
                            src="/icons/info-circle.svg"
                            className="w-9 h-9 text-indigo-600"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h2 className="text-2xl font-bold text-slate-800">
                              Detail
                            </h2>
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
                              {modalBatchId}
                            </span>
                          </div>
                          <span
                            className="text-[11px]  ml-0.5 text-slate-500 truncate max-w-md mt-0.5 leading-normal justify-start"
                            title={modalFileName}
                          >
                            File:{" "}
                            <span className="font-medium text-slate-700">
                              {modalFileName}
                            </span>
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedDetailBatch(null)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors text-xs font-semibold"
                      >
                        ✕
                      </button>
                    </div>

                    {/* MODAL BODY */}
                    <div className="p-3 flex-1 flex flex-col min-h-0 space-y-3 overflow-hidden">
                      {/* SUMMARY STATS CHIPS */}
                      <div className="flex items-center gap-2 flex-wrap text-xs">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                          <span>Total File:</span>
                          <span className="font-bold text-slate-900">
                            {modalTotalFiles}
                          </span>
                        </div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-medium">
                          <span>Sukses:</span>
                          <span className="font-bold text-emerald-800">
                            {modalSukses}
                          </span>
                        </div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200/80 font-medium">
                          <span>Gagal:</span>
                          <span className="font-bold text-rose-800">
                            {modalGagal}
                          </span>
                        </div>
                      </div>

                      {/* TABLE CONTAINER WITH SINGLE SCROLL */}
                      <div className="flex-1 min-h-0 max-h-[48vh] overflow-y-auto rounded-xl border border-slate-200 bg-white [&::-webkit-scrollbar]:w-[5px] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-300 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400 [&::-webkit-scrollbar-thumb]:rounded-full">
                        {modalFiles.length === 0 ? (
                          <div className="p-8 text-center text-xs text-slate-500 italic">
                            Tidak ada detail file individual untuk batch ini.
                          </div>
                        ) : (
                          <table className="w-full text-xs text-left border-collapse">
                            <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200 text-slate-700">
                              <tr>
                                <th className="p-2.5 text-center w-12 font-semibold">
                                  No
                                </th>
                                <th className="p-2.5 font-semibold">
                                  Nama File
                                </th>
                                <th className="p-2.5 text-center w-24 font-semibold">
                                  Status
                                </th>
                                <th className="p-2.5 font-semibold">
                                  Keterangan / Alasan
                                </th>
                                <th className="p-2.5 text-center w-28 font-semibold">
                                  Tanggal
                                </th>
                                <th className="p-2.5 text-center w-14 font-semibold">
                                  Aksi
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {modalFiles.map((file, fIdx) => {
                                const fileId = file.ID ?? file.id;
                                const fileName =
                                  safeGet(file, "nama_file", "NamaFile") ||
                                  file.nama_file ||
                                  file.NamaFile ||
                                  "-";
                                const status =
                                  safeGet(file, "status", "Status") ||
                                  file.status ||
                                  file.Status ||
                                  "-";
                                const keterangan =
                                  safeGet(file, "keterangan", "Keterangan") ||
                                  file.keterangan ||
                                  file.Keterangan ||
                                  "-";
                                const isSukses =
                                  String(status).toUpperCase() === "SUKSES";
                                const fileDate = safeGet(
                                  file,
                                  "created_at",
                                  "CreatedAt",
                                  "start_time",
                                  "StartTime",
                                );
                                return (
                                  <tr
                                    key={fileId || fIdx}
                                    className="hover:bg-slate-50/80 transition-colors"
                                  >
                                    <td className="p-2.5 text-center text-slate-500 font-mono text-[11px]">
                                      {fIdx + 1}
                                    </td>
                                    <td className="p-2.5 font-medium text-slate-800 break-all">
                                      {fileName}
                                    </td>
                                    <td className="p-2.5 text-center">
                                      {isSukses ? (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                          Sukses
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                          Gagal
                                        </span>
                                      )}
                                    </td>
                                    <td className="p-2.5">
                                      <span
                                        className={
                                          isSukses
                                            ? "text-slate-600 text-xs"
                                            : "text-rose-600 font-medium text-xs"
                                        }
                                      >
                                        {keterangan}
                                      </span>
                                    </td>
                                    <td className="p-2.5 text-center text-slate-500 text-[11px] whitespace-nowrap">
                                      {formatDateTime(fileDate)}
                                    </td>
                                    <td className="p-2.5 text-center">
                                      <button
                                        type="button"
                                        title="Hapus Log File"
                                        onClick={async () => {
                                          await handleDeleteChildFile(fileId);
                                          setSelectedDetailBatch((prev) => {
                                            if (!prev) return null;
                                            const prevFiles = Array.isArray(
                                              prev.files,
                                            )
                                              ? prev.files
                                              : prev.Files || [];
                                            const updatedFiles =
                                              prevFiles.filter(
                                                (f) =>
                                                  (f.ID ?? f.id) !== fileId,
                                              );
                                            return {
                                              ...prev,
                                              files: updatedFiles,
                                              Files: updatedFiles,
                                            };
                                          });
                                        }}
                                        className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition flex items-center justify-center mx-auto"
                                      >
                                        <Icon
                                          src="/icons/delete-red.svg"
                                          alt="Hapus"
                                          className="w-3.5 h-3.5"
                                        />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        )}
                      </div>
                    </div>

                    {/* MODAL FOOTER */}
                    <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setSelectedDetailBatch(null)}
                        className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-sm"
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })(),
          document.body,
        )}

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
