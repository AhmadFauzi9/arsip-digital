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

  // const handleSaveEdited = async (rows) => {
  //   const errorMessages = [];
  //   const isBulkUpdate = rows.length > 1;

  //   safeOpenModal("loading", "Menyimpan perubahan...", "Mohon Tunggu");
  //   try {
  //     // === Validasi Frontend ===
  //     for (let i = 0; i < rows.length; i++) {
  //       const r = rows[i];
  //       const nama = (r.NamaSiswa ?? r.nama_siswa ?? "").toString().trim();
  //       const nisn = (r.NISN ?? r.nisn ?? "").toString().trim();
  //       const tempat = (r.TempatLahir ?? r.tempat_lahir ?? "")
  //         .toString()
  //         .trim();
  //       const tanggal = r.TanggalLahir ?? r.tanggal_lahir ?? "";
  //       const kelas = (r.Kelas ?? r.kelas ?? "").toString().trim();
  //       const tahun = (r.TahunLulus ?? r.tahun_lulus ?? "").toString().trim();
  //       const prefix = `Baris ${i + 1} (${nama || "Nama Kosong"})`;

  //       if (!nama || nama.length > 50)
  //         errorMessages.push(
  //           `${prefix}: Nama siswa wajib diisi (maks 50 karakter).`
  //         );
  //       if (!/^\d{10}$/.test(nisn))
  //         errorMessages.push(`${prefix}: NISN harus 10 digit angka.`);
  //       if (!tempat || tempat.length > 50)
  //         errorMessages.push(
  //           `${prefix}: Tempat lahir wajib diisi (maks 50 karakter).`
  //         );
  //       if (!tanggal || isNaN(new Date(tanggal).getTime()))
  //         errorMessages.push(`${prefix}: Tanggal lahir wajib diisi dan valid.`);
  //       if (!kelas || kelas.length > 20)
  //         errorMessages.push(
  //           `${prefix}: Kelas wajib diisi (maks 20 karakter).`
  //         );
  //       if (!tahun || !/^\d{4}(-\d{4})?$/.test(tahun))
  //         errorMessages.push(
  //           `${prefix}: Tahun lulus harus format YYYY atau YYYY-YYYY.`
  //         );
  //     }

  //     if (errorMessages.length > 0) {
  //       throw new Error(`Validasi Gagal:\n${errorMessages.join("\n")}`);
  //     }

  //     // === Update ke Backend ===
  //     for (let i = 0; i < rows.length; i++) {
  //       const r = rows[i];
  //       const id = r.ID ?? r.id;
  //       if (!id) continue;

  //       const simplePrefix = `No ${i + 1}`;
  //       const nama_siswa = (r.NamaSiswa ?? r.nama_siswa ?? "")
  //         .toString()
  //         .trim();
  //       const nisn = (r.NISN ?? r.nisn ?? "").toString().trim();
  //       const tempat_lahir = (r.TempatLahir ?? r.tempat_lahir ?? "")
  //         .toString()
  //         .trim();
  //       const tanggal_lahir = convertDateToDDMMYYYY(
  //         r.TanggalLahir ?? r.tanggal_lahir ?? ""
  //       );
  //       const kelas = (r.Kelas ?? r.kelas ?? "").toString().trim();
  //       const tahun_lulus = (r.TahunLulus ?? r.tahun_lulus ?? "")
  //         .toString()
  //         .trim();
  //       const no_ijazah = (r.NoIjazah ?? r.no_ijazah ?? "").toString().trim();
  //       const no_keputusan = (r.NoKeputusan ?? r.no_keputusan ?? "")
  //         .toString()
  //         .trim();
  //       const keterangan = (r.Keterangan ?? r.keterangan ?? "")
  //         .toString()
  //         .trim();

  //       if (r.File) {
  //         const fd = new FormData();
  //         fd.append("nama_siswa", nama_siswa);
  //         fd.append("nisn", nisn);
  //         fd.append("tempat_lahir", tempat_lahir);
  //         fd.append("tanggal_lahir", tanggal_lahir);
  //         fd.append("kelas", kelas);
  //         fd.append("tahun_lulus", tahun_lulus);
  //         fd.append("no_ijazah", no_ijazah);
  //         fd.append("no_keputusan", no_keputusan);
  //         fd.append("keterangan", keterangan);
  //         fd.append("file", r.File);

  //         const url = api(`/ijazah/update/${id}`);
  //         const token = getAuthToken();
  //         const res = await fetch(url, {
  //           method: "PUT",
  //           headers: token ? { Authorization: `Bearer ${token}` } : {},
  //           body: fd,
  //         });

  //         if (!res.ok) {
  //           const text = await res.text().catch(() => "");
  //           let serverMsg = text;
  //           try {
  //             const j = JSON.parse(text);
  //             serverMsg = j.error || j.message || JSON.stringify(j);
  //           } catch (e) {}

  //           if (
  //             res.status === 409 &&
  //             serverMsg.includes("NISN dari file ijazah")
  //           ) {
  //             const regex = /\((\d{10})\).*?\((\d{10})\)/;
  //             const match = serverMsg.match(regex);
  //             if (match && match.length === 3) {
  //               serverMsg = `NISN di file ijazah tidak cocok dengan NISN ${nama_siswa}.`;
  //             } else {
  //               serverMsg = `[409] Konflik NISN, file bukan milik siswa ini.`;
  //             }
  //           }
  //           if (isBulkUpdate) {
  //             errorMessages.push(`${simplePrefix}: ${serverMsg}`);
  //           } else {
  //             throw new Error(`Gagal menyimpan:\n[${res.status}] ${serverMsg}`);
  //           }
  //         }
  //       } else {
  //         const url = api(`/ijazah/update/${id}`);
  //         const payload = {
  //           nama_siswa,
  //           nisn,
  //           tempat_lahir,
  //           tanggal_lahir,
  //           kelas,
  //           tahun_lulus,
  //           no_ijazah,
  //           no_keputusan,
  //           keterangan,
  //         };
  //         try {
  //           await makeAuthenticatedRequest(url, {
  //             method: "PUT",
  //             headers: { "Content-Type": "application/json" },
  //             body: JSON.stringify(payload),
  //           });
  //         } catch (err) {
  //           if (isBulkUpdate) {
  //             errorMessages.push(
  //               `${simplePrefix}: ${err?.message || "Error tidak diketahui."}`
  //             );
  //           } else {
  //             throw new Error(`Gagal menyimpan: ${err?.message || err}`);
  //           }
  //         }
  //       }
  //     }

  //     if (errorMessages.length > 0) {
  //       const totalFailed = errorMessages.length;
  //       const totalSuccess = rows.length - totalFailed;
  //       const summaryMsg = `Update Selesai: Sukses ${totalSuccess}, Gagal ${totalFailed}.`;
  //       let errorBody;
  //       if (totalFailed === 1) {
  //         errorBody = `Ditemukan eror:\n${errorMessages[0]}`;
  //       } else {
  //         errorBody = `Detail eror:\n- ${errorMessages.join("\n- ")}`;
  //       }

  //       await fetchData();
  //       setSelectedItems([]);
  //       safeCloseModal();
  //       safeOpenModal(
  //         "error",
  //         `${summaryMsg}\n\n${errorBody}`,
  //         "Pembaruan Gagal"
  //       );
  //       return;
  //     }

  //     await fetchData();
  //     setSelectedItems([]);
  //     safeCloseModal();
  //     closeEditModal();
  //     safeOpenModal("info", "Perubahan berhasil disimpan.", "Berhasil");
  //   } catch (err) {
  //     safeCloseModal();
  //     console.error("handleSaveEdited error:", err);
  //     const displayMessage =
  //       err.message.replace(/<br\/>/g, "\n") ||
  //       "Gagal menyimpan perubahan. (Kesalahan jaringan/umum)";
  //     safeOpenModal("error", displayMessage, "Peringatan");
  //   } finally {
  //     setLoading(false);
  //   }
  // };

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
          <td style={{ textAlign: "center" }}>{displayIndex}</td>
          <td className="keterangan">{item.NamaSiswa}</td>
          <td>{item.NISN}</td>
          <td style={{ whiteSpace: "nowrap" }}>{item.Kelas}</td>
          <td style={{ whiteSpace: "nowrap" }}>{ttl}</td>
          <td style={{ whiteSpace: "nowrap" }}>{item.TahunLulus}</td>
          <td style={{ whiteSpace: "nowrap" }}>{item.NoIjazah}</td>
          <td style={{ whiteSpace: "nowrap" }}>{item.NoKeputusan}</td>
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
