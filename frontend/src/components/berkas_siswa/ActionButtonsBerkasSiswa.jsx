// FILE: src/components/ActionButtonsBerkasSiswa.jsx
"use client";

import React, { useState, useRef } from "react";
import { safeOpenModal, safeCloseModal } from "@/components/Modal";
import {
  handleEdit,
  handleSingleDownloadMultipleFiles,
  handleTrash,
  handleViewIjazah,
  handleViewKK,
  // untuk SoftDelete ganti ke
  // handleDeleteIjazah,
  // handleDeleteIjazahDepan,
  // handleDeleteIjazahBelakang,
  // handleDeleteKK,
  handlePermanentDeleteIjazah,
  handlePermanentDeleteIjazahDepan,
  handlePermanentDeleteIjazahBelakang,
  handlePermanentDeleteKK,
} from "@/utils/berkasSiswaActionHandler";
import { useUser } from "@/context/UserContext";
import Icon from "@/components/ui/Icon";

// --- KOMPONEN INTERNAL PINTAR (Smart Wrapper) ---
const SmartDropdownWrapper = ({
  iconSrc,
  altText,
  btnClass,
  children,
  title,
}) => {
  const [isDropUp, setIsDropUp] = useState(false);
  const wrapperRef = useRef(null);

  const checkPosition = () => {
    if (wrapperRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom;

      if (spaceBelow < 180) {
        setIsDropUp(true);
      } else {
        setIsDropUp(false);
      }
    }
  };

  return (
    <div
      className="action-wrapper dropdown-hover-trigger"
      ref={wrapperRef}
      onMouseEnter={checkPosition}
    >
      <button className={btnClass} title={title}>
        {/* BERSIH: Tidak ada style inline, warna & ukuran ikut CSS btnClass */}
        <Icon src={iconSrc} alt={altText} />
      </button>

      <div className={`custom-dropdown-menu ${isDropUp ? "drop-up" : ""}`}>
        {children}
      </div>
    </div>
  );
};

