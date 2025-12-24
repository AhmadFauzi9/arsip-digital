---
sidebar_position: 59
title: Export Data Ijazah ke Excel atau CSV
sidebar_label: exportExcel.js
slug: Arsip-Digital/frontend/src/utils/exportExcel
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/utils/exportExcel.js`</Highlight>

Utility ini menyediakan fungsi:

- `exportIjazahToExcel(data, fileName)`

Tujuan utamanya: **export data Arsip Ijazah** menjadi file yang bisa dibuka di Excel.

Strateginya:

1. **Jika library `xlsx` tersedia** → export benar-benar `.xlsx` (sheet "Data Ijazah")
2. **Jika `xlsx` tidak tersedia** → fallback ke **CSV** (Excel-friendly) dengan **UTF-8 BOM** supaya karakter Indonesia tidak berantakan di Excel Windows.

---

## 🧾 Kontrak Input

Parameter:

- `data`: array of object (record ijazah)
- `fileName`: default `"data_ijazah.xlsx"`

Field yang dipakai (fleksibel casing):

- Nama: `NamaSiswa`
- NISN: `NISN`
- Kelas: `Kelas` / `kelas`
- TempatLahir: `TempatLahir` / `tempat_lahir`
- TanggalLahir: `TanggalLahir` / `tanggal_lahir`
- TahunLulus: `TahunLulus` / `tahun_kelulusan`
- NoIjazah: `NoIjazah` / `no_ijazah`
- NoKeputusan: `NoKeputusan` / `no_keputusan`
- Keterangan: `Keterangan` / `keterangan`

---

## 🧩 Alur Transformasi Data

1. `makeExportRows(data)` membentuk row export:

- menambahkan kolom `No` (index + 1)
- format "Tempat, Tgl Lahir" menjadi satu kolom
- tanggal diformat `DD-MM-YYYY`
- fallback `"-"` untuk No Ijazah / No Keputusan / Keterangan jika kosong

2. Jika `xlsx` ada:

- `XLSX.utils.json_to_sheet(rows)`
- `XLSX.utils.book_new()` + append sheet
- `XLSX.writeFile(wb, fileName)` (atau fallback blob)

3. Jika gagal import:

- `toCsvString(rows)` + BOM `\uFEFF`
- download CSV dengan nama `fileName` yang diubah jadi `.csv`

---

## 🧠 Kenapa pakai BOM?

Excel Windows sering membaca CSV sebagai ANSI jika tanpa BOM. Dengan BOM, Excel lebih konsisten membaca UTF-8.

---

## ✅ Full Code (Sumber Utuh)

```js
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
    "Nama Siswa": capitalizeWords(item.NamaSiswa),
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
```
