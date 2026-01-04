// src/app/log-upload-skl/page.jsx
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

// Helper safeGet (diperlukan untuk konsistensi, menangani perbedaan casing)
function safeGet(item, ...keys) {
  if (item == null) return undefined;
  for (const k of keys) {
    if (k in item && item[k] != null) return item[k];
    const low = k.toLowerCase().replace(/([a-z])([A-Z])/g, "$1_$2");
    if (low in item && item[low] != null) return item[low];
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
  const [sortBy, setSortBy] = useState("StartTimeDesc");
  const [search, setSearch] = useState("");

  // === Option sets (Dipertahankan) ===
  const [years, setYears] = useState([]);
  const [months, setMonths] = useState([]);
  const [dates, setDates] = useState([]);

  // === Sidebar & pagination state ===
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

  // lifecycle
  useEffect(() => {
    const savedCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(savedCollapsed);
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  // Effect untuk menjalankan filter setiap kali state filter berubah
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

  // === FETCH DATA ===
  async function fetchData() {
    setLoading(true);
    try {
      const result = await makeAuthenticatedRequest(
        // API Endpoint diubah menjadi SKL
        "/api/log_uploaded/log_skls/list",
        { method: "GET" }
      );
      const arr = Array.isArray(result?.data)
        ? result.data
        : result.data || result || [];
      setLogData(arr);
      // populateDateFilters(arr); // Dihapus/dinonaktifkan
      setFiltered(arr);
      if (selectAllRef.current) selectAllRef.current.checked = false;
    } catch (err) {
      console.error("Fetch error:", err);
      // Gunakan safeOpenModal
      safeOpenModal(
        "error",
        err.message || "Gagal memuat data log.",
        "Kesalahan"
      );
    } finally {
      setLoading(false);
    }
  }

  // Fungsi untuk refresh data dan clear selection
  const onActionSuccess = async () => {
    await fetchData();
    setSelectedIds(new Set()); // Kosongkan selected ids
  };

  // === FILTERS (Disederhanakan/Diperbarui) ===
  function populateDateFilters(data) {
    // Fungsi ini tidak lagi digunakan, FilterLog akan menghitungnya sendiri
  }

  function applyFilters() {
    let arr = [...logData];
    const kw = search.trim().toLowerCase();
    const alasanKw = filterAlasan.trim().toLowerCase();

    if (kw) {
      arr = arr.filter((it) => {
        // Cari di ID/BatchID, NamaFile, atau Keterangan
        const b = (safeGet(it, "BatchID", "batch_id") || "")
          .toString()
          .toLowerCase();
        const n = (safeGet(it, "NamaFile", "nama_file") || "")
          .toString()
          .toLowerCase();
        const a = (safeGet(it, "Keterangan", "keterangan") || "")
          .toString()
          .toLowerCase();

        return b.includes(kw) || n.includes(kw) || a.includes(kw);
      });
    }

    if (alasanKw) {
      arr = arr.filter((it) =>
        (safeGet(it, "Keterangan", "keterangan") || "")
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

    // sort
    if (sortBy === "NamaFileAsc" || sortBy === "NamaFileDesc") {
      arr.sort((a, b) => {
        const ma = (safeGet(a, "NamaFile", "nama_file") || "").toString();
        const mb = (safeGet(b, "NamaFile", "nama_file") || "").toString();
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
    setCurrentPage(1); // Reset halaman ke-1 setelah filter
    setSelectedIds(new Set());
    if (selectAllRef.current) selectAllRef.current.checked = false;
  }

  /* hitung selected items array dari filtered/visible data */
  const selectedItemsArray = Array.from(selectedIds)
    .map((id) => logData.find((r) => (r.ID ?? r.id) === id))
    .filter(Boolean);

  // === Items Per Page & Pagination Logic (Disinkronkan dengan SKL) ===
  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    const tableContainer = document.querySelector(".container-ijazah-table");
    if (tableContainer) tableContainer.scrollTop = 0; // Tambahkan: Kosongkan seleksi saat itemsPerPage berubah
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
  // === Checkbox logic (Disinkronkan dengan SKL) ===

  const toggleSelectAll = (checked) => {
    setSelectedIds((prevSelectedIds) => {
      const newSet = new Set(prevSelectedIds);
      const currentVisibleIds = dataToDisplay
        .map((r) => r.ID ?? r.id)
        .filter(Boolean);

      if (checked) {
        // Tambahkan semua ID yang terlihat ke set
        currentVisibleIds.forEach((id) => newSet.add(id));
      } else {
        // Hapus semua ID yang terlihat dari set
        currentVisibleIds.forEach((id) => newSet.delete(id));
      }

      return newSet;
    });
  };

  useEffect(() => {
    if (selectAllRef.current) {
      // Hitung berapa banyak item yang ditampilkan saat ini yang telah dipilih
      const visibleSelectedCount = dataToDisplay.filter((d) =>
        selectedIds.has(d.ID ?? d.id)
      ).length;
      const totalVisible = dataToDisplay.length; // Indeterminate: Beberapa item terlihat dipilih, tetapi tidak semua

      selectAllRef.current.indeterminate =
        visibleSelectedCount > 0 && visibleSelectedCount < totalVisible; // Checked: Semua item terlihat dipilih DAN ada item yang terlihat

      selectAllRef.current.checked =
        totalVisible > 0 && visibleSelectedCount === totalVisible;
    } // Ketergantungan: selectedIds (untuk count), dataToDisplay (untuk item yang terlihat)
  }, [selectedIds, dataToDisplay]);

  // === 🔥 EXPORT EXCEL HANDLER (DIPERBAIKI) ===
  const handleExport = async (itemsToExport) => {
    // 1. Tentukan data mana yang mau diexport (Selected atau All Filtered)
    const dataToMap =
      Array.isArray(itemsToExport) && itemsToExport.length > 0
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

    // 2. Mapping Data agar SAMA PERSIS dengan Tampilan Tabel
    const excelData = dataToMap.map((item, index) => {
      const uploaderRaw = safeGet(item, "UploadedBy");
      const uploaderText = uploaderRaw === 1 ? "admin" : uploaderRaw || "-";

      // Ambil Tanggal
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
        No: index + 1, // Nomor urut baru untuk Excel
        "Batch ID": safeGet(item, "BatchID", "BatchId") || "-",
        "Nama File": safeGet(item, "NamaFile", "nama_file") || "-",
        Keterangan: safeGet(item, "Keterangan", "keterangan") || "-",
        "Tanggal Upload": formattedDate,
        Uploader: uploaderText,
      };
    });

    // 3. Eksekusi Export
    try {
      await exportLogToExcel(excelData, "Log_Upload_SKL.xlsx");
      safeOpenModal("info", "Data berhasil diekspor ke Excel.", "Berhasil");
    } catch (e) {
      console.error("Export error:", e);
      safeOpenModal("error", "Gagal membuat file Excel.", "Error");
    }
  };

  // Fungsi handleDeleteSingle diperbarui untuk menggunakan safeOpenModal dan endpoint SKL
  async function handleDeleteSingle(id) {
    safeOpenModal(
      "confirm",
      "Yakin ingin menghapus data ini?",
      "Konfirmasi",
      async () => {
        safeOpenModal("loading", "Menghapus data...");
        try {
          await makeAuthenticatedRequest(
            // Endpoint SKL
            `/api/log_uploaded/log_skls/delete/${id}`,
            { method: "DELETE" }
          );

          // 1. Refresh data dan clear selection
          await onActionSuccess();
          // 2. Tutup modal loading
          safeCloseModal();
          // 3. Tampilkan feedback sukses
          safeOpenModal("info", "Data berhasil dihapus.", "Sukses");
        } catch (err) {
          safeCloseModal();
          console.error(err);
          // Tampilkan feedback error
          safeOpenModal(
            "error",
            err.message || "Gagal menghapus data.",
            "Kesalahan"
          );
        }
      }
    );
  }

  // === RENDER TABLE (Diperbarui untuk menggunakan dataToDisplay, startIndex, dan safeGet) ===
  function renderRows() {
    if (loading) {
      return (
        <tr>
          <td colSpan={8}>Memuat data...</td>
          {/* Diperbarui colSpan menjadi 8 */}
        </tr>
      );
    }
    if (!filtered.length) {
      return (
        <tr>
          <td colSpan={8}>Tidak ada data log.</td>
          {/* Diperbarui colSpan menjadi 8 */}
        </tr>
      );
    }

    return dataToDisplay.map((item, idx) => {
      const id = item.ID ?? item.id;

      const displayIndex = startIndex + idx + 1;
      // *** LOGIKA BARU UNTUK CLASS BARIS ***
      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";
      // *************************************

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
          {/* Menggunakan safeGet untuk mengakses properti dengan fleksibel */}
          <td>{safeGet(item, "BatchID", "batch_id")}</td>
          <td>{safeGet(item, "NamaFile", "nama_file")}</td>
          <td className="keterangan">
            <div className="scrollbar-ket">
              {safeGet(item, "Keterangan", "keterangan") || "-"}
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
            {safeGet(item, "UploadedBy") === 1 ? "admin" : ""}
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

  // === RENDER ===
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
            <h1>Log Upload File SKL</h1> {/* Judul diubah ke SKL */}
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
              {/* Diintegrasikan: ItemsPerPageSelector */}
              <ItemsPerPageSelector
                itemsPerPage={itemsPerPage}
                totalFilteredItems={filtered.length}
                onItemsPerPageChange={handleItemsPerPageChange}
              />

              {/* Diintegrasikan: FilterLog (menggantikan dropdown filter lama) */}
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

              {/* Diintegrasikan: ToolbarLogActions (menggantikan tombol Export dan Delete Terpilih lama) */}
              <ToolbarLogActions
                selectedItems={selectedItemsArray}
                deleteEndpoint="/log_uploaded/log_skls/delete/batch"
                onExport={handleExport} // Menggunakan handleExport yang sudah diperbaiki
                onClearSelection={() => setSelectedIds(new Set())}
                onActionSuccess={onActionSuccess}
                openModal={safeOpenModal}
              />
            </div>

            {/* === TABLE === */}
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
                    {/* Header disesuaikan */}
                    <th>Batch Id</th>
                    <th>Nama File</th>
                    <th>Keterangan</th>
                    <th>Tanggal Upload</th>
                    <th>Uploader</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>{renderRows()}</tbody>
              </table>
            </div>

            {/* Diintegrasikan: Pagination */}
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
