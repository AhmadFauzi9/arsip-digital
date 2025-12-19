// src/app/(dashboard)/berkas_siswa/BerkasSiswaClientPage.jsx
"use client";

import { useEffect, useState } from "react";
import Modal, { safeOpenModal } from "@/components/Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import ToolbarBerkasSiswaAction from "@/components/berkas_siswa/ToolbarBerkasSiswaAction";
import {
  UploadBerkasSiswaForm,
  UploadBatchBerkasSiswaForm,
} from "@/components/berkas_siswa/uploadBerkasSiswaFormModal";
// Import Action Buttons yang sudah di-refactor
import ActionButtonsBerkasSiswa from "@/components/berkas_siswa/ActionButtonsBerkasSiswa";

// --- MAIN COMPONENT ---
export default function BerkasSiswaClientPage({
  tingkat,
  initialAllData,
  initialActiveTab,
}) {
  const [data, setData] = useState([]);
  const [allData, setAllData] = useState(initialAllData || []);
  const [loading, setLoading] = useState(false);
  const [selectedItems, setSelectedItems] = useState([]);
  const [activeTab, setActiveTab] = useState("");
  const [classes, setClasses] = useState([]);
  const [classInfo, setClassInfo] = useState({});

  // --- NEW: STATE UNTUK SEARCH ---
  const [searchQuery, setSearchQuery] = useState("");

  // Modal States
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadItem, setUploadItem] = useState(null);
  const [isUploadBatchOpen, setIsUploadBatchOpen] = useState(false);

  // Modal Info/Confirm Global
  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const handleOpenUploadBatch = () => setIsUploadBatchOpen(true);

  // --- 🔥 TAMBAHAN: HANDLER ADD SISWA ---
  const handleAddSiswa = () => {
    setUploadItem({
      kelas: activeTab || "VII A",
      tahun_ajaran: classInfo.tahun_ajaran || "2024/2025",
    });
    setIsUploadOpen(true);
  };

  // --- NEW: HANDLER SEARCH ---
  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
  };

  // --- EFFECTS ---
  // 1. Setup Data & Search Logic
  useEffect(() => {
    if (Modal.initializeHelpers) Modal.initializeHelpers(setModal);

    // Filter unik kelas untuk Tabs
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
            return kelas.startsWith(kelasPrefix);
          })
      ),
    ].sort();

    setClasses(uniqueClasses);

    // Tentukan Tab Aktif
    let nextTab = activeTab;
    if (uniqueClasses.length > 0) {
      if (!activeTab || !uniqueClasses.includes(activeTab)) {
        nextTab = uniqueClasses[0];
        setActiveTab(nextTab);
      }
    } else {
      nextTab = "";
      setActiveTab("");
    }

    // --- LOGIKA FILTER DATA (Tabs + Search) ---
    // 1. Ambil data sesuai Tab (Kelas)
    let filteredData = allData.filter((item) => item.kelas === nextTab);

    // 2. Ambil Info Kelas (Wali kelas dll) dari data mentah tab tersebut
    if (filteredData.length > 0) {
      setClassInfo({
        kelas: filteredData[0].kelas,
        wali_kelas: filteredData[0].wali_kelas || "Tidak diketahui",
        tahun_ajaran: filteredData[0].tahun_ajaran || "2024-2025",
      });
    } else {
      setClassInfo({});
    }

    // 3. Terapkan Search (Jika ada query)
    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();
      filteredData = filteredData.filter((item) => {
        const nama = (item.nama_siswa || item.NamaSiswa || "").toLowerCase();
        const nisn = (item.nisn || item.NISN || "").toString();
        const induk = (item.induk || item.Induk || "").toString();

        return (
          nama.includes(lowerQuery) ||
          nisn.includes(lowerQuery) ||
          induk.includes(lowerQuery)
        );
      });
    }

    setData(filteredData);
  }, [allData, activeTab, initialActiveTab, searchQuery]); // Tambahkan searchQuery ke dependency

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
      safeOpenModal("error", err?.message || "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (kelas) => {
    setActiveTab(kelas);
    // Saat ganti tab, search query tidak di-reset agar user bisa cari nama yang sama di kelas lain,
    // atau jika ingin reset otomatis, uncomment baris bawah:
    // setSearchQuery("");
  };

  // --- STYLING HELPERS ---
  const getKeteranganStyle = (ketRaw) => {
    const ket = (ketRaw || "").toString().toUpperCase();

    if (ket.includes("KURANG") || ket.includes("BELUM")) {
      return "keterangan-kurang";
    }
    if (ket.includes("IJAZAH DEPAN BLUR"))
      return "keterangan-ijazah-depan-blur";
    if (ket.includes("IJAZAH BELAKANG BLUR"))
      return "keterangan-ijazah-belakang-blur";
    if (ket.includes("IJAZAH BLUR")) return "keterangan-ijazah-blur";
    if (ket.includes("KK BLUR")) return "keterangan-kk-blur";
    if (ket.includes("BLUR")) return "keterangan-blur";
    if (ket.includes("LENGKAP")) return "keterangan-lengkap";

    return "keterangan-default";
  };

  const getBerkasIcon = (hasFile, statusText = "", type) => {
    if (!hasFile) return { icon: null, alt: "", className: "" };

    const ket = (statusText || "").toUpperCase();
    let isBlur = false;

    if (type === "depan") {
      if (
        ket.includes("IJAZAH DEPAN BLUR") ||
        ket.includes("IJAZAH BLUR") ||
        ket === "BLUR"
      ) {
        isBlur = true;
      }
    } else if (type === "belakang") {
      if (
        ket.includes("IJAZAH BELAKANG BLUR") ||
        ket.includes("IJAZAH BLUR") ||
        ket === "BLUR"
      ) {
        isBlur = true;
      }
    } else if (type === "kk") {
      if (ket.includes("KK BLUR") || ket === "BLUR") {
        isBlur = true;
      }
    }

    if (isBlur) {
      return {
        icon: "/icons/check-gray-bold.svg",
        alt: "Blur",
        className: "status-blur",
      };
    }

    return {
      icon: "/icons/check-green-bold.svg",
      alt: "Ada",
      className: "status-ada",
    };
  };

  // --- RENDER TABLE ---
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
            {searchQuery
              ? `Tidak ada hasil pencarian "${searchQuery}" di kelas ${activeTab}.`
              : `Tidak ada data berkas siswa untuk kelas ${activeTab}.`}
          </td>
        </tr>
      );

    return data.map((item, idx) => {
      const no = idx + 1;
      const rowClass = no % 2 !== 0 ? "row-even" : "row-odd";
      const ketClassName = getKeteranganStyle(item.keterangan);
      const itemId = item.ID || item.id || idx;

      return (
        <tr key={itemId} className={rowClass}>
          <td className="nomor">{no}</td>
          <td className="induk">{item.induk || "-"}</td>
          <td className="nisn">{item.nisn || "-"}</td>
          <td className="keterangan">
            {item.nama_siswa || item.NamaSiswa || "-"}
          </td>

          {/* Ikon Status File */}
          {[
            { has: item.has_ijazah_depan, ket: item.keterangan, type: "depan" },
            {
              has: item.has_ijazah_belakang,
              ket: item.keterangan,
              type: "belakang",
            },
            { has: item.has_kk, ket: item.keterangan, type: "kk" },
          ].map((fileStat, i) => {
            const iconData = getBerkasIcon(
              fileStat.has,
              fileStat.ket,
              fileStat.type
            );

            return (
              <td key={i} className="status-berkas">
                {iconData.icon ? (
                  <img
                    src={iconData.icon}
                    className={iconData.className}
                    alt={iconData.alt}
                  />
                ) : (
                  "-"
                )}
              </td>
            );
          })}

          <td className="keterangan berkas-siswa">
            <span className={`keterangan-badge ${ketClassName}`}>
              {item.keterangan || "-"}
            </span>
          </td>

          <ActionButtonsBerkasSiswa
            item={item}
            onActionSuccess={refreshData}
            onUploadClick={() => {
              setUploadItem(item);
              setIsUploadOpen(true);
            }}
          />
        </tr>
      );
    });
  };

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

          {/* --- NEW: SEARCH INPUT --- */}
          <div className="title" style={{ marginLeft: "auto" }}>
            <div className="container-search">
              <input
                type="text"
                id="searchInput"
                placeholder="Cari Nama/NISN/Induk..."
                value={searchQuery}
                onChange={handleSearch}
                style={{ minWidth: "250px" }} // Style opsional agar tidak kekecilan
              />
            </div>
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
              {/* IDENTITAS KELAS */}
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
                onAddSiswa={handleAddSiswa}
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
                    <th colSpan={2}>Ijazah</th>
                    <th rowSpan={2}>KK</th>
                    <th rowSpan={2}>Keterangan</th>
                    <th rowSpan={2} width="180">
                      Aksi
                    </th>
                  </tr>
                  <tr>
                    <th>Depan</th>
                    <th>Transkip</th>
                  </tr>
                </thead>
                <tbody>{renderRows()}</tbody>
              </table>
            </div>
          </div>

          <UploadBerkasSiswaForm
            isOpen={isUploadOpen}
            onClose={() => {
              setIsUploadOpen(false);
              setUploadItem(null);
            }}
            item={uploadItem}
            onSave={async () => {
              refreshData();
              setIsUploadOpen(false);
              safeOpenModal("success", "Data berhasil disimpan!", "Berhasil");
            }}
            onError={(msg) => safeOpenModal("error", msg, "Upload Gagal")}
          />
          <UploadBatchBerkasSiswaForm
            isOpen={isUploadBatchOpen}
            onClose={() => setIsUploadBatchOpen(false)}
            onSuccess={async () => {
              await refreshData();
              safeOpenModal(
                "success",
                "Data siswa berhasil diupload!",
                "Berhasil"
              );
            }}
            tingkat={initialActiveTab}
          />

          <Modal
            isOpen={modal.isOpen}
            type={modal.type}
            title={modal.title}
            message={modal.message}
            onClose={() => setModal({ ...modal, isOpen: false })}
            onConfirm={modal.onConfirm}
          />
        </div>
      </div>
    </div>
  );
}
