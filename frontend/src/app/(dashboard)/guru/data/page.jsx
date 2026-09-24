// frontend/src/app/(dashboard)/guru/data/page.jsx
"use client";

import { useEffect, useState } from "react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Icon from "@/components/ui/Icon";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import Modal, { safeOpenModal } from "@/components/Modal";

import "@/styles/style.css";
import "@/styles/table.css";
import "@/styles/components/modal.css";

export default function GuruDataPage() {
  const [rows, setRows] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [waliModal, setWaliModal] = useState({
    isOpen: false,
    guru: null,
    selectedKelasId: "",
    saving: false,
  });

  // init helper modal global (biar safeOpenModal tidak “mati” ketika modal belum siap)
  useEffect(() => {
    try {
      if (Modal.initializeHelpers) Modal.initializeHelpers(() => {});
    } catch {
      // no-op
    }
  }, []);

  async function fetchKelas() {
    try {
      const res = await makeAuthenticatedRequest(api("/master/kelas"), {
        method: "GET",
      });
      const arr = Array.isArray(res)
        ? res
        : Array.isArray(res?.data)
          ? res.data
          : [];
      setKelasList(arr);
    } catch (err) {
      console.warn("Gagal fetch /master/kelas:", err);
    }
  }

  async function fetchRows() {
    setLoading(true);
    try {
      const res = await makeAuthenticatedRequest(api("/guru/list"), {
        method: "GET",
      });

      // backend bisa balikin array langsung ATAU {data:[...]}
      const arr = Array.isArray(res)
        ? res
        : Array.isArray(res?.data)
          ? res.data
          : [];
      setRows(arr);
    } catch (err) {
      console.error("Gagal fetch /guru/list:", err);
      safeOpenModal(
        "error",
        err?.message || "Gagal memuat data guru.",
        "Error",
      );
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchRows();
    fetchKelas();
  }, []);

  function handleOpenWaliModal(guru) {
    const guruId = guru?.ID || guru?.id;
    const currentClass = kelasList.find((k) => k.wali_kelas_id === guruId);
    setWaliModal({
      isOpen: true,
      guru,
      selectedKelasId: currentClass ? String(currentClass.id) : "",
      saving: false,
    });
  }

  async function handleSaveWali() {
    if (!waliModal.guru) return;
    const guruId = waliModal.guru?.ID || waliModal.guru?.id;
    setWaliModal((prev) => ({ ...prev, saving: true }));

    try {
      if (waliModal.selectedKelasId) {
        await makeAuthenticatedRequest(
          api(`/master/kelas/${waliModal.selectedKelasId}/wali`),
          {
            method: "PUT",
            body: JSON.stringify({ wali_kelas_id: guruId }),
          }
        );
      } else {
        // Unassign if previously assigned
        const currentClass = kelasList.find((k) => k.wali_kelas_id === guruId);
        if (currentClass) {
          await makeAuthenticatedRequest(
            api(`/master/kelas/${currentClass.id}/wali`),
            {
              method: "PUT",
              body: JSON.stringify({ wali_kelas_id: null }),
            }
          );
        }
      }

      safeOpenModal(
        "success",
        "Penugasan wali kelas berhasil disimpan.",
        "Berhasil"
      );
      setWaliModal({
        isOpen: false,
        guru: null,
        selectedKelasId: "",
        saving: false,
      });
      await Promise.all([fetchRows(), fetchKelas()]);
    } catch (err) {
      console.error("Gagal simpan wali kelas:", err);
      safeOpenModal(
        "error",
        err?.message || "Gagal memperbarui wali kelas.",
        "Error"
      );
      setWaliModal((prev) => ({ ...prev, saving: false }));
    }
  }

  return (
    <div className="container">
      <div className="card-header">
        <Icon
          src="/icons/add-profile-white.svg"
          className="icon-title"
          alt="Icon"
        />
        <div className="title">
          <h1>Data Guru</h1>
          <Breadcrumb />
        </div>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 12,
          }}
        >
          <button
            className="btn btn-primary"
            onClick={() => {
              fetchRows();
              fetchKelas();
            }}
          >
            Refresh
          </button>
          <div style={{ opacity: 0.8, fontSize: 13 }}>
            Total: <b>{rows.length}</b>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 50 }}>No</th>
                <th>Nama</th>
                <th style={{ width: 150 }}>NIP/NIY</th>
                <th style={{ width: 140 }}>No HP</th>
                <th>Jabatan</th>
                <th style={{ width: 140 }}>Wali Kelas</th>
                <th style={{ width: 120, textAlign: "center" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>Memuat data...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7}>Tidak ada data guru.</td>
                </tr>
              ) : (
                rows.map((g, idx) => {
                  const guruId = g?.ID || g?.id;
                  const nama =
                    g?.NamaLengkap || g?.nama_lengkap || g?.name || "-";
                  const nip = g?.NipNiy || g?.nip_niy || "-";
                  const hp = g?.NoHp || g?.no_hp || "-";
                  const jabatans = Array.isArray(g?.jabatans)
                    ? g.jabatans
                        .map((j) => j?.Nama || j?.nama)
                        .filter(Boolean)
                        .join(", ")
                    : "-";

                  // Cari kelas yang dibina oleh guru ini
                  const kelasBinaan = kelasList.filter(
                    (k) => k.wali_kelas_id === guruId
                  );
                  const displayWali =
                    kelasBinaan.length > 0
                      ? kelasBinaan.map((k) => k.nama_kelas).join(", ")
                      : "-";

                  return (
                    <tr key={guruId || idx}>
                      <td>{idx + 1}</td>
                      <td>{nama}</td>
                      <td>{nip}</td>
                      <td>{hp}</td>
                      <td>{jabatans || "-"}</td>
                      <td>
                        <span
                          style={
                            displayWali !== "-"
                              ? {
                                  fontWeight: 600,
                                  color: "#0d6efd",
                                }
                              : { color: "#888" }
                          }
                        >
                          {displayWali}
                        </span>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          style={{
                            padding: "4px 8px",
                            fontSize: "12px",
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                          onClick={() => handleOpenWaliModal(g)}
                        >
                          Set Wali
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 10, opacity: 0.7, fontSize: 12 }}>
          Data wali kelas terhubung langsung ke Master Kelas (FK guru_id ON DELETE SET NULL).
        </div>
      </div>

      {/* Modal Penugasan Wali Kelas */}
      {waliModal.isOpen && (
        <div
          className="modal-overlay"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1050,
          }}
        >
          <div
            className="modal-container"
            style={{
              background: "#fff",
              borderRadius: 8,
              padding: 24,
              width: "100%",
              maxWidth: 450,
              boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
            }}
          >
            <h3
              style={{
                margin: "0 0 16px 0",
                fontSize: 18,
                fontWeight: 600,
              }}
            >
              Tugaskan Wali Kelas
            </h3>
            <div style={{ marginBottom: 12 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  color: "#666",
                  marginBottom: 4,
                }}
              >
                Guru:
              </label>
              <div style={{ fontWeight: 600, fontSize: 15 }}>
                {waliModal.guru?.NamaLengkap ||
                  waliModal.guru?.nama_lengkap ||
                  waliModal.guru?.name ||
                  "-"}
              </div>
            </div>
            <div style={{ marginBottom: 20 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  color: "#666",
                  marginBottom: 6,
                }}
              >
                Pilih Kelas:
              </label>
              <select
                value={waliModal.selectedKelasId}
                onChange={(e) =>
                  setWaliModal((prev) => ({
                    ...prev,
                    selectedKelasId: e.target.value,
                  }))
                }
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #ccc",
                  fontSize: 14,
                }}
                disabled={waliModal.saving}
              >
                <option value="">-- Tidak Ada / Kosongkan --</option>
                {kelasList.map((k) => {
                  const ta = k?.tahun_ajaran?.kode
                    ? ` (${k.tahun_ajaran.kode})`
                    : "";
                  const currentWali =
                    k?.wali_kelas &&
                    k.wali_kelas.id !==
                      (waliModal.guru?.ID || waliModal.guru?.id)
                      ? ` - Saat ini: ${
                          k.wali_kelas.nama_lengkap || k.wali_kelas.name
                        }`
                      : "";
                  return (
                    <option key={k.id} value={k.id}>
                      Kelas {k.nama_kelas}
                      {ta}
                      {currentWali}
                    </option>
                  );
                })}
              </select>
              {kelasList.length === 0 && (
                <p
                  style={{
                    fontSize: 12,
                    color: "#888",
                    marginTop: 6,
                  }}
                >
                  Belum ada kelas di master_kelas. Kelas dibuat otomatis saat upload berkas siswa.
                </p>
              )}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
              }}
            >
              <button
                type="button"
                className="btn"
                onClick={() =>
                  setWaliModal({
                    isOpen: false,
                    guru: null,
                    selectedKelasId: "",
                    saving: false,
                  })
                }
                disabled={waliModal.saving}
                style={{
                  padding: "6px 14px",
                  borderRadius: 6,
                  border: "1px solid #ccc",
                  background: "#f8f9fa",
                  cursor: "pointer",
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveWali}
                disabled={waliModal.saving}
                style={{
                  padding: "6px 16px",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                {waliModal.saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
