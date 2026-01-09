// src/app/(dashboard)/berkas_siswa/trash_berkas_siswa/page.jsx
"use client";

import { useEffect, useState } from "react";
import Modal, { safeOpenModal } from "@/components/Modal";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import Icon from "@/components/ui/Icon";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ToolbarTrashBerkasSiswaActions from "@/components/trash_berkas_siswa/ToolbarTrashBerkasSiswaActions";
import ActionButtonsTrashBerkasSiswa from "@/components/trash_berkas_siswa/ActionButtonsTrashBerkasSiswa";

import "@/styles/arsip-ijazah.css";

// --- HELPERS: SORT KELAS (urut 7A, 7B, 8A, 9A, X, XI, XII) ---
const normalizeKelasKey = (kelas) =>
  (kelas || "")
    .toString()
    .toUpperCase()
    .replace(/[\s_-]/g, "")
    .trim();

const kelasSortKey = (kelas) => {
  const raw = (kelas || "").toString();
  const s = normalizeKelasKey(raw);
  if (!s) return { grade: 0, suffix: "", raw };

  if (s.startsWith("XII")) return { grade: 12, suffix: s.slice(3), raw };
  if (s.startsWith("XI")) return { grade: 11, suffix: s.slice(2), raw };
  if (s.startsWith("X")) return { grade: 10, suffix: s.slice(1), raw };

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

  return (A.raw || "").localeCompare(B.raw || "", "id", {
    numeric: true,
    sensitivity: "base",
  });
};

