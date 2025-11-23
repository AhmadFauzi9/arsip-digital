// FILE: src/app/skl/page.jsx
"use client";

import React, { useEffect, useState } from "react";
import EditModalSkl from "@/components/arsip_skl/EditModalSKL";
import Pagination from "@/components/Pagination";
import Modal, {
  buatPesanModal,
  safeOpenModal,
  safeCloseModal,
} from "@/components/Modal";
import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { applyFiltersAndSort, setFilter, setSort } from "@/utils/filterAndSort";
import ActionButtonsSKL from "@/components/arsip_skl/ActionButtonsSKL";
import Filters from "@/components/Filters";
import ToolbarSKLAction from "@/components/arsip_skl/ToolbarSKLAction";
import { convertDateToDDMMYYYY } from "@/utils/formatter";

import "@/styles/arsip-ijazah.css";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

export default function ListSKLPage() {
  const [data, setData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState([]);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editItems, setEditItems] = useState([]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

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

    const savedCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(savedCollapsed);
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const result = await makeAuthenticatedRequest("/api/skl/list", {
        method: "GET",
      });
      const arr = Array.isArray(result) ? result : result?.data ?? [];
      setData(arr);
      const initialFiltered = applyFiltersAndSort(arr);
      setFiltered(initialFiltered);
      setCurrentPage(1);
    } catch (err) {
      console.error("Gagal fetch SKL:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const listener = (e) => {
      const detail = e.detail;
      if (!detail) return;
      const items = Array.isArray(detail) ? detail : [detail];
      setEditItems(items);
      setIsEditOpen(true);
    };
    window.addEventListener("openEditSKL", listener);
    return () => window.removeEventListener("openEditSKL", listener);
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

  const handleSaveEdited = async (rows) => {
    const errorMessages = [];
    const isBulkUpdate = rows.length > 1;

    safeOpenModal("loading", "Menyimpan perubahan...", "Mohon Tunggu");
    try {
      const hasFile = rows.some((r) => r.File);
      const rowsToUpdate = rows.filter((r) => r.ID || r.id);

      if (rowsToUpdate.length !== rows.length) {
        throw new Error(
          "Terdapat item yang tidak memiliki ID untuk di-update."
        );
      }

      if (hasFile || !isBulkUpdate) {
        console.log(
          "SKL: Menggunakan Single Update Loop (ada file atau 1 item)"
        );

        for (let i = 0; i < rowsToUpdate.length; i++) {
          const r = rowsToUpdate[i];
          const id = r.ID ?? r.id;
          const simplePrefix = `No ${i + 1}`;

          const payload = {
            nama_siswa: (r.NamaSiswa ?? r.nama_siswa ?? "").toString().trim(),
            nisn: (r.NISN ?? r.nisn ?? "").toString().trim(),
            tempat_lahir: (r.TempatLahir ?? r.tempat_lahir ?? "")
              .toString()
              .trim(),
            tanggal_lahir: convertDateToDDMMYYYY(
              r.TanggalLahir ?? r.tanggal_lahir ?? ""
            ),
            kelas: (r.Kelas ?? r.kelas ?? "").toString().trim(),
            tahun_lulus: (r.TahunLulus ?? r.tahun_lulus ?? "")
              .toString()
              .trim(),
            keterangan: (r.Keterangan ?? r.keterangan ?? "").toString().trim(),
          };

          if (r.File) {
            const fd = new FormData();
            Object.keys(payload).forEach((key) => fd.append(key, payload[key]));
            fd.append("file_skl", r.File);

            const url = api(`/skl/update/${id}`);
            const token = getAuthToken();
            const res = await fetch(url, {
              method: "PUT",
              headers: token ? { Authorization: `Bearer ${token}` } : {},
              body: fd,
            });

            if (!res.ok) {
              const text = await res.text().catch(() => "");
              let serverMsg = text;
              try {
                const j = JSON.parse(text);
                serverMsg = j.error || j.message || JSON.stringify(j);
              } catch (e) {}

              if (isBulkUpdate) {
                const bulkErrorMsg = `${simplePrefix}: [${res.status}] ${serverMsg}`;
                errorMessages.push(bulkErrorMsg);
              } else {
                throw new Error(
                  `Gagal menyimpan:\n[${res.status}] ${serverMsg}`
                );
              }
            }
          } else {
            const url = api(`/skl/update/${id}`);
            try {
              await makeAuthenticatedRequest(url, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              });
            } catch (err) {
              if (isBulkUpdate) {
                const bulkErrorMsg = `${simplePrefix}: ${
                  err?.message || "Error tidak diketahui."
                }`;
                errorMessages.push(bulkErrorMsg);
              } else {
                throw new Error(`Gagal menyimpan: ${err?.message || err}`);
              }
            }
          }
        }
      } else {
        console.log("SKL: Menggunakan Batch Update JSON (tidak ada file)");

        const batchPayload = {
          items: rowsToUpdate.map((r) => ({
            id: r.ID ?? r.id,
            nama_siswa: (r.NamaSiswa ?? r.nama_siswa ?? "").toString().trim(),
            nisn: (r.NISN ?? r.nisn ?? "").toString().trim(),
            tempat_lahir: (r.TempatLahir ?? r.tempat_lahir ?? "")
              .toString()
              .trim(),
            tanggal_lahir: convertDateToDDMMYYYY(
              r.TanggalLahir ?? r.tanggal_lahir ?? ""
            ),
            kelas: (r.Kelas ?? r.kelas ?? "").toString().trim(),
            tahun_lulus: (r.TahunLulus ?? r.tahun_lulus ?? "")
              .toString()
              .trim(),
            keterangan: (r.Keterangan ?? r.keterangan ?? "").toString().trim(),
          })),
        };

        const url = api("/skl/update-batch");
        const batchRes = await makeAuthenticatedRequest(url, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(batchPayload),
        });

        if (batchRes.failed_items && batchRes.failed_items.length > 0) {
          batchRes.failed_items.forEach((item) => {
            errorMessages.push(`NISN ${item.nisn || item.id}: ${item.reason}`);
          });
        }
        if (
          (batchRes.success_count ?? 0) === 0 &&
          (batchRes.total_items ?? rowsToUpdate.length) > 0 &&
          errorMessages.length === 0
        ) {
          throw new Error("Semua item dalam batch gagal di-update.");
        }
      }

      if (errorMessages.length > 0) {
        const totalFailed = errorMessages.length;
        const totalSuccess = rowsToUpdate.length - totalFailed;

        const summaryMsg = `Update Selesai: Sukses ${totalSuccess}, Gagal ${totalFailed}.`;

        let errorBody;
        if (totalFailed === 1) {
          errorBody = `Ditemukan eror:\n${errorMessages[0]}`;
        } else {
          const errorList = errorMessages.join("\n- ");
          errorBody = `Detail eror:\n- ${errorList}`;
        }

        await fetchData();
        setSelectedItems([]);
        safeCloseModal();

        safeOpenModal(
          "error",
          `${summaryMsg}\n\n${errorBody}`,
          "Pembaruan Selesai"
        );
        return;
      }

      await fetchData();
      setSelectedItems([]);
      safeCloseModal();
      closeEditModal();
      safeOpenModal("info", "Perubahan berhasil disimpan.", "Berhasil");
    } catch (err) {
      safeCloseModal();
      console.error("handleSaveEdited error:", err);
      const displayMessage =
        err.message.replace(/\n/g, "<br/>") ||
        "Gagal menyimpan perubahan. (Kesalahan jaringan/umum)";
      safeOpenModal("error", displayMessage, "Peringatan");
    } finally {
      setLoading(false);
    }
  };

  const handleClearSelection = () => setSelectedItems([]);

  const onActionSuccess = async () => {
    await fetchData();
    handleClearSelection();
  };

  const toggleSelect = (item) => {
    setSelectedItems((prev) => {
      const exists = prev.some((p) => p.ID === item.ID);
      if (exists) return prev.filter((p) => p.ID !== item.ID);
      return [...prev, item];
    });
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    const tableContainer = document.querySelector(".container-ijazah-table");
    if (tableContainer) {
      tableContainer.scrollTop = 0;
    }
  };

  // === Handler Baru untuk Items Per Page (BARU) ===
  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1); // Selalu reset ke halaman 1 saat mengubah jumlah item per halaman
  };
  // =========================================================================

  // === Logika Slicing Data Disesuaikan (MODIFIKASI) ===
  const totalItems = filtered.length;
  // >>> Gunakan itemsPerPage dari state, dan pastikan nilainya valid (minimal 1) <<<
  const itemsPerPageToUse = itemsPerPage > 0 ? itemsPerPage : totalItems;
  const totalPages = Math.ceil(totalItems / itemsPerPageToUse);

  // Pastikan currentPage tidak melebihi totalPages setelah filtering
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    } else if (currentPage === 0 && totalPages > 0) {
      setCurrentPage(1);
    } else if (totalPages === 0) {
      setCurrentPage(1); // Reset ke 1 jika tidak ada data
    }
    // Tambahkan itemsPerPageToUse ke dependency array
  }, [filtered.length, totalPages, itemsPerPageToUse]);

  // Gunakan itemsPerPageToUse dalam perhitungan startIndex/endIndex
  const startIndex = (currentPage - 1) * itemsPerPageToUse;
  const endIndex = startIndex + itemsPerPageToUse;
  const dataToDisplay = filtered.slice(startIndex, endIndex);
  // =========================================================================

  function renderRows() {
    if (loading) {
      return (
        <tr>
          <td colSpan={10}>Memuat data...</td>
        </tr>
      );
    }
    if (!totalItems) {
      return (
        <tr>
          <td colSpan={10}>Tidak ada data SKL.</td>
        </tr>
      );
    }

    return dataToDisplay.map((item, index) => {
      const displayIndex = startIndex + index + 1;

      // *** LOGIKA BARU UNTUK CLASS BARIS ***
      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";
      // *************************************

      const ttl = [
        item.TempatLahir,
        item.TanggalLahir ? convertDateToDDMMYYYY(item.TanggalLahir) : "",
      ]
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
          <td style={{ textAlign: "center" }}>{displayIndex}</td>
          <td className="keterangan">{item.NamaSiswa}</td>
          <td>{item.NISN}</td>
          <td
            style={{
              whiteSpace: "nowrap",
              textAlign: "center",
            }}
          >
            {item.Kelas}
          </td>
          <td style={{ whiteSpace: "nowrap" }}>{ttl}</td>
          <td style={{ whiteSpace: "nowrap" }}>{item.TahunLulus}</td>
          <td className="keterangan">
            <div className="scrollbar-ket">{item.Keterangan || "-"}</div>
          </td>
          <ActionButtonsSKL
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
            src="/icons/certificate-2-black.svg"
            alt="SKL"
            className="icons"
          />
          <div className="title">
            <h1>SKL (Surat Keterangan Lulus)</h1>
          </div>

          <div className="title">
            <div className="container-search">
              <input
                type="text"
                id="searchInput"
                placeholder="Cari Nama/NISN/Kelas/TTL/Tahun Lulus..."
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

              <ToolbarSKLAction
                selectedItems={selectedItems}
                onBulkEdit={(items) => {
                  if (!items.length) {
                    openModal(
                      "info",
                      "Pilih minimal 1 item untuk diedit",
                      "Peringatan"
                    );
                    return;
                  }
                  setEditItems(items);
                  setIsEditOpen(true);
                }}
                onClearSelection={handleClearSelection}
                onActionSuccess={onActionSuccess}
                onOpenModal={openModal}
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

      <EditModalSkl
        isOpen={isEditOpen}
        onClose={closeEditModal}
        items={editItems}
        onSave={handleSaveEdited}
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
