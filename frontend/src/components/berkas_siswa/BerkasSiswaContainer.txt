// components/berkas_siswa/BerkasSiswaContainer.jsx
// Ini adalah jantung dari halaman berkas siswa Anda yang akan digunakan untuk semua tingkatan kelas.

"use client";

import { useEffect, useState } from "react";
import Modal, { safeOpenModal, safeCloseModal } from "@/components/Modal";
import {
  handleViewIjazah,
  handleViewKK,
  handleDeleteIjazah,
  handleDeleteKK,
  handlePermanentDeleteIjazah,
  handlePermanentDeleteKK,
} from "@/utils/berkasSiswaActionHandler";
import ActionButtonsBerkasSiswa from "@/components/berkas_siswa/ActionButtonsBerkasSiswa";
import ToolbarBerkasSiswaAction from "@/components/berkas_siswa/ToolbarBerkasSiswaAction";
import { UploadBerkasSiswaForm } from "@/components/berkas_siswa/uploadBerkasSiswaFormModal";

// Import fungsi fetch yang sudah kita buat
import { fetchBerkasSiswaByTingkat } from "@/utils/berkasSiswaActionHandler";

import "@/styles/arsip-ijazah.css";
import "@/styles/style.css";
import "@/styles/berkas_siswa.css";
import "@/styles/components/modal-edit-ijazah.css";

export function BerkasSiswaContainer({ initialData, tingkat }) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [selectedItems, setSelectedItems] = useState([]);

  const [classInfo, setClassInfo] = useState({});
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadItem, setUploadItem] = useState(null);

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // Fungsi untuk refresh data, akan dipanggil setelah aksi (upload, hapus, dll.)
  const refreshData = async () => {
    setLoading(true);
    try {
      const arr = await fetchBerkasSiswaByTingkat(tingkat);
      setData(arr);
      if (arr.length > 0) {
        setClassInfo({
          kelas: arr[0].kelas,
          wali_kelas: arr[0].wali_kelas || "Tidak diketahui",
          tahun_ajaran: arr[0].tahun_ajaran || "2024-2025",
        });
      } else {
        setClassInfo({});
      }
    } catch (err) {
      console.error("Gagal memuat ulang berkas siswa:", err);
      safeOpenModal(
        "error",
        err?.message || "Gagal memuat ulang data.",
        "Peringatan"
      );
    } finally {
      setLoading(false);
    }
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
            Tidak ada data untuk tingkat {tingkat.replace("_", " ")}.
          </td>
        </tr>
      );

    return data.map((item, idx) => {
      const no = idx + 1;
      const berkasIjazah = getBerkasIcon(item.berkas_ijazah);
      const berkasKK = getBerkasIcon(item.berkas_kk);
      const ketClassName = getKeteranganStyle(item.keterangan);

      return (
        <tr key={item.ID || idx}>
          <td style={{ textAlign: "center" }}>{no}</td>
          <td style={{ textAlign: "center" }}>{item.induk || "-"}</td>
          <td style={{ textAlign: "center" }}>{item.nisn || "-"}</td>
          <td className="keterangan">
            {item.nama_siswa || item.NamaSiswa || "-"}
          </td>
          <td className="berkas-cell">
            <div style={{ textAlign: "center" }}>
              <img
                className={berkasIjazah.className}
                src={berkasIjazah.icon}
                alt={berkasIjazah.alt}
              />
            </div>
          </td>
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
                  berkasIjazah.active &&
                  handlePermanentDeleteIjazah(item, refreshData)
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
                  berkasKK.active && handlePermanentDeleteKK(item, refreshData)
                }
              >
                <img src="/icons/delete-file-red.svg" alt="Delete" />
              </button>
            </div>
          </td>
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
            <h1>
              Arsip Berkas Siswa - {tingkat.replace("_", " ").toUpperCase()}
            </h1>
          </div>
        </div>
        <div className="card">
          <div className="container-table">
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
                openModal={safeOpenModal}
                onActionSuccess={refreshData}
                tingkat={tingkat}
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
                    <th colSpan={2}>Berkas Ijazah</th>
                    <th colSpan={2}>Berkas KK</th>
                    <th rowSpan={2}>Keterangan</th>
                    <th rowSpan={2}>Aksi</th>
                  </tr>
                  <tr>
                    <th>Status</th>
                    <th>Aksi</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>{renderRows()}</tbody>
              </table>
            </div>
          </div>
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
      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({ ...modal, isOpen: false })}
        onConfirm={async () => {
          if (modal.onConfirm) await modal.onConfirm();
        }}
      />
    </div>
  );
}