export default function TrashBerkasSiswaPage() {
  const [allData, setAllData] = useState([]);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedItems, setSelectedItems] = useState([]);
  const [activeTab, setActiveTab] = useState("");
  const [classes, setClasses] = useState([]);
  const [classInfo, setClassInfo] = useState({});
  const [searchQuery, setSearchQuery] = useState("");

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  useEffect(() => {
    try {
      if (Modal.initializeHelpers) Modal.initializeHelpers(setModal);
    } catch (e) {
      console.warn("Gagal init helper modal:", e);
    }
  }, []);

  const fetchTrash = async () => {
    setLoading(true);
    try {
      const res = await makeAuthenticatedRequest(api("/berkas_siswa/trash"), {
        method: "GET",
      });
      const arr = Array.isArray(res) ? res : res?.data ?? [];
      setAllData(arr);
    } catch (err) {
      console.error(err);
      setAllData([]);
      safeOpenModal("error", err?.message || "Gagal memuat trash.");
    } finally {
      setLoading(false);
      setSelectedItems([]);
    }
  };

  useEffect(() => {
    fetchTrash();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- efek: derive kelas tabs + filter data (tab + search) ---
  useEffect(() => {
    const uniqueClasses = [
      ...new Set(allData.map((it) => it.kelas).filter(Boolean)),
    ].sort(compareKelasTabs);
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

    let filteredData = allData.filter((it) =>
      nextTab ? it.kelas === nextTab : true
    );

    if (filteredData.length > 0) {
      setClassInfo({
        kelas: filteredData[0].kelas,
        wali_kelas: filteredData[0].wali_kelas || "-",
        tahun_ajaran: filteredData[0].tahun_ajaran || "-",
      });
    } else {
      setClassInfo({});
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filteredData = filteredData.filter((it) => {
        const nama = (it.nama_siswa || it.NamaSiswa || "").toLowerCase();
        const nisn = (it.nisn || it.NISN || "").toString();
        const induk = (it.induk || it.Induk || "").toString();
        return nama.includes(q) || nisn.includes(q) || induk.includes(q);
      });
    }

    setData(filteredData);
  }, [allData, activeTab, searchQuery]);

  const handleTabChange = (kelas) => {
    setActiveTab(kelas);
    setSelectedItems([]);
  };

  const getKeteranganStyle = (ketRaw) => {
    const ket = (ketRaw || "").toString().toUpperCase();
    if (ket.includes("KURANG") || ket.includes("BELUM"))
      return "keterangan-kurang";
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
      if (ket.includes("KK BLUR") || ket === "BLUR") isBlur = true;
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

  const isSelected = (item) => {
    const id = item?.ID ?? item?.id;
    return selectedItems.some((s) => (s?.ID ?? s?.id) === id);
  };

  const toggleRow = (item, checked) => {
    const id = item?.ID ?? item?.id;
    if (!id) return;
    if (checked) {
      if (!isSelected(item)) setSelectedItems((prev) => [...prev, item]);
    } else {
      setSelectedItems((prev) => prev.filter((s) => (s?.ID ?? s?.id) !== id));
    }
  };

  const toggleSelectAll = (checked) => {
    if (checked) {
      const itemsToAdd = data.filter((d) => !isSelected(d));
      setSelectedItems((prev) => [...prev, ...itemsToAdd]);
    } else {
      const idsToRemove = new Set(
        data.map((d) => d?.ID ?? d?.id).filter(Boolean)
      );
      setSelectedItems((prev) =>
        prev.filter((s) => !idsToRemove.has(s?.ID ?? s?.id))
      );
    }
  };

  const renderRows = () => {
    const colCount = 10;
    if (loading) {
      return (
        <tr>
          <td colSpan={colCount}>Memuat data...</td>
        </tr>
      );
    }
    if (!data.length) {
      return (
        <tr>
          <td colSpan={colCount}>
            {searchQuery
              ? `Tidak ada hasil pencarian "${searchQuery}"${
                  activeTab ? ` di kelas ${activeTab}.` : "."
                }`
              : "Tidak ada data di trash."}
          </td>
        </tr>
      );
    }

    return data.map((item, idx) => {
      const no = idx + 1;
      const rowClass = no % 2 !== 0 ? "row-even" : "row-odd";
      const ketClassName = getKeteranganStyle(item.keterangan);
      const itemId = item.ID || item.id || idx;

      return (
        <tr key={itemId} className={rowClass}>
          <td>
            <input
              type="checkbox"
              className="select-item"
              checked={isSelected(item)}
              onChange={(e) => toggleRow(item, e.target.checked)}
            />
          </td>
          <td className="nomor">{no}</td>
          <td className="induk">{item.induk || "-"}</td>
          <td className="nisn">{item.nisn || "-"}</td>
          <td className="keterangan">
            {item.nama_siswa || item.NamaSiswa || "-"}
          </td>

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

          <ActionButtonsTrashBerkasSiswa
            item={item}
            onActionSuccess={fetchTrash}
          />
        </tr>
      );
    });
  };

  const allSelectedOnTab =
    selectedItems.length > 0 &&
    data.length > 0 &&
    data.every((d) => isSelected(d));

  return (
    <div className="arsip-ijazah-body">
      <div className="container">
        <div className="card-header">
          <Icon
            src="/icons/trash-black.svg"
            alt="Trash"
            className="icon-title"
          />
          <div className="title">
            <h1 className="title-berkas-siswa">Trash Berkas Siswa</h1>
            <Breadcrumb />
          </div>

          <div className="title" style={{ marginLeft: "auto" }}>
            <div className="container-search">
              <input
                type="text"
                id="searchInput"
                placeholder="Cari Nama/NISN/Induk..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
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
                      <b>{classInfo.kelas || activeTab || "-"}</b>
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

              <ToolbarTrashBerkasSiswaActions
                selectedItems={selectedItems}
                onClearSelection={() => setSelectedItems([])}
                onActionSuccess={fetchTrash}
              />
            </div>

            <div className="container-ijazah-table">
              <table className="ijazah-table">
                <thead>
                  <tr>
                    <th rowSpan={2}>
                      <input
                        type="checkbox"
                        checked={allSelectedOnTab}
                        onChange={(e) => toggleSelectAll(e.target.checked)}
                      />
                    </th>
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
