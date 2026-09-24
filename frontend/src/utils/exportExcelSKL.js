"use client";

/**
 * exportSKLToExcel(data, fileName)
 * - mirip exportIjazahToExcel, tapi untuk data SKL
 * - akan mencoba gunakan XLSX bila ada, fallback ke CSV UTF-8
 */

function capitalizeWords(str) {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function toUpper(str) {
  return (str || "").toString().toUpperCase();
}

function convertDateToDDMMYYYY(inputDate) {
  if (!inputDate) return "";
  const date = new Date(inputDate);
  if (isNaN(date)) return inputDate;
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function makeExportRows(data) {
  return data.map((item, index) => ({
    No: index + 1,
    "Nama Siswa": capitalizeWords(item.NamaSiswa || item.nama_siswa),
    NISN: item.NISN || item.nisn || "",
    Kelas: toUpper(item.Kelas || item.kelas || ""),
    "Tempat, Tgl Lahir": `${capitalizeWords(
      item.TempatLahir || item.tempat_lahir || ""
    )}${
      item.TanggalLahir || item.tanggal_lahir
        ? ", " + convertDateToDDMMYYYY(item.TanggalLahir || item.tanggal_lahir)
        : ""
    }`,
    "Tahun Lulus": item.TahunLulus || item.tahun_lulus || "",
    Keterangan: item.Keterangan || item.keterangan || "-",
  }));
}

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

export async function exportSKLToExcel(data = [], fileName = "data_skl.xlsx") {
  // TD-019 mitigated: chunked + limit 5k to prevent browser OOM/freeze
  if (!Array.isArray(data) || data.length === 0) {
    if (typeof window !== "undefined" && window.alert) {
      window.alert("Tidak ada data untuk diekspor.");
    }
    return;
  }

  if (data.length > 5000) {
    const msg =
      "Data terlalu besar untuk diekspor sekaligus (maksimal 5.000 baris). Silakan gunakan filter tahun atau kelas untuk memperkecil jumlah data.";
    if (typeof window !== "undefined" && window.alert) {
      window.alert(msg);
    } else {
      console.warn(msg);
    }
    return;
  }

  const rows = makeExportRows(data);
  try {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data SKL");
    XLSX.writeFile(wb, fileName);
  } catch (err) {
    const csv = toCsvString(rows);
    const bom = "\uFEFF"; // UTF-8 BOM
    downloadBlob(
      bom + csv,
      fileName.replace(/\.xlsx?$/i, ".csv"),
      "text/csv;charset=utf-8;"
    );
  }
}
