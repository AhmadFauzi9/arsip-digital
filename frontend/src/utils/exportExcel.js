// src/utils/downloadExcel.js
"use client";

/**
 * exportIjazahToExcel(data, fileName)
 * - mencoba menggunakan library 'xlsx' bila tersedia
 * - jika tidak tersedia, fallback ke CSV download (Excel-friendly, UTF-8 BOM)
 *
 * Data format expected: array of objects dengan field seperti:
 * { NamaSiswa, NISN, Kelas, TempatLahir, TanggalLahir, TahunLulus, NoIjazah, Keterangan }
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
  if (isNaN(date)) return inputDate; // jika bukan date, kembalikan apa adanya
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function makeExportRows(data) {
  return data.map((item, index) => ({
    No: index + 1,
    "Nama Siswa": toUpper(item.NamaSiswa || item.nama_siswa),
    NISN: item.NISN || "",
    Kelas: toUpper(item.Kelas || item.kelas || ""),
    "Tempat, Tgl Lahir": `${capitalizeWords(
      item.TempatLahir || item.tempat_lahir || ""
    )}${
      item.TanggalLahir || item.tanggal_lahir
        ? ", " + convertDateToDDMMYYYY(item.TanggalLahir || item.tanggal_lahir)
        : ""
    }`,
    "Tahun Lulus": item.TahunLulus || item.tahun_kelulusan || "",
    "No Ijazah": item.NoIjazah || item.no_ijazah || "-",
    "No Keputusan": item.NoKeputusan || item.no_keputusan || "-",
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
    // jika mengandung quote atau koma atau newline => quote dan escape quotes
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const header = keys.join(",");
  const lines = rows.map((r) => keys.map((k) => escape(r[k])).join(","));
  return [header, ...lines].join("\r\n");
}

/**
 * Public function
 */
export async function exportIjazahToExcel(
  data = [],
  fileName = "data_ijazah.xlsx"
) {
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
  // coba import xlsx secara dinamis bila tersedia
  try {
    // dynamic import: jika 'xlsx' terpasang, kita gunakan untuk bikin .xlsx
    const XLSX = await import("xlsx");
    // convert rows to worksheet
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data Ijazah");
    // write file (browser)
    if (XLSX.writeFile) {
      // jika tersedia, pakai writeFile (paling sederhana)
      XLSX.writeFile(wb, fileName);
      return;
    }
    // fallback manual: convert to binary and download
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([wbout], { type: "application/octet-stream" });
    downloadBlob(blob, fileName, "application/octet-stream");
    return;
  } catch (err) {
    // jika import gagal / module tidak tersedia -> fallback ke CSV
    // buat CSV dengan BOM supaya Excel Windows membaca UTF-8 dengan benar
    const csv = toCsvString(rows);
    const bom = "\uFEFF"; // UTF-8 BOM
    downloadBlob(
      bom + csv,
      fileName.replace(/\.xlsx?$/i, ".csv"),
      "text/csv;charset=utf-8;"
    );
    return;
  }
}
