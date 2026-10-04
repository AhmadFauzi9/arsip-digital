// src/app/log-perubahan-ijazah/page.jsx
"use client";

import { useEffect, useState, useRef } from "react";
// Import komponen helper dan modal
import Modal, {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import { exportLogToExcel } from "@/utils/exportLogExcel";
import Pagination from "@/components/Pagination";
import ToolbarLogActions from "@/components/logs/ToolbarLogActions";
import ItemsPerPageSelector from "@/components/ItemsPerPageSelector";
import FilterLog from "@/components/logs/FilterLog";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Icon from "@/components/ui/Icon";

import "@/styles/arsip-ijazah.css";

const formatDateTime = (dateStr) => {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr);
    return (
      d.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }) + " WIB"
    );
  } catch {
    return dateStr;
  }
};

// Helper safeGet (dipertahankan)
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

// *** FUNGSI HELPER getCellValue (Dipertahankan dan Disesuaikan) ***
/**
 * Membandingkan nilai 'sebelum' dan 'sesudah' untuk tampilan tabel.
 */
function getCellValue(valueBefore, valueAfter, isBefore, isDate = false) {
  let valB = valueBefore;
  let valA = valueAfter;

  if (isDate === true) {
    // PERBAIKAN ERROR: Pastikan nilai dikonversi ke string kosong jika null/undefined
    const valBStr = String(valB || "");
    const valAStr = String(valA || "");

    const isZeroDateB = valBStr.startsWith("0001-01-01");
    const isZeroDateA = valAStr.startsWith("0001-01-01");

    valB = isZeroDateB ? "" : convertDateToDDMMYYYY(valB);
    valA = isZeroDateA ? "" : convertDateToDDMMYYYY(valA);
  }

  // Handle Nilai Tempat/Tanggal Lahir (gabungan)
  if (isDate === "combined") {
    const tempatB = valueBefore.tempat || "";
    const tglB = valueBefore.tgl || "";
    const tempatA = valueAfter.tempat || "";
    const tglA = valueAfter.tgl || "";

    // Asumsi convertDateToDDMMYYYY memiliki penanganan untuk GORM zero date.
    const tglBFormatted = convertDateToDDMMYYYY(tglB, false, true);
    const tglAFormatted = convertDateToDDMMYYYY(tglA, false, true);

    const fullValB = `${tempatB || "-"}, ${tglBFormatted || "-"}`;
    const fullValA = `${tempatA || "-"}, ${tglAFormatted || "-"}`;

    const isIdentical = fullValB === fullValA;

    const resultB = tempatB || tglB ? fullValB : "-";

    if (isIdentical) {
      return isBefore ? resultB : "-";
    }
    return isBefore ? resultB : fullValA;
  }

  // Logika Umum
  const isIdentical =
    String(valB || "").toString() === String(valA || "").toString();

  if (isIdentical) {
    return isBefore ? valB || "-" : "-";
  } else {
    return isBefore ? valB || "-" : valA || "-";
  }
}

// *** FUNGSI HELPER checkIsDifferent (Disesuaikan) ***
/**
 * Memeriksa apakah nilai sebelum dan sesudah berbeda, menggunakan logika yang sama dengan getCellValue.
 * Digunakan untuk menentukan styling warna.
 */
function checkIsDifferent(valueBefore, valueAfter, isDate = false) {
  let valB = valueBefore;
  let valA = valueAfter;

  if (isDate === true) {
    // Penanganan Tanggal
    const valBStr = String(valB || "");
    const valAStr = String(valA || "");

    const isZeroDateB = valBStr.startsWith("0001-01-01");
    const isZeroDateA = valAStr.startsWith("0001-01-01");

    // Jika keduanya adalah GORM zero date, mereka dianggap SAMA (tidak berbeda)
    if (isZeroDateB && isZeroDateA) return false;

    // Jika salah satunya zero date, mereka berbeda
    if (isZeroDateB !== isZeroDateA) return true;

    // Bandingkan string tanggal (tanpa konversi format, hanya perbandingan mentah)
    return valBStr.toString() !== valAStr.toString();
  }

  // Handle Nilai Tempat/Tanggal Lahir (gabungan)
  if (isDate === "combined") {
    const tempatB = valueBefore.tempat || "";
    const tglB = valueBefore.tgl || "";
    const tempatA = valueAfter.tempat || "";
    const tglA = valueAfter.tgl || "";

    // Perbedaan terjadi jika tempat atau tanggal mentah berbeda
    return tempatB !== tempatA || tglB !== tglA;
  }

  // Logika Umum
  // Bandingkan sebagai string setelah memastikan nilai null/undefined menjadi string kosong
  return String(valB || "").toString() !== String(valA || "").toString();
}

