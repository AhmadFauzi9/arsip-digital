// src/app/(dashboard)/berkas_siswa/BerkasSiswaClientPage.jsx
"use client";

import { useEffect, useState, useRef } from "react";
import Modal, { safeOpenModal, safeCloseModal } from "@/components/Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import {
  handleViewIjazah,
  handleDeleteIjazah,
  handleViewKK,
  handleDeleteKK,
} from "@/utils/berkasSiswaActionHandler";
import ActionButtonsBerkasSiswa from "@/components/berkas_siswa/ActionButtonsBerkasSiswa";
import ToolbarBerkasSiswaAction from "@/components/berkas_siswa/ToolbarBerkasSiswaAction";
import {
  UploadBerkasSiswaForm,
  UploadBatchBerkasSiswaForm,
} from "@/components/berkas_siswa/uploadBerkasSiswaFormModal";

export default function BerkasSiswaClientPage({
  tingkat,
  initialAllData,
  initialActiveTab, // Ini adalah 'kelas_7', 'kelas_8', dll.
}) {
  // --- STATE DECLARATIONS ---
  const [data, setData] = useState([]);
  const [allData, setAllData] = useState(initialAllData || []);
  const [loading, setLoading] = useState(false);
  const [selectedItems, setSelectedItems] = useState([]);
  const [activeTab, setActiveTab] = useState(""); // Ini adalah '7-A', '7-B', dll.
  const [classes, setClasses] = useState([]);
  const [classInfo, setClassInfo] = useState({});
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadItem, setUploadItem] = useState(null);
  const [isUploadBatchOpen, setIsUploadBatchOpen] = useState(false);
  const prevIsUploadBatchOpen = useRef(isUploadBatchOpen);

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const handleOpenUploadBatch = () => {
    setIsUploadBatchOpen(true);
  };

  // --- EFFECTS ---
  useEffect(() => {
    if (Modal.initializeHelpers) Modal.initializeHelpers(setModal);

    // 1. Filter kelas yang valid berdasarkan tingkat URL (initialActiveTab)
    const uniqueClasses = [
      ...new Set(
        allData
          .map((item) => item.kelas)
          .filter((kelas) => {
            if (!initialActiveTab || !kelas) return false;

            let kelasPrefix = "";
            switch (initialActiveTab) {
              case "kelas_7":
                kelasPrefix = "7";
                break;
              case "kelas_8":
                kelasPrefix = "8";
                break;
              case "kelas_9":
                kelasPrefix = "9";
                break;
              case "kelas_10":
                kelasPrefix = "X";
                break;
              case "kelas_11":
                kelasPrefix = "XI";
                break;
              case "kelas_12":
                kelasPrefix = "XII";
                break;
            }
            // Pastikan kelas dimulai dengan prefix yang benar (misal "7")
            return kelas.startsWith(kelasPrefix);
          })
      ),
    ].sort();

    // 2. Update State Daftar Kelas
    setClasses(uniqueClasses);

    // 3. LOGIKA CERDAS PENENTUAN TAB AKTIF (FIX)
    let nextTab = activeTab;

    if (uniqueClasses.length > 0) {
      // Jika belum ada tab yang dipilih, ATAU tab yang dipilih sudah tidak ada di data baru (karena dihapus)
      if (!activeTab || !uniqueClasses.includes(activeTab)) {
        nextTab = uniqueClasses[0]; // Pindah otomatis ke tab pertama (misal 7-B)
        setActiveTab(nextTab);
      }
    } else {
      // Jika data habis total
      nextTab = "";
      setActiveTab("");
    }

    // 4. Filter Data Berdasarkan Tab yang SUDAH DIPASTIKAN VALID
    const filteredData = allData.filter((item) => item.kelas === nextTab);
    setData(filteredData);

    // 5. Set Info Kelas
    if (filteredData.length > 0) {
      setClassInfo({
        kelas: filteredData[0].kelas,
        wali_kelas: filteredData[0].wali_kelas || "Tidak diketahui",
        tahun_ajaran: filteredData[0].tahun_ajaran || "2024-2025",
      });
    } else {
      setClassInfo({});
    }
  }, [allData, activeTab, initialActiveTab]); // Dependencies tetap

  // --- FUNCTION DEFINITIONS ---
  // PERBAIKAN: Pastikan refreshData didefinisikan di sini, sebelum return statement
  const refreshData = async () => {
    setLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 300));

      const res = await makeAuthenticatedRequest(api(`/berkas_siswa/list`), {
        method: "GET",
      });
      const arr = Array.isArray(res) ? res : res?.data ?? [];
      setAllData(arr);
    } catch (err) {
      console.error("Gagal memuat berkas siswa:", err);
      safeOpenModal(
        "error",
        err?.message || "Gagal memuat data.",
        "Peringatan"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (kelas) => {
    setActiveTab(kelas);
    const filteredData = allData.filter((item) => item.kelas === kelas);
    setData(filteredData);

    if (filteredData.length > 0) {
      setClassInfo({
        kelas: filteredData[0].kelas,
        wali_kelas: filteredData[0].wali_kelas || "Tidak diketahui",
        tahun_ajaran: filteredData[0].tahun_ajaran || "2024-2025",
      });
    }
  };

  const onUploadSuccess = async () => {
    await refreshData();
    safeOpenModal("success", "Data siswa berhasil diupload!", "Berhasil");
  };

  const openUploadModal = (item) => {
    setUploadItem(item);
    setIsUploadOpen(true);
  };

  const closeUploadModal = () => {
    setIsUploadOpen(false);
    setUploadItem(null);
  };

  const getKeteranganStyle = (ketRaw) => {
    const ket = (ketRaw || "").toString().toUpperCase();
    if (ket.includes("LENGKAP")) return "keterangan-lengkap";
    if (ket.includes("KURANG")) return "keterangan-kurang";
    if (ket.includes("BLUR")) return "keterangan-blur";
    return "keterangan-default";
  };

  const getBerkasIcon = (value) => {
    const val = (value || "").toString().toLowerCase();
    if (val === "ada")
      return {
        icon: "/icons/check-green-bold.svg",
        alt: "Ada",
        active: true,
        className: "status-ada",
      };
    if (val === "blur")
      return {
        icon: "/icons/check-orange.svg",
        alt: "Blur",
        active: true,
        className: "status-blur",
      };
    return {
      icon: null,
      alt: "",
      active: false,
      className: "status-tidak-ada",
    };
  };

  // const handleSoftDeleteFile = async (item, fileType) => {
  //   const endpoint = `/api/berkas_siswa/delete/${item.id}/${fileType}`;
  //   await makeAuthenticatedRequest(endpoint, { method: "DELETE" });
  // };

  const renderRows = () => {
    if (loading)
      return (
        <tr>
          <td colSpan={10}>Memuat data...</td>
        </tr>
      );

    if (!data.length)
      return (
        <tr>
          <td colSpan={10}>
            Tidak ada data berkas siswa untuk kelas {activeTab}.
          </td>
        </tr>
      );

    return data.map((item, idx) => {
      const no = idx + 1;
      const rowClass = no % 2 !== 0 ? "row-even" : "row-odd";
      const berkasIjazah = getBerkasIcon(item.berkas_ijazah);
      const berkasKK = getBerkasIcon(item.berkas_kk);
      const ketClassName = getKeteranganStyle(item.keterangan);

      return (
        <tr key={item.ID || idx} className={rowClass}>
          <td style={{ textAlign: "center" }}>{no}</td>
          <td style={{ textAlign: "center" }}>{item.induk || "-"}</td>
          <td style={{ textAlign: "center" }}>{item.nisn || "-"}</td>
          <td className="keterangan">
            {item.nama_siswa || item.NamaSiswa || "-"}
          </td>
          {/* IJAZAH PAGE 1 (DEPAN IJAZAH / BIODATA IJAZAH) */}
          <td className="berkas-cell">
            <div style={{ textAlign: "center" }}>
              <img
                className={berkasIjazah.className}
                src={berkasIjazah.icon}
                alt={berkasIjazah.alt}
              />
            </div>
          </td>
          {/* IJAZAH PAGE 2 (BELAKANG IJAZAH / TRANSKIP NILAI) */}
          {/* Saya ingin jika file ijazah ada 2 lembar, 1. halaman depan ijazah dan 2. halaman 
          belakang ijazah / trasnkip maka status bagian Belakang ijazah centang hijau.
           jika file ijazah hanya 1 lembar, berarti status belakang ijazah / trasnkip kosong */}
          <td className="berkas-cell">
            <div style={{ textAlign: "center" }}>
              <img
                className={berkasIjazah.className}
                src={berkasIjazah.icon}
                alt={berkasIjazah.alt}
              />
            </div>
          </td>
          {/* TOMBOL AKSI IJAZAH */}
          <td className="btn-action" style={{ whiteSpace: "nowrap" }}>
            <div style={{ textAlign: "center" }}>
              <button
                className="btn-view"
                title="Lihat Ijazah"
                disabled={!berkasIjazah.active}
                onClick={() => berkasIjazah.active && handleViewIjazah(item)}
              >
                <img src="/icons/view-eye-black.svg" alt="View" />
              </button>
              <button
                className="btn-delete"
                title="Hapus Ijazah"
                disabled={!berkasIjazah.active}
                onClick={() =>
                  berkasIjazah.active && handleDeleteIjazah(item, refreshData)
                }
              >
                <img src="/icons/delete-file-red.svg" alt="Delete" />
              </button>
            </div>
          </td>

          <td className="berkas-cell">
            <div style={{ textAlign: "center" }}>
              <img
                className={berkasKK.className}
                src={berkasKK.icon}
                alt={berkasKK.alt}
              />
            </div>
          </td>
          <td className="btn-action" style={{ whiteSpace: "nowrap" }}>
            <div style={{ textAlign: "center" }}>
              <button
                className="btn-view"
                title="Lihat KK"
                disabled={!berkasKK.active}
                onClick={() => berkasKK.active && handleViewKK(item)}
              >
                <img src="/icons/view-eye-black.svg" alt="View" />
              </button>
              <button
                className="btn-delete"
                title="Hapus KK"
                disabled={!berkasKK.active}
                onClick={() =>
                  berkasKK.active && handleDeleteKK(item, refreshData)
                }
              >
                <img src="/icons/delete-file-red.svg" alt="Delete" />
              </button>
            </div>
          </td>
          <td className="keterangan berkas-siswa">
            <span className={`keterangan-badge ${ketClassName}`}>
              {item.keterangan || "-"}{" "}
            </span>{" "}
          </td>
          <ActionButtonsBerkasSiswa
            item={item}
            onActionSuccess={refreshData}
            onUploadClick={() => openUploadModal(item)}
          />
        </tr>
      );
    });
  };

  // Helper tanggal bahasa Indonesia untuk tanda tangan
  const tanggalCetak = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // --- RENDER RETURN ---
  return (
    <div className="arsip-ijazah-body">
      <div className="container">
        <div className="card-header">
          <img
            src="/icons/archive-black.svg"
            alt="Berkas Icon"
            className="icons"
          />
          <div className="title">
            <h1 className="title-berkas-siswa">
              Arsip Berkas Siswa {tingkat ? tingkat.replace("_", " ") : ""}
            </h1>
          </div>
        </div>

        <div className="card">
          <div className="container-table">
            {classes.length > 0 && (
              <div className="tabs-container">
                <div className="tabs">
                  {classes.map((kelas) => (
                    <button
                      key={kelas}
                      className={`tab-button ${
                        activeTab === kelas ? "active" : ""
                      }`}
                      onClick={() => handleTabChange(kelas)}
                    >
                      {kelas}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="filters">
              <table>
                <tbody style={{ borderCollapse: "collapse", width: "auto" }}>
                  <tr>
                    <td style={{ width: "100px", border: "none" }}>Kelas</td>
                    <td style={{ width: "3px", border: "none" }}>:</td>
                    <td style={{ border: "none" }}>
                      <b>{classInfo.kelas || "-"}</b>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ width: "100px", border: "none" }}>
                      Wali Kelas
                    </td>
                    <td style={{ width: "3px", border: "none" }}>:</td>
                    <td style={{ border: "none" }}>
                      <b>{classInfo.wali_kelas || "-"}</b>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ width: "100px", border: "none" }}>
                      Tahun Ajaran
                    </td>
                    <td style={{ width: "3px", border: "none" }}>:</td>
                    <td style={{ border: "none" }}>
                      <b>{classInfo.tahun_ajaran || "-"}</b>
                    </td>
                  </tr>
                </tbody>
              </table>

              <ToolbarBerkasSiswaAction
                selectedItems={selectedItems}
                openModal={safeOpenModal}
                onClearSelection={() => setSelectedItems([])}
                onActionSuccess={refreshData}
                onUploadBatch={handleOpenUploadBatch}
                activeTab={activeTab}
              />
            </div>

            <div className="container-ijazah-table">
              <table className="ijazah-table">
                <thead>
                  <tr>
                    <th rowSpan={2}>No</th>
                    <th rowSpan={2}>Induk</th>
                    <th rowSpan={2}>NISN</th>
                    <th rowSpan={2}>Nama</th>
                    <th colSpan={3}>Berkas Ijazah</th>
                    <th colSpan={2}>Berkas KK</th>
                    <th rowSpan={2}>Keterangan</th>
                    <th rowSpan={2}>Aksi</th>
                  </tr>
                  <tr>
                    <th>Depan</th>
                    <th>Belakang</th>
                    <th>Aksi</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>

                <tbody>{renderRows()}</tbody>
              </table>
            </div>
          </div>
          <UploadBerkasSiswaForm
            isOpen={isUploadOpen}
            onClose={closeUploadModal}
            item={uploadItem}
            onSave={async () => {
              refreshData();
              closeUploadModal();
              safeOpenModal("info", "Upload berhasil!", "Berhasil");
            }}
            onError={(msg) => safeOpenModal("error", msg, "Upload Gagal")}
          />
        </div>
      </div>
      <UploadBatchBerkasSiswaForm
        isOpen={isUploadBatchOpen}
        onClose={() => setIsUploadBatchOpen(false)}
        onSuccess={onUploadSuccess}
        // PERBAIKAN: Ini sekarang benar, mengirim 'kelas_7', 'kelas_8', dll.
        tingkat={initialActiveTab}
      />

      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({ ...modal, isOpen: false })}
        onConfirm={async () => {
          try {
            if (modal.onConfirm) await modal.onConfirm();
          } catch (e) {
            console.error(e);
          }
        }}
      />
    </div>
  );
}
