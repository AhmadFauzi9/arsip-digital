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
      const key = sortConfig.key;
      const aVal = a[key] ?? (key === "Kelas" ? a.kelas : "") ?? "";
      const bVal = b[key] ?? (key === "Kelas" ? b.kelas : "") ?? "";
      if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }

  return result;
}
