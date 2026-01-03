// src/app/(dashboard)/berkas_siswa/BerkasSiswaClientPage.jsx
"use client";

import { useEffect, useState } from "react";
import Modal, { safeOpenModal } from "@/components/Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import Link from "next/link";
import { api } from "@/utils/config";
import ToolbarBerkasSiswaAction from "@/components/berkas_siswa/ToolbarBerkasSiswaAction";
import {
  UploadBerkasSiswaForm,
  UploadBatchBerkasSiswaForm,
} from "@/components/berkas_siswa/uploadBerkasSiswaFormModal";
import ActionButtonsBerkasSiswa from "@/components/berkas_siswa/ActionButtonsBerkasSiswa";
import Icon from "@/components/ui/Icon";
import Breadcrumb from "@/components/ui/Breadcrumb";

// --- HELPERS: SORT KELAS (agar urut 9A, 9B, 9C meski format 9-A / 9 A / 9A) ---
const normalizeKelasKey = (kelas) =>
  (kelas || "")
    .toString()
    .toUpperCase()
    .replace(/[\s_-]/g, "") // buang spasi, underscore, strip
    .trim();

const kelasSortKey = (kelas) => {
  const raw = (kelas || "").toString();
  const s = normalizeKelasKey(raw);
  if (!s) return { grade: 0, suffix: "", raw };

  // Roman numerals
  if (s.startsWith("XII")) return { grade: 12, suffix: s.slice(3), raw };
  if (s.startsWith("XI")) return { grade: 11, suffix: s.slice(2), raw };
  if (s.startsWith("X")) return { grade: 10, suffix: s.slice(1), raw };

  // Angka di depan (bisa 7/8/9 dst)
  const m = s.match(/^(\d+)(.*)$/);
  if (!m) return { grade: 0, suffix: s, raw };
  return { grade: parseInt(m[1], 10) || 0, suffix: m[2] || "", raw };
};

const compareKelasTabs = (a, b) => {
  const A = kelasSortKey(a);
  const B = kelasSortKey(b);

  if (A.grade !== B.grade) return A.grade - B.grade;

  const sa = A.suffix || "";
  const sb = B.suffix || "";
  const cmpSuffix = sa.localeCompare(sb, "id", {
    numeric: true,
    sensitivity: "base",
  });
  if (cmpSuffix !== 0) return cmpSuffix;

  // fallback supaya stabil
  return (A.raw || "").localeCompare(B.raw || "", "id", {
    numeric: true,
    sensitivity: "base",
  });
};

// --- MAIN COMPONENT ---
export default function BerkasSiswaClientPage({
  tingkat,
  initialAllData,
  initialActiveTab,

  // NEW (untuk arsip & konsistensi implementasi menu)
  titlePrefix = "",
  readOnly = false,
  apiBase = "berkas_siswa",
  tahunAjaran = "",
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

  // --- 🔥 HANDLER ADD SISWA ---
  const handleAddSiswa = () => {
    setUploadItem({
      kelas: activeTab || "VII A",
      // konsisten format tahun ajaran
      tahun_ajaran: classInfo.tahun_ajaran || tahunAjaran || "2024-2025",
    });
    setIsUploadOpen(true);
  };

  // --- HANDLER SEARCH ---
  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
  };

  // --- EFFECTS ---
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
              default:
                kelasPrefix = "";
                break;
            }
            return kelasPrefix ? kelas.startsWith(kelasPrefix) : true;
          })
      ),
    ].sort(compareKelasTabs);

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
    let filteredData = allData.filter((item) => item.kelas === nextTab);

    // Info kelas (wali kelas dll)
    if (filteredData.length > 0) {
      setClassInfo({
        kelas: filteredData[0].kelas,
        wali_kelas: filteredData[0].wali_kelas || "Tidak diketahui",
        tahun_ajaran:
          filteredData[0].tahun_ajaran || tahunAjaran || "2024-2025",
      });
    } else {
      setClassInfo({});
    }

    // Terapkan Search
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
  }, [allData, activeTab, initialActiveTab, searchQuery, tahunAjaran]);

  const refreshData = async () => {
    setLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 300));

      const base = apiBase || "berkas_siswa";
      let path = `/${base}/list`;

      // khusus halaman arsip: tetap per tahun ajaran
      if (readOnly && tahunAjaran) {
        path += `?tahun_ajaran=${encodeURIComponent(tahunAjaran)}`;
      }

      const res = await makeAuthenticatedRequest(api(path), {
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
            // NOTE: readOnly mode akan kita rapikan di File 3
            readOnly={readOnly}
            apiBase={apiBase}
          />
        </tr>
      );
    });
  };

  const titleMain =
    (titlePrefix ? `${titlePrefix} ` : "Berkas ") +
    (tingkat ? tingkat.replace("_", " ") : "");

  return (
    <div className="arsip-ijazah-body">
      <div className="container">
        <div className="card-header">
          <Icon
            src="/icons/archive-black.svg"
            alt="Berkas Icon"
            className="icon-title"
          />
          <div className="title">
            <h1 className="title-berkas-siswa">{titleMain}</h1>
            {/* A. Breadcrumb Component */}
            <Breadcrumb />
          </div>

          {/* SEARCH INPUT */}
          <div className="title" style={{ marginLeft: "auto" }}>
            <div className="container-search">
              <input
                type="text"
                id="searchInput"
                placeholder="Cari Nama/NISN/Induk..."
                value={searchQuery}
                onChange={handleSearch}
                style={{ minWidth: "250px" }}
              />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="container-table">
            {classes.length > 0 && (
              <div className="tabs-container">
                <div className="tabs">
                  {/* TOMBOL KEMBALI DI TAB */}
                  {/* <div className="header-action-row">
                    <Link
                      href="/berkas_siswa/arsip"
                      className="btn-back-nav"
                      title="Kembali ke Daftar Tahun"
                    >
                      <Icon
                        src="/icons/arrow-left.svg"
                        className="icon-back-arrow"
                      />
                      <span>Back</span>
                    </Link>
                  </div> */}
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
                // ✅ NEW untuk arsipkan kelas tab aktif
                tahunAjaran={classInfo.tahun_ajaran || tahunAjaran}
                allData={allData}
                readOnly={readOnly}
                apiBase={apiBase}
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
                    <th rowSpan={2}>Aksi</th>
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
        </div>
      </div>

      {/* Upload modal: otomatis tetap aman karena toolbar hide saat readOnly */}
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
          safeOpenModal("success", "Data siswa berhasil diupload!", "Berhasil");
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
  );
}
