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

  // --- EFFECTS ---

  // 1. Setup Data
  useEffect(() => {
    if (Modal.initializeHelpers) Modal.initializeHelpers(setModal);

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

    const filteredData = allData.filter((item) => item.kelas === nextTab);
    setData(filteredData);

    if (filteredData.length > 0) {
      setClassInfo({
        kelas: filteredData[0].kelas,
        wali_kelas: filteredData[0].wali_kelas || "Tidak diketahui",
        tahun_ajaran: filteredData[0].tahun_ajaran || "2024-2025",
      });
    } else {
      setClassInfo({});
    }
  }, [allData, activeTab, initialActiveTab]);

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

  // --- STYLING HELPERS ---
  const getKeteranganStyle = (ketRaw) => {
    const ket = (ketRaw || "").toString().toUpperCase();
    if (ket.includes("BLUR") || ket.includes("RUSAK")) return "keterangan-blur";
    if (ket.includes("KURANG") || ket.includes("BELUM"))
      return "keterangan-kurang";
    if (ket.includes("LENGKAP")) return "keterangan-lengkap";
    return "keterangan-default";
  };

  const getBerkasIcon = (hasFile, statusText = "") => {
    const isBlur = (statusText || "").toLowerCase().includes("blur");
    if (hasFile && isBlur)
      return {
        icon: "/icons/check-orange.svg",
        alt: "Blur",
        className: "status-blur",
      };
    if (hasFile)
      return {
        icon: "/icons/check-green-bold.svg",
        alt: "Ada",
        className: "status-ada",
      };
    return { icon: null, alt: "", className: "" };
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
            Tidak ada data berkas siswa untuk kelas {activeTab}.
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
          <td style={{ textAlign: "center" }}>{no}</td>
          <td style={{ textAlign: "center" }}>{item.induk || "-"}</td>
          <td style={{ textAlign: "center" }}>{item.nisn || "-"}</td>
          <td className="keterangan">
            {item.nama_siswa || item.NamaSiswa || "-"}
          </td>

          {/* Ikon Status File */}
          {[
            { has: item.has_ijazah_depan, ket: item.keterangan },
            { has: item.has_ijazah_belakang, ket: item.keterangan },
            { has: item.has_kk, ket: item.keterangan },
          ].map((fileStat, i) => {
            const iconData = getBerkasIcon(fileStat.has, fileStat.ket);
            return (
              <td
                key={i}
                className="berkas-cell"
                style={{ textAlign: "center" }}
              >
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

          {/* === GROUP ACTION BUTTONS === */}
          {/* Semua logic tombol (View, Edit, Download, Delete File, Trash) ada di sini */}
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
                    <th colSpan={2}>Ijazah</th>
                    <th rowSpan={2}>KK</th>
                    <th rowSpan={2}>Keterangan</th>
                    <th rowSpan={2} width="180">
                      Aksi
                    </th>
                  </tr>
                  <tr>
                    <th>Depan</th>
                    <th>Belakang</th>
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
              safeOpenModal("info", "Upload berhasil!", "Berhasil");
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