function renderDiffValue(val, isDifferent, isBefore) {
  const isDash = val === "-" || val === "" || val === null || val === undefined;
  if (isDash) {
    return <span className="text-slate-400 opacity-40 font-normal">-</span>;
  }
  if (!isDifferent) {
    return <span className="text-slate-400 font-normal">{val}</span>;
  }
  if (isBefore) {
    return <span className="text-rose-600 font-medium">{val}</span>;
  }
  return <span className="text-indigo-600 font-semibold">{val}</span>;
}

const logPerubahanHeaders = [
  "ID",
  "NISN Sebelum",
  "NISN Sesudah",
  "Nama Sebelum",
  "Nama Sesudah",
  "Tempat Lahir Sebelum",
  "Tempat Lahir Sesudah",
  "Tanggal Lahir Sebelum",
  "Tanggal Lahir Sesudah",
  "Kelas Sebelum",
  "Kelas Sesudah",
  "Tahun Lulus Sebelum",
  "Tahun Lulus Sesudah",
  "Keterangan Sebelum",
  "Keterangan Sesudah",
  "No Ijazah Sebelum",
  "No Ijazah Sesudah",
  "No Keputusan Sebelum",
  "No Keputusan Sesudah",
  "Diperbarui Oleh (ID)",
  "Waktu Perubahan",
];