// --- KOMPONEN UTAMA ---
export default function ActionButtonsBerkasSiswa({
  item,
  onActionSuccess = () => {},
  onUploadClick = () => {},
  readOnly = false,
  apiBase = "berkas_siswa",
}) {
  const triggerView = async (type) => {
    if (type === "kk") {
      await handleViewKK(item, { apiBase });
    } else if (type === "ijazah_depan") {
      await handleViewIjazah(item, "ijazah_depan", { apiBase });
    } else if (type === "ijazah_belakang") {
      await handleViewIjazah(item, "ijazah_belakang", { apiBase });
    }
  };

  const { role } = useUser();
  const roleNorm = String(role || "").toLowerCase();

  const triggerDeleteFile = (type) => {
    if (type === "ijazah_depan") {
      handlePermanentDeleteIjazahDepan(item, onActionSuccess);
      return;
    }
    if (type === "ijazah_belakang") {
      handlePermanentDeleteIjazahBelakang(item, onActionSuccess);
      return;
    }
    if (type === "kk") {
      handlePermanentDeleteKK(item, onActionSuccess);
      return;
    }
  };

  const handleDeleteStudent = () => {
    const studentName = item.NamaSiswa || item.nama_siswa || "siswa ini";
    safeOpenModal(
      "confirm",
      `Apakah Anda yakin ingin menghapus data dan berkas (Ijazah & KK) ?`,
      "Konfirmasi Hapus Siswa",
      async () => {
        try {
          safeOpenModal("loading", "Menghapus data siswa...");
          await handleTrash(item, onActionSuccess);
          safeCloseModal();
          safeOpenModal(
            "success",
            `Data ${studentName} berhasil dihapus.`,
            "Berhasil"
          );
        } catch (err) {
          safeCloseModal();
          safeOpenModal(
            "error",
            err?.message || "Gagal menghapus data.",
            "Error"
          );
        }
      }
    );
  };

  const hasIjazahDepan = item.has_ijazah_depan;
  const hasIjazahBelakang = item.has_ijazah_belakang;
  const hasKK = item.has_kk;

  return (
    <td className="btn-action">
      <div className="action-buttons-wrapper">
        {/* === 1. SMART VIEW DROPDOWN === */}
        <SmartDropdownWrapper
          iconSrc="/icons/view-eye-black.svg"
          altText="View"
          btnClass="btn-view"
          title="Lihat Berkas"
        >
          <button
            className={`dropdown-item ${!hasIjazahDepan ? "disabled" : ""}`}
            onClick={() => hasIjazahDepan && triggerView("ijazah_depan")}
          >
            <span
              className={`dot-indicator ${
                hasIjazahDepan ? "dot-green" : "dot-red"
              }`}
            ></span>
            Lihat Ijazah Depan
          </button>

          <button
            className={`dropdown-item ${!hasIjazahBelakang ? "disabled" : ""}`}
            onClick={() => hasIjazahBelakang && triggerView("ijazah_belakang")}
          >
            <span
              className={`dot-indicator ${
                hasIjazahBelakang ? "dot-green" : "dot-red"
              }`}
            ></span>
            Lihat Transkrip
          </button>

          <div className="dropdown-divider"></div>

          <button
            className={`dropdown-item ${!hasKK ? "disabled" : ""}`}
            onClick={() => hasKK && triggerView("kk")}
          >
            <span
              className={`dot-indicator ${hasKK ? "dot-green" : "dot-red"}`}
            ></span>
            Lihat KK
          </button>
        </SmartDropdownWrapper>

        {/* === 2. EDIT & UPLOAD === */}
        {!readOnly && (
          <button
            className="btn-edit"
            title="Edit Data & Upload Berkas"
            onClick={() => handleEdit(item, onUploadClick)}
          >
            <Icon src="/icons/edit-blue.svg" alt="Edit" />
          </button>
        )}

        {/* === 3. DOWNLOAD === */}
        <button
          title="Download Berkas"
          className="btn-download"
          onClick={async () => {
            try {
              safeOpenModal("loading", "Memproses download...");
              const msg = await handleSingleDownloadMultipleFiles(item, {
                apiBase,
              });
              safeCloseModal();
              safeOpenModal("info", msg, "Berhasil");
            } catch (err) {
              safeCloseModal();
              safeOpenModal("error", err?.message, "Error");
            }
          }}
        >
          <Icon src="/icons/download-green.svg" alt="Download" />
        </button>

        {/* === 4 & 5. DELETE === */}
        {!readOnly && (roleNorm === "superuser" || roleNorm === "admin") && (
          <>
            {/* <SmartDropdownWrapper
              iconSrc="/icons/delete-file-red.svg"
              altText="Delete File"
              btnClass="btn-delete"
              title="Hapus File Spesifik"
            >
              <button
                className={`dropdown-item ${!hasIjazahDepan ? "disabled" : ""}`}
                onClick={() =>
                  hasIjazahDepan && triggerDeleteFile("ijazah_depan")
                }
              >
                <span
                  className={`dot-indicator ${
                    hasIjazahDepan ? "dot-green" : "dot-red"
                  }`}
                ></span>
                Hapus Ijazah Depan
              </button>

              <button
                className={`dropdown-item ${
                  !hasIjazahBelakang ? "disabled" : ""
                }`}
                onClick={() =>
                  hasIjazahBelakang && triggerDeleteFile("ijazah_belakang")
                }
              >
                <span
                  className={`dot-indicator ${
                    hasIjazahBelakang ? "dot-green" : "dot-red"
                  }`}
                ></span>
                Hapus Transkrip
              </button>

              <div className="dropdown-divider"></div>
              <button
                className={`dropdown-item ${!hasKK ? "disabled" : ""}`}
                onClick={() => hasKK && triggerDeleteFile("kk")}
              >
                <span
                  className={`dot-indicator ${hasKK ? "dot-green" : "dot-red"}`}
                ></span>
                Hapus KK
              </button>
            </SmartDropdownWrapper> */}

            <button
              className="btn-delete"
              title="Hapus Data Siswa"
              onClick={handleDeleteStudent}
            >
              <Icon src="/icons/delete-red.svg" alt="Delete" />
            </button>
          </>
        )}
      </div>
    </td>
  );
}
