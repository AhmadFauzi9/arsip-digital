// src/utils/exportLogExcel.js
"use client";

// Hapus import 'convertDateToDDMMYYYY' karena pemetaan tanggal dilakukan di parent

/**
 * exportLogToExcel(data, fileName)
 * - Fungsi generik. Asumsi: data sudah terpetakan (keys/headers sudah benar) di parent component.
 * - Hanya menambahkan kolom 'No' (nomor urut).
 */
function downloadBlob(content, filename, mime = "text/csv;charset=utf-8;") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function toCsvString(rows) {
  if (!rows || !rows.length) return "";
  const keys = Object.keys(rows[0]);
  const escape = (val) => {
    if (val === null || val === undefined) return "";
    const s = String(val);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const header = keys.join(",");
  const lines = rows.map((r) => keys.map((k) => escape(r[k])).join(","));
  return [header, ...lines].join("\r\n");
}

export async function exportLogToExcel(
  data = [],
  fileName = "data_log.xlsx" // Mengubah default nama file menjadi lebih generik
) {
  // FIX: Hapus pemetaan hardcoded. Buat pemetaan generik yang hanya menambahkan kolom 'No'.
  const exportData = (Array.isArray(data) ? data : []).map((item, index) => {
    // Tambahkan kolom 'No' di awal objek
    const row = { No: index + 1 };
    // Gabungkan dengan semua kolom data yang dikirimkan dari parent
    return { ...row, ...item };
  });

  if (exportData.length === 0) {
    console.warn("Export aborted: Data is empty.");
    return;
  }

  try {
    const XLSX = await import("xlsx");
    // XLSX.utils.json_to_sheet menggunakan kunci dari exportData sebagai header
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data Log"); // Nama sheet generik
    XLSX.writeFile(wb, fileName);
  } catch (err) {
    console.warn("⚠️ XLSX tidak tersedia, fallback ke CSV:", err.message);
    const csv = toCsvString(exportData);
    const bom = "\uFEFF";
    downloadBlob(
      bom + csv,
      fileName.replace(/\\.xlsx?$/i, ".csv"),
      "text/csv;charset=utf-8;"
    );
  }
}
