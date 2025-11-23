// FILE: src/app/arsip-ijazah/page.jsx
"use client";

import { useEffect, useState } from "react";
import EditModal from "@/components/arsip_ijazah/EditModal";
import Modal, { safeOpenModal, safeCloseModal } from "@/components/Modal";
import Pagination from "@/components/Pagination";
import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { applyFiltersAndSort, setFilter, setSort } from "@/utils/filterAndSort";
import { convertDateToDDMMYYYY } from "@/utils/formatter";
import ActionButtons from "@/components/arsip_ijazah/ActionButtons";
import Filters from "@/components/Filters";
import ToolbarActions from "@/components/arsip_ijazah/ToolbarIjazahActions";

import "@/styles/arsip-ijazah.css";
import "@/styles/style.css";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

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

  // === FUNGSI HELPER MODAL LOKAL (Dipulihkan ke versi minimal/lama) ===
  // Menggunakan openModal/closeModal yang memanggil setModal
  const openModal = (type, message, title = "", onConfirm = null) => {
    setModal({ isOpen: true, type, title, message, onConfirm });
  };
  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));
  // ======================================================================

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

  // === Fungsi fetchData dibuat global supaya bisa dipakai di mana saja ===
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
      // Menggunakan safeOpenModal untuk error
      safeOpenModal(
        "error",
        err?.message || "Gagal memuat data arsip.",
        "Peringatan"
      );
    } finally {
      setLoading(false);
    }
  }

  // Panggil fetchData sekali saat mount
  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    // Dipicu saat data state berubah
    setFiltered(applyFiltersAndSort(data));
  }, [data]);

  // Event listener for CustomEvent openEditIjazah
  useEffect(() => {
    const listener = (e) => {
      console.log("openEditIjazah event received:", e.detail);
      const detail = e.detail;
      if (!detail) return;
      // If detail already array (rare), else single item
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
    setCurrentPage(1); // Reset halaman ke 1 setelah pencarian
  };

  const closeEditModal = () => {
    setIsEditOpen(false);
    setEditItems([]);
  };

  // Parent handler untuk menyimpan hasil edit (bisa single atau bulk)
  const handleSaveEdited = async (rows) => {
    const errorMessages = [];
    const isBulkUpdate = rows.length > 1;

    safeOpenModal("loading", "Menyimpan perubahan...", "Mohon Tunggu");
    try {
      // === 1) Validasi Frontend (Logika sama, hanya diperiksa kembali) ===
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];

        const nama = (r.NamaSiswa ?? r.nama_siswa ?? "").toString().trim();
        const nisn = (r.NISN ?? r.nisn ?? "").toString().trim();
        const tempat = (r.TempatLahir ?? r.tempat_lahir ?? "")
          .toString()
          .trim();
        const tanggal = r.TanggalLahir ?? r.tanggal_lahir ?? "";
        const kelas = (r.Kelas ?? r.kelas ?? "").toString().trim();
        const tahun = (r.TahunLulus ?? r.tahun_lulus ?? "").toString().trim();

        const prefix = `Baris ${i + 1} (${nama || "Nama Kosong"})`;

        // Cek Validasi: (Logika validasi di sini tetap sama)
        if (!nama || nama.length > 50) {
          errorMessages.push(
            `${prefix}: Nama siswa wajib diisi (maks 50 karakter).`
          );
        }
        if (!/^\d{10}$/.test(nisn)) {
          errorMessages.push(`${prefix}: NISN harus 10 digit angka.`);
        }
        if (!tempat || tempat.length > 50) {
          errorMessages.push(
            `${prefix}: Tempat lahir wajib diisi (maks 50 karakter).`
          );
        }
        if (!tanggal || isNaN(new Date(tanggal).getTime())) {
          errorMessages.push(`${prefix}: Tanggal lahir wajib diisi dan valid.`);
        }
        if (!kelas || kelas.length > 20) {
          errorMessages.push(
            `${prefix}: Kelas wajib diisi (maks 20 karakter).`
          );
        }
        if (!tahun || !/^\d{4}(-\d{4})?$/.test(tahun)) {
          errorMessages.push(
            `${prefix}: Tahun lulus harus format YYYY atau YYYY-YYYY.`
          );
        }
      }

      if (errorMessages.length > 0) {
        const validationErrorMsg = errorMessages.join("\n");
        throw new Error(`Validasi Gagal:\n${validationErrorMsg}`);
      }

      // === 2) Kirim Update ke Backend ===
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const id = r.ID ?? r.id;
        if (!id) {
          console.warn("handleSaveEdited: skip row tanpa ID", r);
          continue;
        }

        const simplePrefix = `No ${i + 1}`;

        // Normalisasi nilai (Logika Normalisasi yang sama)
        const nama_siswa = (r.NamaSiswa ?? r.nama_siswa ?? "")
          .toString()
          .trim();
        const nisn = (r.NISN ?? r.nisn ?? "").toString().trim();
        const tempat_lahir = (r.TempatLahir ?? r.tempat_lahir ?? "")
          .toString()
          .trim();
        const tanggal_lahir = convertDateToDDMMYYYY(
          r.TanggalLahir ?? r.tanggal_lahir ?? ""
        );
        const kelas = (r.Kelas ?? r.kelas ?? "").toString().trim();
        const tahun_lulus = (r.TahunLulus ?? r.tahun_lulus ?? "")
          .toString()
          .trim();
        const no_ijazah = (r.NoIjazah ?? r.no_ijazah ?? "").toString().trim();
        const no_keputusan = (r.NoKeputusan ?? r.no_keputusan ?? "")
          .toString()
          .trim();
        const keterangan = (r.Keterangan ?? r.keterangan ?? "")
          .toString()
          .trim();

        if (r.File) {
          // UPDATE DENGAN FILE (FormData)
          const fd = new FormData();
          fd.append("nama_siswa", nama_siswa);
          fd.append("nisn", nisn);
          fd.append("tempat_lahir", tempat_lahir);
          fd.append("tanggal_lahir", tanggal_lahir);
          fd.append("kelas", kelas);
          fd.append("tahun_lulus", tahun_lulus);
          fd.append("no_ijazah", no_ijazah);
          fd.append("no_keputusan", no_keputusan);
          fd.append("keterangan", keterangan);
          fd.append("file", r.File);

          const url = api(`/ijazah/update/${id}`);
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

            // *** MODIFIKASI INI: Sederhanakan serverMsg jika ada konflik NISN ***
            if (
              res.status === 409 &&
              serverMsg.includes("NISN dari file ijazah")
            ) {
              // Menggunakan regex untuk mengekstrak 3 kelompok digit NISN
              const regex = /\((\d{10})\).*?\((\d{10})\)/;
              const match = serverMsg.match(regex);

              if (match && match.length === 3) {
                const nisnFile = match[1];
                const nisnData = match[2];

                serverMsg = `NISN di file ijazah tidak cocok dengan NISN ${nama_siswa}.`;
              } else {
                // Fallback jika regex gagal
                serverMsg = `[409] Konflik NISN, file bukan milik siswa ini.`;
              }
            }
            // *** AKHIR MODIFIKASI ***

            if (isBulkUpdate) {
              const bulkErrorMsg = `${simplePrefix}: ${serverMsg}`;
              errorMessages.push(bulkErrorMsg);
            } else {
              throw new Error(`Gagal menyimpan:\n[${res.status}] ${serverMsg}`);
            }
          }
        } else {
          // UPDATE TANPA FILE (JSON) (Logika sama)
          const url = api(`/ijazah/update/${id}`);
          const payload = {
            nama_siswa,
            nisn,
            tempat_lahir,
            tanggal_lahir,
            kelas,
            tahun_lulus,
            no_ijazah,
            no_keputusan,
            keterangan,
          };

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
      } // end loop rows

      // === 3) Tampilkan Hasil Akhir (Menggunakan \n) ===
      if (errorMessages.length > 0) {
        const totalFailed = errorMessages.length;
        const totalSuccess = rows.length - totalFailed; // Pesan Ringkasan: Menggunakan \n sebagai ganti <br/>

        const summaryMsg = `Update Selesai: Sukses ${totalSuccess}, Gagal ${totalFailed}.`;

        let errorBody;
        if (totalFailed === 1) {
          errorBody = `Ditemukan eror:\n${errorMessages[0]}`;
        } else {
          const errorList = errorMessages.join("\n- ");
          errorBody = `Detail eror:\n- ${errorList}`;
        }

        // >>> BARIS PERBAIKAN DITAMBAHKAN DI SINI <<<
        await fetchData(); // 1. Ambil ulang data dari server (refresh)
        setSelectedItems([]); // 2. Kosongkan seleksi item
        // closeEditModal() TIDAK dipanggil agar modal edit tetap terbuka

        safeCloseModal(); // Tutup loading modal // Menggabungkan semua pesan menggunakan \n

        safeOpenModal(
          "error",
          `${summaryMsg}\n\n${errorBody}`,
          "Pembaruan Gagal"
        );
        return;
      } // Jika tidak ada error sama sekali (FULL SUCCESS - Tetap Ditutup)

      await fetchData();
      setSelectedItems([]);
      safeCloseModal();
      closeEditModal();
      safeOpenModal("info", "Perubahan berhasil disimpan.", "Berhasil");
    } catch (err) {
      // Blok ini menangani error validasi frontend atau error update tunggal
      safeCloseModal();
      console.error("handleSaveEdited error:", err);
      const displayMessage =
        err.message.replace(/<br\/>/g, "\n") ||
        "Gagal menyimpan perubahan. (Kesalahan jaringan/umum)";
      safeOpenModal("error", displayMessage, "Peringatan");
    } finally {
      setLoading(false);
    }
  };

  // Fungsi umum untuk refresh data dan clear selection
  const onActionSuccess = async () => {
    await fetchData();
    setSelectedItems([]); // Kosongkan selected items
  };

  // === Handler untuk Pindah Halaman ===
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

      // *** LOGIKA BARU UNTUK CLASS BARIS ***
      const rowClass = displayIndex % 2 !== 0 ? "row-even" : "row-odd";
      // *************************************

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
          <td>{item.NoIjazah}</td>
          <td>{item.NoKeputusan}</td>
          <td className="keterangan">
            <div className="scrollbar-ket">{item.Keterangan || "-"}</div>
          </td>
          <ActionButtons
            item={item}
            context="archive"
            // *** Meneruskan fungsi async untuk refresh data ***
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
            src="/icons/archive-black.svg" // Ganti URL ikon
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
            {/* === FILTERS & TOOLBAR ACTIONS === */}
            <div className="filters">
              {/* === 4. Penerusan Props ke Komponen Filters (MODIFIKASI) === */}
              <Filters
                data={data}
                onFiltered={(newFilteredData) => {
                  setFiltered(newFilteredData);
                  setCurrentPage(1); // Reset ke halaman 1 setelah filter

                  // Penting: Jika user memilih 'All', nilai itemsPerPage akan sama dengan jumlah data
                  if (itemsPerPage === filtered.length) {
                    setItemsPerPage(newFilteredData.length);
                  }
                }}
                // >>> PROPS BARU UNTUK ITEMS PER PAGE <<<
                itemsPerPage={itemsPerPage} // State itemsPerPage saat ini
                totalFilteredItems={filtered.length} // Jumlah data yang sudah difilter
                onItemsPerPageChange={handleItemsPerPageChange} // Handler saat nilai berubah
                // >>> END PROPS BARU <<<
              />
              {/* ========================================================================= */}
              <ToolbarActions
                selectedItems={selectedItems}
                onBulkEdit={(items) => {
                  if (!items.length) {
                    // Ganti showError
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
                // *** Meneruskan fungsi async untuk refresh data ***
                onActionSuccess={onActionSuccess}
                openModal={openModal} // Dibiarkan jika ToolbarActions masih membutuhkannya
              />
            </div>

            {/* === TABLE IJAZAH === */}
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
            {/* === 5. Penerusan Props ke Komponen Pagination (MODIFIKASI) === */}
            <Pagination
              totalItems={totalItems}
              // >>> Gunakan itemsPerPageToUse yang dinamis <<<
              itemsPerPage={itemsPerPageToUse}
              currentPage={currentPage}
              onPageChange={handlePageChange}
            />
            {/* ======================================= */}
          </div>
        </div>
      </div>
      {/* Edit modal (modular component) */}
      <EditModal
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
