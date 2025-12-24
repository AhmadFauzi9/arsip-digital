---
sidebar_position: 60
title: Mesin Filter, Search, dan Sort Arsip Ijazah
sidebar_label: filterAndSort.js
slug: Arsip-Digital/frontend/src/utils/filterAndSort
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/utils/filterAndSort.js`</Highlight>

File ini adalah “engine” global untuk:

- filter (`kelas`, `tahun`, `keterangan`)
- search (nama/no ijazah/nisn/kelas/ttl/tahun)
- sort (berdasarkan `key` + `direction`)

Dipakai oleh komponen UI seperti `Filters.jsx` dan beberapa aksi setelah operasi (mis. `resetFiltersAndDom()` dipanggil oleh `ActionButtons.jsx` / toolbar).

---

## 🧩 State Global (Module-level)

Karena variabelnya berada di level module:

- `activeFilters`
- `sortConfig`

Maka state filter/sort akan **persist** selama tab berjalan (single-page lifecycle).  
Ini membuat UI konsisten saat user pindah/pindah komponen, tapi juga berarti:

- perlu reset eksplisit ketika dataset berubah besar (file ini sudah menyediakan reset).

---

## 🧾 API yang Disediakan

| Fungsi                      | Tujuan                                                 |
| --------------------------- | ------------------------------------------------------ |
| `setFilter(type, value)`    | set salah satu filter: `kelas/tahun/keterangan/search` |
| `setSort(key, direction)`   | set konfigurasi sort                                   |
| `resetFilters()`            | reset state filter + sort (tanpa DOM)                  |
| `resetFiltersAndDom()`      | reset state + bersihkan kontrol DOM by id              |
| `applyFiltersAndSort(data)` | terapkan filter+search+sort ke array data              |

---

## 🧼 `resetFiltersAndDom()` (Safety)

Fungsi ini:

- memanggil `resetFilters()`
- jika di server (`window` undefined) → return
- mencari element DOM dengan id:
  - `sortSelect`, `filterKelas`, `filterTahun`, `filterKeterangan`, `searchInput`
- mengosongkan nilai, lalu trigger event:
  - `change` untuk `<select>`
  - `input` untuk `<input>/<textarea>`

Tujuannya: mencegah mismatch antara state global & tampilan UI.

---

## 🔎 Search Fields

Search menggabungkan beberapa field:

- `nama` atau `NamaSiswa`
- `no_ijazah` atau `NoIjazah`
- `nisn` atau `NISN`
- `kelas` atau `Kelas`
- `tahun_kelulusan` atau `TahunLulus`
- TTL: `tempat_lahir/TempatLahir` + `tanggal_lahir/TanggalLahir`

---

## ⚠️ Catatan Sort

Sort saat ini menggunakan:

```js
const aVal = a[sortConfig.key] || "";
```

Artinya `sortConfig.key` harus match **key yang ada di object** yang dipassing.  
Jika UI set sort `"Kelas"` tapi data yang dipassing adalah `{ kelas: "X" }`, sorting tidak bekerja.

Solusi umum:

- normalisasi data sebelum masuk filter/sort, atau
- ubah sort engine agar bisa mapping alias (`Kelas` ↔ `kelas`).

---

## ✅ Full Code (Sumber Utuh)

```js
// src/utils/filterAndSort.js

let activeFilters = {
  kelas: null,
  tahun: null,
  keterangan: null,
  search: "",
};

let sortConfig = {
  key: null,
  direction: "asc",
};

// Setter dari UI (opsional)
export function setFilter(type, value) {
  if (activeFilters.hasOwnProperty(type)) {
    activeFilters[type] = value;
  }
}

export function setSort(key, direction = "asc") {
  sortConfig = { key, direction };
}

// Reset filter & sort ke default (non-DOM)
export function resetFilters() {
  activeFilters = {
    kelas: null,
    tahun: null,
    keterangan: null,
    search: "",
  };
  sortConfig = {
    key: null,
    direction: "asc",
  };
}

// Reset filter state _dan_ bersihkan kontrol DOM bila ada (safety: hanya di client)
export function resetFiltersAndDom() {
  resetFilters();
  if (typeof window === "undefined") return;
  try {
    const ids = [
      "sortSelect",
      "filterKelas",
      "filterTahun",
      "filterKeterangan",
      "searchInput",
    ];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const tag = el.tagName?.toLowerCase();
      if (tag === "select") {
        el.selectedIndex = 0;
        // dispatch change so any React onChange can pick it up if needed
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (tag === "input" || tag === "textarea") {
        el.value = "";
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  } catch (e) {
    // jangan crash aplikasi kalau DOM tidak ditemukan atau error
    // (log untuk debugging)
    // console.warn("resetFiltersAndDom failed:", e);
  }
}

// Apply semua filter dan sort ke data ijazah
export function applyFiltersAndSort(data = []) {
  let result = [...data];

  // Filter kelas
  if (activeFilters.kelas && activeFilters.kelas !== "all") {
    result = result.filter(
      (item) => (item.kelas || item.Kelas) === activeFilters.kelas
    );
  }

  // Filter tahun
  if (activeFilters.tahun && activeFilters.tahun !== "all") {
    result = result.filter(
      (item) =>
        String(item.tahun_kelulusan || item.TahunLulus) ===
        String(activeFilters.tahun)
    );
  }

  // Filter keterangan
  if (activeFilters.keterangan && activeFilters.keterangan.trim() !== "") {
    const ket = activeFilters.keterangan.toLowerCase();
    result = result.filter((item) =>
      (item.keterangan || item.Keterangan || "-").toLowerCase().includes(ket)
    );
  }

  // Search by nama / no ijazah / nisn / kelas / ttl / tahun lulus
  if (activeFilters.search && activeFilters.search.trim() !== "") {
    const s = activeFilters.search.toLowerCase();
    result = result.filter((item) => {
      const nama = (item.nama || item.NamaSiswa || "").toLowerCase();
      const noIjazah = (item.no_ijazah || item.NoIjazah || "").toLowerCase();
      const nisn = (item.nisn || item.NISN || "").toLowerCase();
      const kelas = (item.kelas || item.Kelas || "").toLowerCase();
      const tahunLulus = String(
        item.tahun_kelulusan || item.TahunLulus || ""
      ).toLowerCase();

      const tempat = (
        item.tempat_lahir ||
        item.TempatLahir ||
        ""
      ).toLowerCase();
      const tanggal = (
        item.tanggal_lahir ||
        item.TanggalLahir ||
        ""
      ).toLowerCase();
      const ttl = [tempat, tanggal].filter(Boolean).join(" ");

      return (
        nama.includes(s) ||
        noIjazah.includes(s) ||
        nisn.includes(s) ||
        kelas.includes(s) ||
        tahunLulus.includes(s) ||
        ttl.includes(s)
      );
    });
  }

  // Sort
  if (sortConfig.key) {
    result.sort((a, b) => {
      const aVal = a[sortConfig.key] || "";
      const bVal = b[sortConfig.key] || "";
      if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }

  return result;
}
```