export default function LogPerubahanIjazahPage() {
  const [logData, setLogData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const selectAllRef = useRef(null);

  // === Filter states ===
  const [filterNISN, setFilterNISN] = useState("");
  const [filterUpdatedBy, setFilterUpdatedBy] = useState("");
  const [filterTahun, setFilterTahun] = useState("");
  const [filterBulan, setFilterBulan] = useState("");
  const [filterTanggal, setFilterTanggal] = useState("");
  const [sortBy, setSortBy] = useState("UpdatedAtDesc");
  const [search, setSearch] = useState("");

  // === Pagination state ===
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
    fetchData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [
    logData,
    filterNISN,
    filterUpdatedBy,
    filterTahun,
    filterBulan,
    filterTanggal,
    sortBy,
    search,
  ]);

  // === FETCH DATA (Dipertahankan) ===
  async function fetchData() {
    setLoading(true);
    const API_ENDPOINT = "/api/log_perubahan_ijazah/list";

    try {
      const result = await makeAuthenticatedRequest(API_ENDPOINT, {
        method: "GET",
      });
      const arr = Array.isArray(result?.data)
        ? result.data
        : result.data || result || [];

      const normalizedArr = arr.map((item) => ({
        ...item,
        id: item.ID || item.id,
        updated_at: item.UpdatedAt || item.updated_at,
      }));

      setLogData(normalizedArr);
      setFiltered(normalizedArr);
      if (selectAllRef.current) selectAllRef.current.checked = false;
    } catch (err) {
      console.error("Fetch error:", err);
      safeOpenModal(
        "error",
        err.message || "Gagal memuat data log perubahan.",
        "Kesalahan",
      );
    } finally {
      setLoading(false);
    }
  }

  // Fungsi untuk refresh data dan clear selection
  const onActionSuccess = async () => {
    setFilterNISN("");
    setFilterUpdatedBy("");
    setFilterTahun("");
    setFilterBulan("");
    setFilterTanggal("");
    setSearch("");

    await fetchData();
    setSelectedIds(new Set());
  };

  // *** Aksi Hapus Single Item ***
  const handleSingleDelete = (id, Nama) => {
    safeOpenModal(
      "confirm",
      buatPesanModal(
        `Apakah Anda yakin ingin menghapus data log perubahan`,
        `${Nama}`,
        ` ?`,
      ),
      "Konfirmasi Hapus",
      async () => {
        safeOpenModal("loading", "Menghapus data...");
        try {
          // Gunakan endpoint batch delete dengan array berisi satu ID
          const API_ENDPOINT = "/api/log_perubahan_ijazah/delete/batch";
          await makeAuthenticatedRequest(API_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: [id] }),
          });

          safeCloseModal();
          await onActionSuccess(); // Refresh data dan clear selection

          safeOpenModal("info", "Data log berhasil dihapus.", "Berhasil");
        } catch (err) {
          safeCloseModal();
          safeOpenModal(
            "error",
            err?.message || "Gagal menghapus data log.",
            "Peringatan",
          );
        }
      },
    );
  };

  // === FILTERS & SEARCH (Dipertahankan) ===
  function applyFilters() {
    let arr = [...logData];
    const kw = search.trim().toLowerCase();
    const nisnKw = filterNISN.trim().toLowerCase();
    const updatedByKw = filterUpdatedBy.trim().toLowerCase();

    // Search di semua kolom Sblm/Ssdh
    if (kw) {
      arr = arr.filter((it) => {
        const fieldsToCheck = [
          safeGet(it, "NISNSebelum", "NISNSesudah"),
          safeGet(it, "NamaSebelum", "NamaSesudah"),
          safeGet(it, "KeteranganSebelum", "KeteranganSesudah"),
          safeGet(it, "NoIjazahSebelum", "NoIjazahSesudah"),
          safeGet(it, "UpdatedBy"),
        ];
        return fieldsToCheck.some((field) =>
          (field || "").toString().toLowerCase().includes(kw),
        );
      });
    }

    if (nisnKw) {
      arr = arr.filter((it) => {
        const sblm = (safeGet(it, "NISNSebelum") || "")
          .toString()
          .toLowerCase();
        const ssdh = (safeGet(it, "NISNSesudah") || "")
          .toString()
          .toLowerCase();
        return sblm.includes(nisnKw) || ssdh.includes(nisnKw);
      });
    }

    if (updatedByKw) {
      arr = arr.filter((it) =>
        (safeGet(it, "UpdatedBy") || "")
          .toString()
          .toLowerCase()
          .includes(updatedByKw),
      );
    }

    // Filter Tanggal Perubahan (menggunakan UpdatedAt/updated_at)
    if (filterTahun || filterBulan || filterTanggal) {
      arr = arr.filter((it) => {
        const t = safeGet(it, "UpdatedAt", "updated_at");
        const dt = new Date(t);
        if (isNaN(dt)) return false;
        return (
          (!filterTahun || dt.getFullYear().toString() === filterTahun) &&
          (!filterBulan || (dt.getMonth() + 1).toString() === filterBulan) &&
          (!filterTanggal || dt.getDate().toString() === filterTanggal)
        );
      });
    }

    // Sorting
    if (sortBy === "UpdatedAtAsc" || sortBy === "UpdatedAtDesc") {
      arr.sort((a, b) => {
        const ta = new Date(safeGet(a, "UpdatedAt", "updated_at") || 0);
        const tb = new Date(safeGet(b, "UpdatedAt", "updated_at") || 0);
        return sortBy === "UpdatedAtAsc" ? ta - tb : tb - ta;
      });
    } else if (sortBy === "NISNAsc" || sortBy === "NISNDesc") {
      arr.sort((a, b) => {
        const ma = (
          safeGet(a, "NISNSesudah") ||
          safeGet(a, "NISNSebelum") ||
          ""
        ).toString();
        const mb = (
          safeGet(b, "NISNSesudah") ||
          safeGet(b, "NISNSebelum") ||
          ""
        ).toString();
        return sortBy === "NISNAsc"
          ? ma.localeCompare(mb)
          : mb.localeCompare(ma);
      });
    }

    setFiltered(arr);
    setCurrentPage(1);
    setSelectedIds(new Set());
    if (selectAllRef.current) selectAllRef.current.checked = false;
  }

  // --- Pagination & Checkbox Logic (Dipertahankan) ---
  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    document.querySelector(".container-ijazah-table")?.scrollTo(0, 0);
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
        selectedIds.has(d.ID ?? d.id),
      ).length;
      const totalVisible = dataToDisplay.length;
      selectAllRef.current.indeterminate =
        visibleSelectedCount > 0 && visibleSelectedCount < totalVisible;
      selectAllRef.current.checked =
        totalVisible > 0 && visibleSelectedCount === totalVisible;
    }
  }, [selectedIds, dataToDisplay]);

  const selectedItemsArray = Array.from(selectedIds)
    .map((id) => logData.find((r) => (r.ID ?? r.id) === id))
    .filter(Boolean);
  // --- END Pagination & Checkbox Logic ---

  // === ACTION HANDLERS (Export - PERBAIKAN UTAMA DI SINI) ===
  const handleExport = async (itemsToExport) => {
    // 1. Tentukan data yang akan diekspor (yang dipilih atau yang difilter)
    const dataToMap =
      Array.isArray(itemsToExport) && itemsToExport.length
        ? itemsToExport
        : filtered;

    if (dataToMap.length === 0) {
      safeOpenModal(
        "info",
        "Tidak ada data yang dapat diekspor. Pilih data atau hapus filter.",
        "Peringatan",
      );
      return;
    }

    // Helper untuk memastikan string kosong "" jika null/undefined
    const str = (val) => String(val || "");

    // Helper untuk format tanggal, mengasumsikan convertDateToDDMMYYYY sudah di-import
    // (gunakan false untuk tanpa waktu, true untuk penanganan zero-date)
    const formatDate = (date) => convertDateToDDMMYYYY(date, false, true);

    // 2. Map data ke struktur yang sesuai dengan header Log Perubahan Ijazah
    const data = dataToMap.map((item) => {
      // Ambil nilai-nilai dengan aman
      const tglLahirSblm = safeGet(item, "TanggalSebelum");
      const tglLahirSsdh = safeGet(item, "TanggalSesudah");
      const updatedAt = safeGet(item, "UpdatedAt", "updated_at");
      const tempatLahirSblm = safeGet(item, "TempatSebelum");
      const tempatLahirSsdh = safeGet(item, "TempatSesudah");

      return {
        ID: str(safeGet(item, "ID", "id")),
        "Nama Sebelum": str(safeGet(item, "NamaSebelum")),
        "Nama Sesudah": str(safeGet(item, "NamaSesudah")),
        "NISN Sebelum": str(safeGet(item, "NISNSebelum")),
        "NISN Sesudah": str(safeGet(item, "NISNSesudah")),
        "Tempat Lahir Sebelum": str(tempatLahirSblm),
        "Tempat Lahir Sesudah": str(tempatLahirSsdh),
        "Tanggal Lahir Sebelum": formatDate(tglLahirSblm),
        "Tanggal Lahir Sesudah": formatDate(tglLahirSsdh),
        "Kelas Sebelum": str(safeGet(item, "KelasSebelum")),
        "Kelas Sesudah": str(safeGet(item, "KelasSesudah")),
        "Tahun Lulus Sebelum": str(safeGet(item, "TahunSebelum")),
        "Tahun Lulus Sesudah": str(safeGet(item, "TahunSesudah")),
        "Keterangan Sebelum": str(safeGet(item, "KeteranganSebelum")),
        "Keterangan Sesudah": str(safeGet(item, "KeteranganSesudah")),
        "No Ijazah Sebelum": str(safeGet(item, "NoIjazahSebelum")),
        "No Ijazah Sesudah": str(safeGet(item, "NoIjazahSesudah")),
        "No Keputusan Sebelum": str(safeGet(item, "NoKeputusanSebelum")),
        "No Keputusan Sesudah": str(safeGet(item, "NoKeputusanSesudah")),
        "Diperbarui Oleh (ID)": str(safeGet(item, "UpdatedBy")),
        "Waktu Perubahan": formatDateTime(
          updatedAt || item.UpdatedAt || item.CreatedAt,
        ),
      };
    });

    // 3. Panggil utilitas yang sekarang sudah generik
    await exportLogToExcel(data, "log_perubahan_ijazah.xlsx");
  };

  // === RENDER TABLE (Diubah untuk menambahkan tombol Aksi) ===
  function renderRows() {
    const COL_SPAN = 21;

    if (loading) {
      return (
        <tr>
          <td
            colSpan={COL_SPAN}
            className="py-8 text-center text-slate-500 font-reg"
          >
            Memuat data riwayat...
          </td>
        </tr>
      );
    }
    if (!filtered.length) {
      return (
        <tr>
          <td
            colSpan={COL_SPAN}
            className="py-8 text-center text-slate-400 font-reg"
          >
            Tidak ada data log perubahan.
          </td>
        </tr>
      );
    }

    return dataToDisplay.map((item, idx) => {
      const id = item.ID ?? item.id;

      const tglLahirSblm = safeGet(item, "TanggalSebelum");
      const tglLahirSsdh = safeGet(item, "TanggalSesudah");
      const tempatLahirSblm = safeGet(item, "TempatSebelum");
      const tempatLahirSsdh = safeGet(item, "TempatSesudah");
      const primaryNISN =
        safeGet(item, "NISNSesudah") || safeGet(item, "NISNSebelum") || "N/A";

      // --- Nilai untuk getCellValue ---
      const nisnSblm = safeGet(item, "NISNSebelum");
      const nisnSsdh = safeGet(item, "NISNSesudah");

      const namaSblm = safeGet(item, "NamaSebelum");
      const namaSsdh = safeGet(item, "NamaSesudah");
      const primaryName =
        safeGet(item, "NamaSebelum") || safeGet(item, "NamaSesudah") || "";

      const kelasSblm = safeGet(item, "KelasSebelum");
      const kelasSsdh = safeGet(item, "KelasSesudah");

      const tahunSblm = safeGet(item, "TahunSebelum");
      const tahunSsdh = safeGet(item, "TahunSesudah");

      const ketSblm = safeGet(item, "KeteranganSebelum");
      const ketSsdh = safeGet(item, "KeteranganSesudah");

      const noIjazahSblm = safeGet(item, "NoIjazahSebelum");
      const noIjazahSsdh = safeGet(item, "NoIjazahSesudah");

      const noKeputusanSblm = safeGet(item, "NoKeputusanSebelum");
      const noKeputusanSsdh = safeGet(item, "NoKeputusanSesudah");

      // --- Cek Perbedaan untuk Styling (BARU) ---
      const isNamaDifferent = checkIsDifferent(namaSblm, namaSsdh);
      const isNisnDifferent = checkIsDifferent(nisnSblm, nisnSsdh);
      const isTtlDifferent = checkIsDifferent(
        { tempat: tempatLahirSblm, tgl: tglLahirSblm },
        { tempat: tempatLahirSsdh, tgl: tglLahirSsdh },
        "combined",
      );
      const isKelasDifferent = checkIsDifferent(kelasSblm, kelasSsdh);
      const isTahunDifferent = checkIsDifferent(tahunSblm, tahunSsdh);
      const isKetDifferent = checkIsDifferent(ketSblm, ketSsdh);
      const isNoIjazahDifferent = checkIsDifferent(noIjazahSblm, noIjazahSsdh);
      const isNoKeputusanDifferent = checkIsDifferent(
        noKeputusanSblm,
        noKeputusanSsdh,
      );

      return (
        <tr
          key={`riwayat-${id ?? "row"}-${idx}`}
          className={`group transition-colors ${
            idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"
          } hover:bg-violet-50/40`}
        >
          {/* 1. Checkbox */}
          <td
            className={`w-[38px] min-w-[38px] max-w-[38px] text-center px-1.5 py-1 border-b border-r border-slate-200 ${
              idx % 2 === 0 ? "bg-white" : "bg-slate-50"
            } group-hover:bg-[#f5f3ff] transition-colors`}
          >
            <input
              type="checkbox"
              className="rounded border-slate-300 text-violet-600 focus:ring-violet-500 cursor-pointer"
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

          {/* 2. No */}
          <td
            className={`w-[42px] min-w-[42px] max-w-[42px] text-center px-1.5 py-1 border-b border-r border-slate-200 ${
              idx % 2 === 0 ? "bg-white" : "bg-slate-50"
            } group-hover:bg-[#f5f3ff] text-xs text-slate-600 font-medium transition-colors`}
          >
            {startIndex + idx + 1}
          </td>

          {/* 3. NAMA SEBELUM */}
          <td
            className={`px-1.5 py-1 border-b border-r border-slate-100 text-start text-xs min-w-[185px] w-[185px] max-w-[200px] ${
              !isNamaDifferent ? "text-st" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(namaSblm, namaSsdh, true),
              isNamaDifferent,
              true,
            )}
          </td>
          {/* 4. NAMA SESUDAH */}
          <td
            className={`px-1.5 py-1 border-b border-r-2 border-slate-200/80 text-start text-xs min-w-[185px] w-[185px] max-w-[200px] ${
              !isNamaDifferent ? "text-start" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(namaSblm, namaSsdh, false),
              isNamaDifferent,
              false,
            )}
          </td>

          {/* 5. NISN SEBELUM */}
          <td
            className={`px-1.5 py-1 border-b border-r border-slate-100 text-xs min-w-[80px] w-[80px] ${
              !isNisnDifferent ? "text-center" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(nisnSblm, nisnSsdh, true),
              isNisnDifferent,
              true,
            )}
          </td>
          {/* 6. NISN SESUDAH */}
          <td
            className={`px-1.5 py-1 border-b border-r-2 border-slate-200/80 text-xs min-w-[80px] w-[80px] ${
              !isNisnDifferent ? "text-center" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(nisnSblm, nisnSsdh, false),
              isNisnDifferent,
              false,
            )}
          </td>

          {/* 7. TTL SEBELUM */}
          <td
            className={`px-1.5 py-1 border-b border-r border-slate-100 text-start text-xs min-w-[200px] w-[200px] max-w-[200px] ${
              !isTtlDifferent ? "text-start" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(
                { tempat: tempatLahirSblm, tgl: tglLahirSblm },
                { tempat: tempatLahirSsdh, tgl: tglLahirSsdh },
                true,
                "combined",
              ),
              isTtlDifferent,
              true,
            )}
          </td>
          {/* 8. TTL SESUDAH */}
          <td
            className={`px-1.5 py-1 border-b border-r-2 border-slate-200/80 text-start text-xs min-w-[200px] w-[200px] max-w-[200px] ${
              !isTtlDifferent ? "text-start" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(
                { tempat: tempatLahirSblm, tgl: tglLahirSblm },
                { tempat: tempatLahirSsdh, tgl: tglLahirSsdh },
                false,
                "combined",
              ),
              isTtlDifferent,
              false,
            )}
          </td>

          {/* 9. KELAS SEBELUM */}
          <td
            className={`px-1 py-1 border-b border-r border-slate-100 text-center text-xs min-w-[85px] w-[85px] ${
              !isKelasDifferent ? "text-center" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(kelasSblm, kelasSsdh, true),
              isKelasDifferent,
              true,
            )}
          </td>
          {/* 10. KELAS SESUDAH */}
          <td
            className={`px-1 py-1 border-b border-r-2 border-slate-200/80 text-center text-xs min-w-[85px] w-[85px] ${
              !isKelasDifferent ? "text-center" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(kelasSblm, kelasSsdh, false),
              isKelasDifferent,
              false,
            )}
          </td>

          {/* 11. TAHUN LULUS SEBELUM */}
          <td className="px-1 py-1 border-b border-r border-slate-100 text-xs text-center min-w-[95px] w-[95px]">
            {renderDiffValue(
              getCellValue(tahunSblm, tahunSsdh, true),
              isTahunDifferent,
              true,
            )}
          </td>
          {/* 12. TAHUN LULUS SESUDAH */}
          <td className="px-1 py-1 border-b border-r-2 border-slate-200/80 text-xs text-center min-w-[95px] w-[95px]">
            {renderDiffValue(
              getCellValue(tahunSblm, tahunSsdh, false),
              isTahunDifferent,
              false,
            )}
          </td>

          {/* 13. KETERANGAN SEBELUM */}
          <td className="px-1.5 py-1 border-b border-r border-slate-100 text-xs min-w-[200px] w-[200px] max-w-[200px]">
            <div
              className={`scrollbar-ket ${!isKetDifferent ? "text-center" : ""}`}
            >
              {renderDiffValue(
                getCellValue(ketSblm, ketSsdh, true),
                isKetDifferent,
                true,
              )}
            </div>
          </td>
          {/* 14. KETERANGAN SESUDAH */}
          <td className="px-1.5 py-1 border-b border-r-2 border-slate-200/80 text-xs min-w-[200px] w-[200px] max-w-[200px]">
            <div
              className={`scrollbar-ket ${!isKetDifferent ? "text-center" : ""}`}
            >
              {renderDiffValue(
                getCellValue(ketSblm, ketSsdh, false),
                isKetDifferent,
                false,
              )}
            </div>
          </td>

          {/* 15. NO IJAZAH SEBELUM */}
          <td
            className={`px-1.5 py-1 border-b border-r border-slate-100 text-xs min-w-[200px] w-[200px] ${
              !isNoIjazahDifferent ? "text-center" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(noIjazahSblm, noIjazahSsdh, true),
              isNoIjazahDifferent,
              true,
            )}
          </td>
          {/* 16. NO IJAZAH SESUDAH */}
          <td
            className={`px-1.5 py-1 border-b border-r-2 border-slate-200/80 text-xs min-w-[200px] w-[200px] ${
              !isNoIjazahDifferent ? "text-center" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(noIjazahSblm, noIjazahSsdh, false),
              isNoIjazahDifferent,
              false,
            )}
          </td>

          {/* 17. NO KEPUTUSAN SEBELUM */}
          <td
            className={`px-1.5 py-1 border-b border-r border-slate-100 text-xs min-w-[200px] w-[200px] ${
              !isNoKeputusanDifferent ? "text-center" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(noKeputusanSblm, noKeputusanSsdh, true),
              isNoKeputusanDifferent,
              true,
            )}
          </td>
          {/* 18. NO KEPUTUSAN SESUDAH */}
          <td
            className={`px-1.5 py-1 border-b border-r-2 border-slate-200/80 text-xs min-w-[200px] w-[200px] ${
              !isNoKeputusanDifferent ? "text-center" : ""
            }`}
          >
            {renderDiffValue(
              getCellValue(noKeputusanSblm, noKeputusanSsdh, false),
              isNoKeputusanDifferent,
              false,
            )}
          </td>

          {/* 19. DIPERBARUI OLEH (ID) */}
          <td className="px-1 py-1 border-b border-r border-slate-100 text-xs text-slate-600 text-center whitespace-nowrap min-w-[62px] w-[62px]">
            {safeGet(item, "UpdatedBy") === 1 ? "admin" : "-" || "-"}
          </td>
          {/* 20. TGL/WAKTU PERUBAHAN */}
          <td className="px-1.5 py-1 border-b border-r border-slate-100 text-xs text-slate-600 text-center whitespace-nowrap min-w-[125px] w-[125px]">
            {formatDateTime(item.UpdatedAt || item.CreatedAt)}
          </td>
          {/* 21. AKSI (Tombol Single Delete) */}
          <td
            className={`w-[48px] min-w-[48px] text-center px-1 py-1 border-b border-slate-200 ${
              idx % 2 === 0 ? "bg-white" : "bg-slate-50"
            } group-hover:bg-[#f5f3ff] transition-colors`}
          >
            <button
              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-100 transition-all duration-150 active:scale-95 inline-flex items-center justify-center cursor-pointer"
              onClick={() => handleSingleDelete(id, primaryName)}
              title={`Hapus log ${primaryName}`}
            >
              <img
                src="/icons/delete-red.svg"
                alt="Hapus"
                className="w-4 h-4"
              />
            </button>
          </td>
        </tr>
      );
    });
  }

  // === RENDER (Dipertahankan) ===
  return (
    <div className="w-full space-y-6">
      {/* HEADER */}
      <div className="glass-card bg-white/85 backdrop-blur-xl rounded-2xl p-4 sm:px-6 sm:py-4 shadow-[0_8px_32px_rgba(0,0,0,0.06)] border border-white/60 flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20 flex-shrink-0">
            <Icon
              src="/icons/event-date-&-time.svg"
              alt="Riwayat"
              className="w-5 h-5 text-white"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-800">Riwayat Ijazah</h1>
            <Breadcrumb />
          </div>
        </div>
        <div className="w-full sm:w-auto flex-1 max-w-sm sm:max-w-xs">
          <input
            type="text"
            id="searchInput"
            className="w-full box-border px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 placeholder-slate-400 focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all shadow-sm"
            placeholder="Cari..."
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
            {/* ItemsPerPageSelector */}
            <ItemsPerPageSelector
              itemsPerPage={itemsPerPage}
              totalFilteredItems={filtered.length}
              onItemsPerPageChange={handleItemsPerPageChange}
            />

            {/* FilterLog */}
            <FilterLog
              data={logData}
              filter={{
                nisn: filterNISN,
                updatedBy: filterUpdatedBy,
                tahun: filterTahun,
                bulan: filterBulan,
                tanggal: filterTanggal,
                alasan: "",
                sortBy: sortBy,
              }}
              onFilterChange={(key, value) => {
                if (key === "nisn") setFilterNISN(value);
                if (key === "updatedBy") setFilterUpdatedBy(value);
                if (key === "tahun") setFilterTahun(value);
                if (key === "bulan") setFilterBulan(value);
                if (key === "tanggal") setFilterTanggal(value);
                if (key === "sortBy") setSortBy(value);
              }}
            />
          </div>

          {/* ToolbarLogActions */}
          <ToolbarLogActions
            selectedItems={selectedItemsArray}
            deleteEndpoint="/log_perubahan_ijazah/delete/batch"
            onExport={handleExport}
            onClearSelection={() => setSelectedIds(new Set())}
            onActionSuccess={onActionSuccess}
            openModal={safeOpenModal}
          />
        </div>

        {/* === TABLE === */}
        <div className="container-table">
          <div className="container-ijazah-table bg-white">
            <table className="ijazah-table w-full border-separate border-spacing-0">
              <thead>
                <tr className="bg-[#ede9fe] border-b border-indigo-200/60">
                  <th
                    rowSpan={2}
                    className="w-[38px] min-w-[38px] max-w-[38px] bg-[#ede9fe] text-center border-r border-b border-indigo-200/60 px-1.5 py-1"
                  >
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      className="rounded border-slate-300 text-violet-600 focus:ring-violet-500 cursor-pointer"
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                    />
                  </th>
                  <th
                    rowSpan={2}
                    className="w-[42px] min-w-[42px] max-w-[42px] bg-[#ede9fe] text-center border-r border-b border-indigo-200/60 text-[11px] font-bold text-indigo-950 uppercase tracking-wider px-1.5 py-1"
                  >
                    No
                  </th>
                  <th
                    colSpan={2}
                    className="text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r-2 border-b border-indigo-200/80 px-1.5 py-1 whitespace-nowrap"
                  >
                    NAMA SISWA
                  </th>
                  <th
                    colSpan={2}
                    className="text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r-2 border-b border-indigo-200/80 px-1.5 py-1 whitespace-nowrap"
                  >
                    NISN
                  </th>
                  <th
                    colSpan={2}
                    className="text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r-2 border-b border-indigo-200/80 px-1.5 py-1 whitespace-nowrap"
                  >
                    TTL
                  </th>
                  <th
                    colSpan={2}
                    className="text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r-2 border-b border-indigo-200/80 px-1 py-1 whitespace-nowrap"
                  >
                    KELAS
                  </th>
                  <th
                    colSpan={2}
                    className="text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r-2 border-b border-indigo-200/80 px-1 py-1 whitespace-nowrap"
                  >
                    TAHUN LULUS
                  </th>
                  <th
                    colSpan={2}
                    className="text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r-2 border-b border-indigo-200/80 px-1.5 py-1 whitespace-nowrap"
                  >
                    KETERANGAN
                  </th>
                  <th
                    colSpan={2}
                    className="text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r-2 border-b border-indigo-200/80 px-1.5 py-1 whitespace-nowrap"
                  >
                    NOMOR IJAZAH
                  </th>
                  <th
                    colSpan={2}
                    className="text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r-2 border-b border-indigo-200/80 px-1.5 py-1 whitespace-nowrap"
                  >
                    NOMOR KEPUTUSAN
                  </th>
                  <th
                    rowSpan={2}
                    className="min-w-[62px] w-[62px] text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r border-b border-indigo-200/60 px-1 py-1 whitespace-nowrap"
                  >
                    UPDATER
                  </th>
                  <th
                    rowSpan={2}
                    className="min-w-[125px] w-[125px] text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-r border-b border-indigo-200/60 px-1.5 py-1 whitespace-nowrap"
                  >
                    Waktu Perubahan
                  </th>
                  <th
                    rowSpan={2}
                    className="w-[48px] min-w-[48px] bg-[#ede9fe] text-center text-xs uppercase font-semibold tracking-wider text-indigo-900/80 border-b border-indigo-200/60 px-1 py-1 whitespace-nowrap"
                  >
                    AKSI
                  </th>
                </tr>
                <tr className="bg-[#ede9fe] border-b border-indigo-200/60">
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r border-indigo-200/60 border-b min-w-[105px] w-[105px] py-1 px-1.5">
                    Sebelum
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r-2 border-indigo-200/80 border-b min-w-[105px] w-[105px] py-1 px-1.5">
                    Sesudah
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r border-indigo-200/60 border-b min-w-[80px] w-[80px] py-1 px-1.5">
                    Sebelum
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r-2 border-indigo-200/80 border-b min-w-[80px] w-[80px] py-1 px-1.5">
                    Sesudah
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r border-indigo-200/60 border-b min-w-[200px] w-[200px] py-1 px-1.5">
                    Sebelum
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r-2 border-indigo-200/80 border-b min-w-[200px] w-[200px] py-1 px-1.5">
                    Sesudah
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r border-indigo-200/60 border-b min-w-[85px] w-[85px] py-1 px-1">
                    Sebelum
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r-2 border-indigo-200/80 border-b min-w-[85px] w-[85px] py-1 px-1">
                    Sesudah
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r border-indigo-200/60 border-b min-w-[95px] w-[95px] py-1 px-1">
                    Sebelum
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r-2 border-indigo-200/80 border-b min-w-[95px] w-[95px] py-1 px-1">
                    Sesudah
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r border-indigo-200/60 border-b min-w-[200px] w-[200px] py-1 px-1.5">
                    Sebelum
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r-2 border-indigo-200/80 border-b min-w-[200px] w-[200px] py-1 px-1.5">
                    Sesudah
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r border-indigo-200/60 border-b min-w-[200px] w-[200px] py-1 px-1.5">
                    Sebelum
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r-2 border-indigo-200/80 border-b min-w-[200px] w-[200px] py-1 px-1.5">
                    Sesudah
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r border-indigo-200/60 border-b min-w-[200px] w-[200px] py-1 px-1.5">
                    Sebelum
                  </th>
                  <th className="text-center text-[11px] font-medium text-indigo-700/80 border-r-2 border-indigo-200/80 border-b min-w-[200px] w-[200px] py-1 px-1.5">
                    Sesudah
                  </th>
                </tr>
              </thead>
              <tbody>{renderRows()}</tbody>
            </table>
          </div>
        </div>

        {/* Pagination */}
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
