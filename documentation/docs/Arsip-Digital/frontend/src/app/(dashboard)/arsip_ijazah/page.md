---
sidebar_position: 45
title: Halaman Arsip Ijazah
sidebar_label: page.jsx
Slug: Arsip-Digital/frontend/src/app/(dashboard)/arsip_ijazah/page
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/(dashboard)/arsip_ijazah/page.jsx`</Highlight>

File ini adalah **Client Page** untuk menampilkan dan mengelola **daftar Arsip Ijazah** (tabel).
Di sinilah user melakukan aktivitas harian seperti:

- melihat daftar ijazah (`GET /api/ijazah/list`)
- mencari/filter/sort data
- memilih banyak baris (checkbox) untuk aksi bulk
- membuka **EditModal** untuk edit satu / bulk edit
- menjalankan aksi per item melalui `ActionButtons`

---

## 🧭 Posisi di Alur Sistem

```mermaid
flowchart LR
  U[User] --> P[ArsipIjazahPage<br/>page.jsx]
  P -->|GET api('/ijazah/list')| NX[Next.js API Route<br/>/api/ijazah/list]
  NX -->|GET /api/ijazah/list| BE[Backend Go<br/>GetListIjazah]
  BE --> NX --> P
  P -->|Aksi per item| AB[ActionButtons]
  AB -->|dispatch/open| EM[EditModal]
```

---

## 🧩 State Penting di Halaman Ini

1. **Data & tampilan**

- `data`: data mentah dari server
- `filtered`: data setelah filter/sort/search
- `loading`: indikator loading saat fetch

2. **Selection**

- `selectedItems`: daftar item yang di-check (untuk bulk action)

3. **Edit flow**

- `isEditOpen`: status modal edit
- `editItems`: item yang diedit (bisa 1 atau banyak)

4. **Pagination**

- `currentPage`, `itemsPerPage`

5. **Modal**

- state `modal` digunakan untuk modal lokal, namun juga di-_hook_ ke helper global modal via `Modal.initializeHelpers(setModal)` sehingga `safeOpenModal()` dapat bekerja konsisten.

---

## 🔁 Data Fetching: `fetchData()`

Fungsi inti yang memuat data:

- memanggil `makeAuthenticatedRequest(api("/ijazah/list"), { method: "GET" })`
- menormalisasi hasil:
  - jika `result` array → pakai langsung
  - else pakai `result.data` bila ada
- error ditampilkan melalui `safeOpenModal("error", ...)`

Halaman juga melakukan auto-refresh lewat event global:

- mendengarkan `window.addEventListener("reloadArsipIjazah", ...)`
- ketika event diterima, `fetchData()` dipanggil ulang

---

## 🔔 Event: Buka Edit dari Mana Saja

Halaman mendengarkan event custom:

- `openEditIjazah`

Ketika event ini di-dispatch (biasanya dari handler `handleEdit()`), halaman akan:

- mengisi `editItems`
- membuka `EditModal`

Ini desain “decoupled”: komponen tombol aksi tidak perlu tahu state modal edit.

---

## 🧪 Filter/Sort/Search

Halaman memanggil:

- `setSort("Kelas", "asc")` saat mount
- `applyFiltersAndSort(data)` untuk membentuk `filtered`
- `setFilter("search", ...)` saat input search berubah

---

## ✅ Pagination

- Data yang ditampilkan dihitung dari `filtered.slice(startIndex, endIndex)`
- Ada guard agar `currentPage` tidak keluar range ketika total data berubah.

---

## 🧠 Catatan Teknis Penting

1. **Kompatibilitas field backend**  
   Halaman defensif ketika membaca field:

- `TempatLahir || tempat_lahir`
- `TanggalLahir || tanggal_lahir`

2. **Modal: local + global helper**  
   Ada dua gaya modal:

- `openModal/closeModal` untuk kebutuhan lokal
- `safeOpenModal/safeCloseModal` untuk kebutuhan global

3. **Reset seleksi setelah aksi**  
   Setelah bulk/edit sukses, halaman me-reset `selectedItems` agar UI konsisten.

---

## ✅ Full Code (Sumber Utuh)

```jsx
// src/app/arsip-ijazah/page.jsx
"use client";

