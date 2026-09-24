// frontend/src/app/(dashboard)/settings/master/page.jsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Icon from "@/components/ui/Icon";
import Modal, { safeOpenModal } from "@/components/Modal";
import MasterTahunTable from "@/components/settings/MasterTahunTable";
import MasterKelasTable from "@/components/settings/MasterKelasTable";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

import "@/styles/style.css";
import "@/styles/table.css";
import "@/styles/components/modal.css";

export default function MasterSettingsPage() {
  const [activeTab, setActiveTab] = useState("tahun"); // 'tahun' | 'kelas' | 'statistik'
  const [loading, setLoading] = useState(true);

  // Data states
  const [tahunList, setTahunList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [statistik, setStatistik] = useState({
    total_tahun: 0,
    total_kelas: 0,
    kelas_tanpa_wali: 0,
    active_tahun: "-",
  });

  // Filter states untuk Tab Kelas
  const [filterTahun, setFilterTahun] = useState("");
  const [filterTingkat, setFilterTingkat] = useState("");

  const [modalFeedback, setModalFeedback] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const showFeedback = (type, message, title = "") => {
    setModalFeedback({
      isOpen: true,
      type,
      title: title || (type === "error" ? "Kesalahan" : "Berhasil"),
      message,
      onConfirm: null,
    });
  };

  const closeFeedback = () => {
    setModalFeedback((prev) => ({ ...prev, isOpen: false }));
  };

  // Fetch functions
  const fetchTahun = useCallback(async () => {
    try {
      const res = await makeAuthenticatedRequest(api("/master/tahun"), {
        method: "GET",
      });
      const list = Array.isArray(res)
        ? res
        : Array.isArray(res?.data)
          ? res.data
          : [];
      setTahunList(list);
    } catch (err) {
      console.warn("Gagal fetch master tahun:", err);
    }
  }, []);

  const fetchKelas = useCallback(async () => {
    try {
      let url = "/master/kelas";
      const params = new URLSearchParams();
      if (filterTahun) params.append("tahun_id", filterTahun);
      if (filterTingkat) params.append("tingkat", filterTingkat);
      const queryStr = params.toString();
      if (queryStr) url += `?${queryStr}`;

      const res = await makeAuthenticatedRequest(api(url), {
        method: "GET",
      });
      const list = Array.isArray(res)
        ? res
        : Array.isArray(res?.data)
          ? res.data
          : [];
      setKelasList(list);
    } catch (err) {
      console.warn("Gagal fetch master kelas:", err);
    }
  }, [filterTahun, filterTingkat]);

  const fetchStatistik = useCallback(async () => {
    try {
      const res = await makeAuthenticatedRequest(api("/master/statistik"), {
        method: "GET",
      });
      if (res && typeof res === "object") {
        setStatistik({
          total_tahun: res.total_tahun ?? 0,
          total_kelas: res.total_kelas ?? 0,
          kelas_tanpa_wali: res.kelas_tanpa_wali ?? 0,
          active_tahun: res.active_tahun || "-",
        });
      }
    } catch (err) {
      console.warn("Gagal fetch master statistik:", err);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchTahun(), fetchKelas(), fetchStatistik()]);
    setLoading(false);
  }, [fetchTahun, fetchKelas, fetchStatistik]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  return (
    <div className="container" style={{ paddingBottom: 32 }}>
      {/* HEADER */}
      <div className="card-header">
        <Icon
          src="/icons/settings-white.svg"
          className="icon-title"
          alt="Master Settings"
        />
        <div className="title">
          <h1>Pengaturan Master Data</h1>
          <Breadcrumb />
        </div>
      </div>

      {/* MAIN CARD */}
      <div className="card" style={{ padding: 20 }}>
        {/* TABS HEADER */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "2px solid #e9ecef",
            marginBottom: 20,
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => setActiveTab("tahun")}
              style={{
                padding: "10px 16px",
                border: "none",
                background: "none",
                fontSize: 14,
                fontWeight: activeTab === "tahun" ? 700 : 500,
                color: activeTab === "tahun" ? "#0d6efd" : "#6c757d",
                borderBottom: activeTab === "tahun" ? "3px solid #0d6efd" : "3px solid transparent",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              📅 Tahun Ajaran
              <span
                style={{
                  background: activeTab === "tahun" ? "#e7f1ff" : "#f1f3f5",
                  padding: "1px 6px",
                  borderRadius: 10,
                  fontSize: 11,
                }}
              >
                {tahunList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("kelas")}
              style={{
                padding: "10px 16px",
                border: "none",
                background: "none",
                fontSize: 14,
                fontWeight: activeTab === "kelas" ? 700 : 500,
                color: activeTab === "kelas" ? "#0d6efd" : "#6c757d",
                borderBottom: activeTab === "kelas" ? "3px solid #0d6efd" : "3px solid transparent",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              🏫 Kelas & Wali Kelas
              <span
                style={{
                  background: activeTab === "kelas" ? "#e7f1ff" : "#f1f3f5",
                  padding: "1px 6px",
                  borderRadius: 10,
                  fontSize: 11,
                }}
              >
                {kelasList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("statistik")}
              style={{
                padding: "10px 16px",
                border: "none",
                background: "none",
                fontSize: 14,
                fontWeight: activeTab === "statistik" ? 700 : 500,
                color: activeTab === "statistik" ? "#0d6efd" : "#6c757d",
                borderBottom: activeTab === "statistik" ? "3px solid #0d6efd" : "3px solid transparent",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              📊 Statistik Auto-Seed
            </button>
          </div>

          <button
            type="button"
            className="btn btn-outline-primary"
            onClick={refreshAll}
            disabled={loading}
            style={{ padding: "6px 14px", fontSize: 13 }}
          >
            {loading ? "Memuat..." : "↻ Refresh Data"}
          </button>
        </div>

        {/* TAB 1: TAHUN AJARAN */}
        {activeTab === "tahun" && (
          <MasterTahunTable
            data={tahunList}
            loading={loading}
            onRefresh={refreshAll}
            showSuccess={(msg) => showFeedback("info", msg, "Berhasil")}
            showError={(msg) => showFeedback("error", msg, "Kesalahan")}
          />
        )}

        {/* TAB 2: KELAS & WALI KELAS */}
        {activeTab === "kelas" && (
          <MasterKelasTable
            data={kelasList}
            tahunList={tahunList}
            loading={loading}
            selectedTahun={filterTahun}
            selectedTingkat={filterTingkat}
            onFilterTahunChange={setFilterTahun}
            onFilterTingkatChange={setFilterTingkat}
            onRefresh={refreshAll}
            showSuccess={(msg) => showFeedback("info", msg, "Berhasil")}
            showError={(msg) => showFeedback("error", msg, "Kesalahan")}
          />
        )}

        {/* TAB 3: STATISTIK AUTO-SEED */}
        {activeTab === "statistik" && (
          <div>
            <div
              style={{
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                borderRadius: 8,
                padding: "14px 18px",
                marginBottom: 20,
                fontSize: 14,
                color: "#166534",
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <span style={{ fontSize: 22 }}>🤖</span>
              <div>
                <b>Arsitektur Auto-Seed:</b> Master Kelas dan Tahun Ajaran secara otomatis
                terbentuk dan terdaftar di database saat berkas dokumen siswa (Ijazah / KK / SKL) diunggah.
                Pengguna tidak perlu melakukan input manual yang berulang.
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 16,
              }}
            >
              <div
                style={{
                  background: "#fff",
                  border: "1px solid #e9ecef",
                  borderRadius: 8,
                  padding: 20,
                  boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
                }}
              >
                <div style={{ fontSize: 13, color: "#6c757d", fontWeight: 600 }}>
                  TOTAL TAHUN AJARAN
                </div>
                <div style={{ fontSize: 32, fontWeight: 700, color: "#0d6efd", marginTop: 8 }}>
                  {statistik.total_tahun}
                </div>
                <div style={{ fontSize: 12, color: "#adb5bd", marginTop: 4 }}>
                  Tercatat di sistem
                </div>
              </div>

              <div
                style={{
                  background: "#fff",
                  border: "1px solid #e9ecef",
                  borderRadius: 8,
                  padding: 20,
                  boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
                }}
              >
                <div style={{ fontSize: 13, color: "#6c757d", fontWeight: 600 }}>
                  TAHUN AJARAN AKTIF
                </div>
                <div style={{ fontSize: 28, fontWeight: 700, color: "#198754", marginTop: 8 }}>
                  {statistik.active_tahun}
                </div>
                <div style={{ fontSize: 12, color: "#adb5bd", marginTop: 4 }}>
                  Status berjalan saat ini
                </div>
              </div>

              <div
                style={{
                  background: "#fff",
                  border: "1px solid #e9ecef",
                  borderRadius: 8,
                  padding: 20,
                  boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
                }}
              >
                <div style={{ fontSize: 13, color: "#6c757d", fontWeight: 600 }}>
                  TOTAL KELAS ROMBEL
                </div>
                <div style={{ fontSize: 32, fontWeight: 700, color: "#212529", marginTop: 8 }}>
                  {statistik.total_kelas}
                </div>
                <div style={{ fontSize: 12, color: "#adb5bd", marginTop: 4 }}>
                  Tingkat 7, 8, dan 9
                </div>
              </div>

              <div
                style={{
                  background: "#fff",
                  border: "1px solid #e9ecef",
                  borderRadius: 8,
                  padding: 20,
                  boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
                }}
              >
                <div style={{ fontSize: 13, color: "#6c757d", fontWeight: 600 }}>
                  KELAS TANPA WALI
                </div>
                <div
                  style={{
                    fontSize: 32,
                    fontWeight: 700,
                    color: statistik.kelas_tanpa_wali > 0 ? "#dc3545" : "#198754",
                    marginTop: 8,
                  }}
                >
                  {statistik.kelas_tanpa_wali}
                </div>
                <div style={{ fontSize: 12, color: "#adb5bd", marginTop: 4 }}>
                  {statistik.kelas_tanpa_wali > 0
                    ? "Perlu penugasan wali kelas"
                    : "Semua kelas memiliki wali"}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={modalFeedback.isOpen}
        type={modalFeedback.type}
        title={modalFeedback.title}
        message={modalFeedback.message}
        onClose={closeFeedback}
      />
    </div>
  );
}
