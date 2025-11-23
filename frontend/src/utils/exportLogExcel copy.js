// src/utils/exportLogExcel.js
"use client";

import { convertDateToDDMMYYYY } from "./formatter";

/**
 * exportLogToExcel(data, fileName)
 * - mencoba menggunakan library 'xlsx' bila tersedia
 * - jika tidak tersedia, fallback ke CSV UTF-8 BOM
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
  fileName = "data_log_uploaded.xlsx"
) {
  const exportData = (Array.isArray(data) ? data : []).map((item, index) => ({
    No: index + 1,
    "Batch Id": item.BatchId || item.batch_id || "",
    Status: item.Status || item.status || "",
    "Total File": item.TotalFiles || item.total_files || "",
    "File Diproses": item.FilesProcessed || item.files_processed || "",
    "File Sukses": item.FilesSukses || item.files_sukses || "",
    "File Gagal": item.FilesGagal || item.files_gagal || "",
    "Alasan Gagal": item.AlasanGagal || item.message || "",
    "Tanggal Upload": convertDateToDDMMYYYY(
      item.StartTime ||
        item.start_time ||
        item.CreatedAt ||
        item.created_at ||
        ""
    ),
  }));

  try {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data Log Uploaded");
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
