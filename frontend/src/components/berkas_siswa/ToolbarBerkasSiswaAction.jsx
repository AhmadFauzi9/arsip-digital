// FILE: src/components/berkas_siswa/ToolbarBerkasSiswaAction.jsx
"use client";

import React from "react";
import { safeOpenModal } from "@/components/Modal";
import { useUser } from "@/context/UserContext";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import {
  handleDownloadZipByKelas,
  handlePrintTable,
  handleBulkSoftDeleteByKelas,
} from "@/utils/berkasSiswaActionHandler";
import Icon from "@/components/ui/Icon";

import "@/styles/components/toolbar-button.css";

function normalizeKelasForCompare(kelasRaw) {
  return (kelasRaw || "")
    .toString()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/_/g, "")
    .replace(/-/g, "")
    .trim();
}

function getGradeFromKelas(kelasRaw) {
  const k = normalizeKelasForCompare(kelasRaw);
  if (!k) return 0;

  // default: digit di awal (7/8/9 dst)
  const c0 = k[0];
  if (c0 >= "0" && c0 <= "9") return parseInt(c0, 10);

  // fallback roman (kalau nanti kepakai)
  if (k.startsWith("XII")) return 12;
  if (k.startsWith("XI")) return 11;
  if (k.startsWith("X")) return 10;
  return 0;
}

function isKelas9(kelasRaw) {
  return getGradeFromKelas(kelasRaw) === 9;
}
function isKelas8(kelasRaw) {
  return getGradeFromKelas(kelasRaw) === 8;
}
function isKelas7(kelasRaw) {
  return getGradeFromKelas(kelasRaw) === 7;
}

function nextTahunAjaran(ta) {
  // expect "2024-2025"
  const s = (ta || "").toString().trim();
  const parts = s.split("-");
  if (parts.length !== 2) return "";
  const y1 = parseInt(parts[0], 10);
  const y2 = parseInt(parts[1], 10);
  if (!Number.isFinite(y1) || !Number.isFinite(y2)) return "";
  // normalnya y2 = y1+1, tapi tetap kita naikkan 1 dari masing-masing
  return `${y1 + 1}-${y2 + 1}`;
}

