---
sidebar_position: 61
title: Formatter Umum (Tanggal & Text)
sidebar_label: formatter.js
slug: Arsip-Digital/frontend/src/utils/formatter
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/utils/formatter.js`</Highlight>

Utility ini berisi helper kecil yang dipakai untuk konsistensi tampilan UI:

- `convertDateToDDMMYYYY(inputDate)`
- `capitalizeWords(str)`
- `toUpper(str)`

---

## 📅 `convertDateToDDMMYYYY`

Masalah umum di JS: `new Date("YYYY-MM-DD")` bisa bergeser timezone.

Solusi di file ini:

- jika input tidak mengandung `"T"`, maka diubah menjadi:
  - `YYYY-MM-DDT00:00:00`

Lalu hasilnya diformat:

- `DD/MM/YYYY`

Jika input invalid → return `""`.

---

## ✍️ `capitalizeWords`

Mengubah string menjadi kapital di awal kata:

- `"budi santoso"` → `"Budi Santoso"`

---

## 🔠 `toUpper`

Mengubah string ke uppercase (safe untuk null/undefined).

---

## ✅ Full Code (Sumber Utuh)

```js
// === FILE: src/utils/formatter.js ===
// export function convertDateToDDMMYYYY(inputDate) {
//   const date = new Date(inputDate);
//   if (isNaN(date)) return "";
//   const dd = String(date.getDate()).padStart(2, "0");
//   const mm = String(date.getMonth() + 1).padStart(2, "0");
//   const yyyy = date.getFullYear();
//   return `${dd}/${mm}/${yyyy}`;
// }

export function convertDateToDDMMYYYY(inputDate) {
  if (!inputDate) return "";
  const isoDateString = inputDate.includes("T")
    ? inputDate
    : `${inputDate}T00:00:00`;

  const date = new Date(isoDateString);
  if (isNaN(date.getTime())) return "";

  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();

  return `${dd}/${mm}/${yyyy}`;
}

export function capitalizeWords(str) {
  if (!str) return "";
  return str
    .toLowerCase()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
export function toUpper(str) {
  return (str || "").toUpperCase();
}
```
