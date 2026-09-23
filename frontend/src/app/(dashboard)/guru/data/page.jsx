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
  const [loading, setLoading] = useState(true);

  // init helper modal global (biar safeOpenModal tidak “mati” ketika modal belum siap)
  useEffect(() => {
    try {
      if (Modal.initializeHelpers) Modal.initializeHelpers(() => {});
    } catch {
      // no-op
    }
  }, []);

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
  }, []);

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
          <button className="btn btn-primary" onClick={fetchRows}>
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
                <th style={{ width: 70 }}>No</th>
                <th>Nama</th>
                <th style={{ width: 170 }}>NIP/NIY</th>
                <th style={{ width: 170 }}>No HP</th>
                <th>Jabatan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Memuat data...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>Tidak ada data guru.</td>
                </tr>
              ) : (
                rows.map((g, idx) => {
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

                  return (
                    <tr key={g?.ID || g?.id || idx}>
                      <td>{idx + 1}</td>
                      <td>{nama}</td>
                      <td>{nip}</td>
                      <td>{hp}</td>
                      <td>{jabatans || "-"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 10, opacity: 0.7, fontSize: 12 }}>
          Catatan: kalau backend mengembalikan format berbeda (bukan array /
          bukan {`{data:[]}`}), tinggal sesuaikan mapping di `fetchRows()`.
        </div>
      </div>
    </div>
  );
}