export default function ToolbarBerkasSiswaAction({
  onActionSuccess = () => {},
  activeTab,
  onUploadBatch,
  onAddSiswa,
  apiBase = "berkas_siswa",
  tahunAjaran,
  allData = [], // dataset mentah semua kelas (untuk validasi)
  readOnly = false, // true jika sedang di menu arsip (hide tombol mutasi)
}) {
  const { role } = useUser();

  const handleWarning = (action) => {
    safeOpenModal(
      "info",
      `Tidak ada data untuk ${action}. Pastikan Anda berada di halaman kelas yang benar.`,
      "Peringatan"
    );
  };

  const canMutate = role === "superuser" || role === "admin";
  const showArchiveButton = canMutate && !readOnly && isKelas9(activeTab);

  const showNaikKelas8 = canMutate && !readOnly && isKelas8(activeTab);
  const showNaikKelas7 = canMutate && !readOnly && isKelas7(activeTab);

  const rowsTahunIni = (allData || []).filter((it) => {
    const ta = it.tahun_ajaran || it.TahunAjaran || "";
    return (
      (ta || "").toString().trim() === (tahunAjaran || "").toString().trim()
    );
  });

  const countKelas9TahunIni = rowsTahunIni.filter((it) =>
    isKelas9(it.kelas || it.Kelas)
  ).length;

  const countKelas8TahunIni = rowsTahunIni.filter((it) =>
    isKelas8(it.kelas || it.Kelas)
  ).length;

  const handleArsipkanKelasAktif = async () => {
    if (!activeTab) {
      handleWarning("diarsipkan");
      return;
    }
    if (!tahunAjaran) {
      safeOpenModal(
        "error",
        "Tahun ajaran tidak ditemukan. Silakan pastikan data kelas sudah tampil dengan benar.",
        "Gagal"
      );
      return;
    }

    // Validasi data pada tab aktif: INDUK & NISN wajib
    const rowsKelasIni = (allData || []).filter((it) => {
      const k = it.kelas || it.Kelas || "";
      const ta = it.tahun_ajaran || it.TahunAjaran || "";
      return k === activeTab && ta === tahunAjaran;
    });

    if (rowsKelasIni.length === 0) {
      safeOpenModal(
        "info",
        `Tidak ada data siswa pada kelas ${activeTab} untuk tahun ajaran ${tahunAjaran}.`,
        "Peringatan"
      );
      return;
    }

    const invalid = rowsKelasIni.filter((it) => {
      const induk = (it.induk || it.Induk || "").toString().trim();
      const nisn = (it.nisn || it.NISN || "").toString().trim();
      return !induk || !nisn;
    });

    if (invalid.length > 0) {
      const sample = invalid
        .slice(0, 10)
        .map((it) => it.nama_siswa || it.NamaSiswa || "(tanpa nama)")
        .join(", ");

      safeOpenModal(
        "error",
        `Gagal arsipkan karena masih ada ${
          invalid.length
        } siswa yang INDUK/NISN belum lengkap.\n\nContoh: ${sample}${
          invalid.length > 10 ? " ..." : ""
        }\n\nLengkapi INDUK & NISN terlebih dahulu.`,
        "Validasi Gagal"
      );
      return;
    }

    safeOpenModal(
      "confirm",
      `Anda yakin ingin mengarsipkan kelas ${activeTab} tahun ajaran ${tahunAjaran}?`,
      "Konfirmasi",
      async () => {
        safeOpenModal(
          "loading",
          `Mengarsipkan kelas ${activeTab}...`,
          "Memproses"
        );

        try {
          await makeAuthenticatedRequest(
            api(`/berkas_siswa/arsipkan-kelas-9`),
            {
              method: "POST",
              body: JSON.stringify({
                tahun_ajaran: tahunAjaran,
                kelas: activeTab,
              }),
            }
          );

          safeOpenModal(
            "success",
            `Berhasil mengarsipkan kelas ${activeTab}.`,
            "Berhasil"
          );
          onActionSuccess();
        } catch (err) {
          safeOpenModal(
            "error",
            `Gagal mengarsipkan kelas: ${
              err?.message || "Terjadi kesalahan pada server."
            }`,
            "Gagal"
          );
        }
      }
    );
  };

  const handleNaikkanKelas = async (fromGrade) => {
    if (!tahunAjaran) {
      safeOpenModal("error", "Tahun ajaran tidak ditemukan.", "Gagal");
      return;
    }

    const toTA = nextTahunAjaran(tahunAjaran);
    if (!toTA) {
      safeOpenModal(
        "error",
        `Format tahun ajaran tidak valid: "${tahunAjaran}". Harus format "2024-2025".`,
        "Gagal"
      );
      return;
    }

    // Validasi sesuai PDF
    if (fromGrade === 8) {
      if (countKelas9TahunIni > 0) {
        safeOpenModal(
          "error",
          `Kelas 9 tahun ajaran ${tahunAjaran} belum diarsipkan.\n\nSilakan arsipkan kelas 9 terlebih dahulu sebelum menaikkan kelas 8 → 9.`,
          "Validasi Gagal"
        );
        return;
      }
    }

    if (fromGrade === 7) {
      if (countKelas8TahunIni > 0) {
        safeOpenModal(
          "error",
          `Kelas 8 harus dinaikkan terlebih dahulu sebelum menaikkan kelas 7 → 8.`,
          "Validasi Gagal"
        );
        return;
      }
      // optional: pastikan kelas 9 juga kosong
      if (countKelas9TahunIni > 0) {
        safeOpenModal(
          "error",
          `Silakan arsipkan kelas 9 terlebih dahulu.`,
          "Validasi Gagal"
        );
        return;
      }
    }

    const label = fromGrade === 8 ? "8 → 9" : "7 → 8";

    safeOpenModal(
      "confirm",
      `Anda yakin ingin menaikkan kelas ${label}?\n\nTahun ajaran:\n- Dari: ${tahunAjaran}\n- Ke : ${toTA}`,
      "Konfirmasi Naik Kelas",
      async () => {
        safeOpenModal(
          "loading",
          `Memproses naik kelas ${label}...`,
          "Memproses"
        );

        try {
          await makeAuthenticatedRequest(
            api(`/berkas_siswa/rollover-tahun-ajaran`),
            {
              method: "POST",
              body: JSON.stringify({
                from_tahun_ajaran: tahunAjaran,
                to_tahun_ajaran: toTA,
                // untuk backend agar tahu step-nya (kalau controller kamu sudah handle)
                step: fromGrade === 8 ? "8_to_9" : "7_to_8",
                from_kelas_prefix: fromGrade === 8 ? "8" : "7",
              }),
            }
          );

          safeOpenModal(
            "success",
            `Berhasil menaikkan kelas ${label}.`,
            "Berhasil"
          );
          onActionSuccess();
        } catch (err) {
          safeOpenModal(
            "error",
            `Gagal menaikkan kelas ${label}: ${
              err?.message || "Terjadi kesalahan pada server."
            }`,
            "Gagal"
          );
        }
      }
    );
  };

  return (
    <>
      <div className="container-filters berkas-siswa-toolbar">
        <div className="toolbar-actions">
          {/* === TAMBAH SISWA (HIDE di arsip) === */}
          {!readOnly && (
            <button
              id="addSiswaBtn"
              title="Tambah Data Siswa"
              onClick={onAddSiswa}
            >
              <Icon
                src="/icons/add-profile-blue.svg"
                alt="Add Siswa"
                className="toolbar-button add-siswa-icon"
              />
            </button>
          )}
          {/* === UPLOAD BATCH (HIDE di arsip) === */}
          {!readOnly && (
            <button
              id="uploadBatchBtn"
              title="Upload Data Siswa (Excel)"
              onClick={onUploadBatch}
            >
              <Icon
                src="/icons/upload-batch-black.svg"
                alt="Upload Batch"
                className="toolbar-button upload-batch-icon"
              />
            </button>
          )}
          {/* === ARSIPKAN KELAS (HANYA kelas 9 aktif) === */}
          {showArchiveButton && (
            <button
              id="arsipkanKelasBtn"
              title={`Arsipkan Kelas ${activeTab} (${tahunAjaran || "-"})`}
              onClick={handleArsipkanKelasAktif}
            >
              <Icon
                src="/icons/white-archive-bookfile.svg"
                alt="Arsipkan Kelas"
                className="toolbar-button arsipkan-berkas-icon"
              />
            </button>
          )}
          {/* === NAIKKAN KELAS 8 -> 9 (HANYA saat tab kelas 8 aktif) === */}
          {showNaikKelas8 && (
            <button
              id="naikKelas8to9Btn"
              title={`Naikkan Kelas 8 → 9 (${tahunAjaran || "-"})`}
              onClick={() => handleNaikkanKelas(8)}
            >
              <Icon
                src="/icons/arrow-up.svg"
                alt="Naikkan Kelas 8 ke 9"
                className="toolbar-button arsipkan-berkas-icon"
              />
            </button>
          )}
          {/* === NAIKKAN KELAS 7 -> 8 (HANYA saat tab kelas 7 aktif) === */}
          {showNaikKelas7 && (
            <button
              id="naikKelas7to8Btn"
              title={`Naikkan Kelas 7 → 8 (${tahunAjaran || "-"})`}
              onClick={() => handleNaikkanKelas(7)}
            >
              <Icon
                src="/icons/arrow-up.svg"
                alt="Naikkan Kelas 7 ke 8"
                className="toolbar-button arsipkan-berkas-icon"
              />
            </button>
          )}
          {/* === DOWNLOAD ZIP (boleh di arsip juga) === */}
          <button
            id="downloadZipBtn"
            title={`Download Semua Berkas (ZIP) untuk ${
              activeTab ? activeTab : "kelas ini"
            }`}
            onClick={async () => {
              if (!activeTab) {
                handleWarning("diunduh (ZIP)");
                return;
              }
              safeOpenModal(
                "loading",
                `Sedang menyiapkan semua berkas ${activeTab}...`,
                "Memulai Download"
              );
              try {
                await handleDownloadZipByKelas(activeTab, {
                  apiBase,
                  tahunAjaran: tahunAjaran || "",
                });
                safeOpenModal(
                  "success",
                  `Berhasil download data ${activeTab}`,
                  "Berhasil"
                );
              } catch (err) {
                safeOpenModal(
                  "error",
                  `Gagal Download ZIP: ${
                    err?.message || "Terjadi kesalahan pada server."
                  }`,
                  "Peringatan"
                );
              }
            }}
          >
            <Icon
              src="/icons/zip-file.svg"
              alt="Download ZIP"
              className="toolbar-button zip-icon"
            />
          </button>
          {/* === PRINT TABLE (boleh di arsip juga) === */}
          <button
            id="printTableBtn"
            title="Cetak Tabel yang Ditampilkan"
            onClick={() => {
              if (!activeTab) {
                handleWarning("dicetak");
                return;
              }
              handlePrintTable();
            }}
          >
            <Icon
              src="/icons/print-black.svg"
              alt="Print Table"
              className="toolbar-button print-icon"
            />
          </button>
          {/* === DELETE ALL (HIDE di arsip) === */}
          {!readOnly && canMutate && (
            <button
              id="deleteAllBtn"
              title={`Hapus Semua Data di ${activeTab || "-"} (Soft Delete)`}
              onClick={() => {
                if (!activeTab) {
                  handleWarning("dihapus");
                  return;
                }
                safeOpenModal(
                  "confirm",
                  `Anda yakin ingin memindahkan SEMUA data di '${activeTab}' ke Sampah?`,
                  "Konfirmasi",
                  async () => {
                    safeOpenModal(
                      "loading",
                      "Menghapus data, mohon tunggu...",
                      "Menghapus"
                    );
                    try {
                      await handleBulkSoftDeleteByKelas(activeTab);
                      safeOpenModal(
                        "success",
                        "Berhasil dipindahkan ke sampah.",
                        "Berhasil"
                      );
                      onActionSuccess();
                    } catch (err) {
                      safeOpenModal(
                        "error",
                        `Gagal menghapus data: ${
                          err?.message || "Terjadi kesalahan pada server."
                        }`,
                        "Gagal"
                      );
                    }
                  }
                );
              }}
            >
              <Icon
                src="/icons/trash-list.svg"
                alt="Delete All"
                className="toolbar-button delete-all-icon"
              />
            </button>
          )}
        </div>
      </div>
    </>
  );
}