import { useEffect, useState } from "react";
import EditModal from "@/components/arsip_ijazah/EditModal";
import Modal, { safeOpenModal, safeCloseModal } from "@/components/Modal";
import Pagination from "@/components/Pagination";
import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { api } from "@/utils/config";
import { applyFiltersAndSort, setFilter, setSort } from "@/utils/filterAndSort";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import ActionButtons from "@/components/arsip_ijazah/ActionButtons";
import Filters from "@/components/Filters";
import ToolbarActions from "@/components/arsip_ijazah/ToolbarIjazahActions";

import "@/styles/arsip-ijazah.css";
import "@/styles/style.css";

export default function ArsipIjazahPage() {
  const [data, setData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState([]);

  // modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editItems, setEditItems] = useState([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // === FUNGSI HELPER MODAL LOKAL ===
  const openModal = (type, message, title = "", onConfirm = null) => {
    setModal({ isOpen: true, type, title, message, onConfirm });
  };
  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));

  const handleValidationError = (message) => {
    safeCloseModal();
    const displayMessage = message;
    safeOpenModal("error", displayMessage, "Validasi Gagal");
  };

  useEffect(() => {
    try {
      if (Modal.initializeHelpers) Modal.initializeHelpers(setModal);
    } catch (e) {
      console.warn("Modal.initializeHelpers not available yet:", e);
    }
  }, []);

  // === Fungsi fetchData Global ===
  async function fetchData() {
    setLoading(true);
    try {
      const result = await makeAuthenticatedRequest(api("/ijazah/list"), {
        method: "GET",
      });
      const arr = Array.isArray(result) ? result : result?.data ?? [];
      setData(arr);
    } catch (err) {
      console.error("Gagal fetch arsip ijazah:", err);
      safeOpenModal(
        "error",
        err?.message || "Gagal memuat data arsip.",
        "Peringatan"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setSort("Kelas", "asc");
    fetchData();

    const handleAutoRefresh = () => {
      console.log("Menerima sinyal refresh otomatis...");
      fetchData();
    };
    window.addEventListener("reloadArsipIjazah", handleAutoRefresh);

    return () => {
      window.removeEventListener("reloadArsipIjazah", handleAutoRefresh);
    };
  }, []);

  useEffect(() => {
    setFiltered(applyFiltersAndSort(data));
  }, [data]);

  // Event listener for CustomEvent openEditIjazah
  useEffect(() => {
    const listener = (e) => {
      console.log("openEditIjazah event received:", e.detail);
      const detail = e.detail;
      if (!detail) return;
      const items = Array.isArray(detail) ? detail : [detail];
      setEditItems(items);
      setIsEditOpen(true);
    };
    window.addEventListener("openEditIjazah", listener);
    return () => window.removeEventListener("openEditIjazah", listener);
  }, []);

  const handleSearch = (e) => {
    setFilter("search", e.target.value);
    setFiltered(applyFiltersAndSort(data));
    setCurrentPage(1);
  };

  const closeEditModal = () => {
    setIsEditOpen(false);
    setEditItems([]);
  };

  // Fungsi ini HANYA bertugas merefresh data setelah EditModal selesai bekerja
  const handleEditSuccess = async () => {
    closeEditModal();
    setSelectedItems([]); // Reset seleksi
    await fetchData(); // Refresh data dari server
  };

  const onActionSuccess = async () => {
    await fetchData();
    setSelectedItems([]);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    const tableContainer = document.querySelector(".container-ijazah-table");
    if (tableContainer) {
      tableContainer.scrollTop = 0;
    }
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
  };

  const totalItems = filtered.length;
  const itemsPerPageToUse = itemsPerPage > 0 ? itemsPerPage : totalItems;
  const totalPages = Math.ceil(totalItems / itemsPerPageToUse);

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    } else if (currentPage === 0 && totalPages > 0) {
      setCurrentPage(1);
    } else if (totalPages === 0) {
      setCurrentPage(1);
    }
  }, [filtered.length, totalPages, itemsPerPageToUse]);

  const startIndex = (currentPage - 1) * itemsPerPageToUse;
  const endIndex = startIndex + itemsPerPageToUse;
  const dataToDisplay = filtered.slice(startIndex, endIndex);

  function renderRows() {
    if (loading) {
      return (
        <tr>
          <td colSpan={13}>Memuat data...</td>
        </tr>
      );
    }
    if (!totalItems) {
      return (
        <tr>
          <td colSpan={13}>Tidak ada data ijazah</td>
        </tr>
      );
    }

    return dataToDisplay.map((item, index) => {
      const displayIndex = startIndex + index + 1;
      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";
      const tempat = item.TempatLahir || item.tempat_lahir || "";
      const tanggal = item.TanggalLahir || item.tanggal_lahir || "";
      const ttl = [tempat, convertDateToDDMMYYYY(tanggal)]
        .filter(Boolean)
        .join(", ");

      return (
        <tr key={item.ID || index} className={rowClass}>
          <td>
            <input
              type="checkbox"
              className="select-item"
              checked={selectedItems.some((s) => s.ID === item.ID)}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedItems([...selectedItems, item]);
                } else {
                  setSelectedItems(
                    selectedItems.filter((s) => s.ID !== item.ID)
                  );
                }
              }}
            />
          </td>
          <td className="nomor">{displayIndex}</td>
          <td className="keterangan">{item.NamaSiswa}</td>
          <td className="nisn">{item.NISN}</td>
          <td className="kelas">{item.Kelas}</td>
          <td className="ttl">{ttl}</td>
          <td className="tahun-lulus">{item.TahunLulus}</td>
          <td className="no-ijazah">{item.NoIjazah}</td>
          <td className="no-keputusan">{item.NoKeputusan}</td>
          <td className="keterangan">
            <div className="scrollbar-ket">{item.Keterangan || "-"}</div>
          </td>
          <ActionButtons
            item={item}
            context="archive"
            onActionSuccess={onActionSuccess}
          />
        </tr>
      );
    });
  }

  return (
    <div className="arsip-ijazah-body">
      <div className="container">
        <div className="card-header">
          <img
            src="/icons/archive-black.svg"
            alt="Arsip icons"
            className="icons"
          />
          <div className="title">
            <h1>Arsip Ijazah</h1>
          </div>
          <div className="title">
            <div className="container-search">
              <input
                type="text"
                id="searchInput"
                placeholder="Cari Nama/NISN/Kelas/TTL/Tahun Lulus/No Ijazah..."
                onChange={handleSearch}
              />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="container-table">
            <div className="filters">
              <Filters
                data={data}
                onFiltered={(newFilteredData) => {
                  setFiltered(newFilteredData);
                  setCurrentPage(1);
                  if (itemsPerPage === filtered.length) {
                    setItemsPerPage(newFilteredData.length);
                  }
                }}
                itemsPerPage={itemsPerPage}
                totalFilteredItems={filtered.length}
                onItemsPerPageChange={handleItemsPerPageChange}
              />
              <ToolbarActions
                selectedItems={selectedItems}
                onBulkEdit={(items) => {
                  if (!items.length) {
                    safeOpenModal(
                      "info",
                      "Pilih minimal 1 item untuk diedit",
                      "Peringatan"
                    );
                    return;
                  }
                  setEditItems(items);
                  setIsEditOpen(true);
                }}
                onClearSelection={() => setSelectedItems([])}
                onActionSuccess={onActionSuccess}
                openModal={openModal}
              />
            </div>

            <div className="container-ijazah-table">
              <table className="ijazah-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        id="selectAll"
                        checked={
                          selectedItems.length > 0 &&
                          dataToDisplay.length > 0 &&
                          dataToDisplay.every((d) =>
                            selectedItems.some((s) => s.ID === d.ID)
                          )
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            const itemsToAdd = dataToDisplay.filter(
                              (d) => !selectedItems.some((s) => s.ID === d.ID)
                            );
                            setSelectedItems([...selectedItems, ...itemsToAdd]);
                          } else {
                            const itemsToRemoveIds = new Set(
                              dataToDisplay.map((d) => d.ID)
                            );
                            setSelectedItems(
                              selectedItems.filter(
                                (s) => !itemsToRemoveIds.has(s.ID)
                              )
                            );
                          }
                        }}
                      />
                    </th>
                    <th>No</th>
                    <th>Nama</th>
                    <th>NISN</th>
                    <th>Kelas</th>
                    <th>TTL</th>
                    <th>Tahun Lulus</th>
                    <th>No Ijazah</th>
                    <th>No Keputusan</th>
                    <th>Keterangan</th>
                    <th colSpan={3}>Aksi</th>
                  </tr>
                </thead>
                <tbody id="tbody">{renderRows()}</tbody>
              </table>
            </div>
            <Pagination
              totalItems={totalItems}
              itemsPerPage={itemsPerPageToUse}
              currentPage={currentPage}
              onPageChange={handlePageChange}
            />
          </div>
        </div>
      </div>
      <EditModal
        isOpen={isEditOpen}
        onClose={closeEditModal}
        items={editItems}
        onRefresh={handleEditSuccess}
        onError={handleValidationError}
      />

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
```
