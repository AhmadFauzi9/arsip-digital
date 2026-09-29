// frontend/src/app/(dashboard)/settings/master/page.jsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/Modal";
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
  const [exporting, setExporting] = useState(false);

  // Data states
  const [tahunList, setTahunList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [statistik, setStatistik] = useState({
    total_tahun: 0,
    total_kelas: 0,
    kelas_tanpa_wali: 0,
    active_tahun: "-",
  });
  const [dashboardStats, setDashboardStats] = useState(null);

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

  const fetchDashboardStats = useCallback(async () => {
    try {
      const res = await makeAuthenticatedRequest(api("/dashboard/stats"), {
        method: "GET",
      });
      if (res && typeof res === "object") {
        setDashboardStats(res);
      }
    } catch (err) {
      console.warn("Gagal fetch dashboard stats di master settings:", err);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([
      fetchTahun(),
      fetchKelas(),
      fetchStatistik(),
      fetchDashboardStats(),
    ]);
    setLoading(false);
  }, [fetchTahun, fetchKelas, fetchStatistik, fetchDashboardStats]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Handler Export Excel
  const handleExportExcel = async (type) => {
    try {
      setExporting(true);
      const url =
        type === "kelas"
          ? `/master/kelas/export/excel${
              filterTahun || filterTingkat
                ? `?tahun_id=${filterTahun}&tingkat=${filterTingkat}`
                : ""
            }`
          : "/master/tahun/export/excel";

      const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const res = await fetch(api(url), {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!res.ok) {
        throw new Error("Gagal mengunduh file spreadsheet Excel dari server");
      }

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download =
        type === "kelas" ? "master_kelas.xlsx" : "master_tahun_ajaran.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
      showFeedback("info", "File Excel berhasil diunduh!", "Ekspor Sukses");
    } catch (err) {
      showFeedback(
        "error",
        err.message || "Gagal mengekspor file Excel",
        "Kesalahan Ekspor",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div style={{ paddingBottom: 40 }}>
      {/* HEADER */}
      <div className="glass-card bg-white/80 backdrop-blur-xl rounded-2xl p-4 flex justify-between items-center shadow-sm border border-white/50 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Icon
              src="/icons/settings-white.svg"
              className="w-5 h-5 text-white"
              alt="Master Settings"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">
              Pengaturan Master Data
            </h1>
            <Breadcrumb />
          </div>
        </div>
      </div>

      {/* MAIN CARD */}
      <div className="glass-card p-6 rounded-2xl border border-white/40">
        {/* TABS HEADER */}
        <div className="flex items-center justify-between flex-wrap gap-4 pb-4 mb-6 border-b border-slate-200/60">
          <div className="flex items-center gap-1.5 bg-slate-100/80 backdrop-blur-md p-1.5 rounded-full border border-slate-200/60 shadow-inner">
            <button
              type="button"
              onClick={() => setActiveTab("tahun")}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "tahun"
                  ? "bg-white text-[#23225a] shadow-md font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
              }`}
            >
              <span>📅</span>
              <span>Tahun Ajaran</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  activeTab === "tahun"
                    ? "bg-indigo-50 text-indigo-600"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {tahunList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("kelas")}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "kelas"
                  ? "bg-white text-[#23225a] shadow-md font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
              }`}
            >
              <span>🏫</span>
              <span>Kelas & Wali Kelas</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  activeTab === "kelas"
                    ? "bg-indigo-50 text-indigo-600"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {kelasList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("statistik")}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "statistik"
                  ? "bg-white text-[#23225a] shadow-md font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
              }`}
            >
              <span>📊</span>
              <span>Statistik & Dashboard</span>
            </button>
          </div>

          <div className="flex gap-2 items-center flex-wrap">
            {activeTab === "tahun" && (
              <button
                type="button"
                className="btn btn-outline-success rounded-full px-4 py-1.5 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-sm hover:scale-105 transition-all"
                onClick={() => handleExportExcel("tahun")}
                disabled={exporting || loading}
              >
                <span>📥</span>
                <span>{exporting ? "Mengunduh..." : "Export Excel Tahun"}</span>
              </button>
            )}

            {activeTab === "kelas" && (
              <button
                type="button"
                className="btn btn-outline-success rounded-full px-4 py-1.5 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-sm hover:scale-105 transition-all"
                onClick={() => handleExportExcel("kelas")}
                disabled={exporting || loading}
              >
                <span>📥</span>
                <span>{exporting ? "Mengunduh..." : "Export Excel Kelas"}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-outline-primary rounded-full px-4 py-1.5 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-sm hover:scale-105 transition-all"
              onClick={refreshAll}
              disabled={loading}
            >
              <span>↻</span>
              <span>{loading ? "Memuat..." : "Refresh Data"}</span>
            </button>
          </div>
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

        {/* TAB 3: STATISTIK AUTO-SEED & DASHBOARD STATS */}
        {activeTab === "statistik" && (
          <div>
            <div className="glass-card bg-emerald-50/70 border-emerald-200/60 rounded-2xl p-4 mb-6 text-emerald-900 flex items-center gap-3 text-sm">
              <span className="text-2xl">🤖</span>
              <div>
                <b>Arsitektur Auto-Seed:</b> Master Kelas dan Tahun Ajaran
                secara otomatis terbentuk dan terdaftar di database saat berkas
                dokumen siswa (Ijazah / KK / SKL) diunggah. Pengguna tidak perlu
                melakukan input manual yang berulang.
              </div>
            </div>

            {/* METRICS MASTER ROMBEL */}
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-4">
              METRIK MASTER DATA ROMBEL
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="glass-card p-5 rounded-2xl bg-white/70 border border-white/60 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase">
                  TOTAL TAHUN AJARAN
                </div>
                <div className="text-3xl font-extrabold text-blue-600 mt-2">
                  {statistik.total_tahun}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Tercatat di sistem
                </div>
              </div>

              <div className="glass-card p-5 rounded-2xl bg-white/70 border border-white/60 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase">
                  TAHUN AJARAN AKTIF
                </div>
                <div className="text-3xl font-extrabold text-emerald-600 mt-2">
                  {statistik.active_tahun}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Status berjalan saat ini
                </div>
              </div>

              <div className="glass-card p-5 rounded-2xl bg-white/70 border border-white/60 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase">
                  TOTAL KELAS ROMBEL
                </div>
                <div className="text-3xl font-extrabold text-slate-800 mt-2">
                  {statistik.total_kelas}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Tingkat 7, 8, dan 9
                </div>
              </div>

              <div className="glass-card p-5 rounded-2xl bg-white/70 border border-white/60 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase">
                  KELAS TANPA WALI
                </div>
                <div
                  className={`text-3xl font-extrabold mt-2 ${
                    statistik.kelas_tanpa_wali > 0
                      ? "text-rose-600"
                      : "text-emerald-600"
                  }`}
                >
                  {statistik.kelas_tanpa_wali}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {statistik.kelas_tanpa_wali > 0
                    ? "Perlu penugasan wali kelas"
                    : "Semua kelas memiliki wali"}
                </div>
              </div>
            </div>

            {/* METRICS DARI DASHBOARD STATS */}
            {dashboardStats && (
              <>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-4">
                  RINGKASAN ARSIP & KESISWAAN GLOBAL (DARI DASHBOARD)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="glass-card p-5 rounded-2xl bg-white/70 border border-white/60 shadow-sm">
                    <div className="text-xs font-bold text-slate-500 uppercase">
                      TOTAL SISWA TERDAFTAR
                    </div>
                    <div className="text-2xl font-extrabold text-blue-600 mt-2">
                      {dashboardStats.total_siswa}
                    </div>
                  </div>

                  <div className="glass-card p-5 rounded-2xl bg-white/70 border border-white/60 shadow-sm">
                    <div className="text-xs font-bold text-slate-500 uppercase">
                      TOTAL GURU & STAF
                    </div>
                    <div className="text-2xl font-extrabold text-purple-600 mt-2">
                      {dashboardStats.total_guru}
                    </div>
                  </div>

                  <div className="glass-card p-5 rounded-2xl bg-white/70 border border-white/60 shadow-sm">
                    <div className="text-xs font-bold text-slate-500 uppercase">
                      ARSIP IJAZAH (UPLOAD)
                    </div>
                    <div className="text-xl font-extrabold text-emerald-600 mt-2">
                      {dashboardStats.arsip_ijazah?.sudah_upload} /{" "}
                      {dashboardStats.arsip_ijazah?.total}
                    </div>
                  </div>

                  <div className="glass-card p-5 rounded-2xl bg-white/70 border border-white/60 shadow-sm">
                    <div className="text-xs font-bold text-slate-500 uppercase">
                      BERKAS SISWA (LENGKAP)
                    </div>
                    <div className="text-xl font-extrabold text-blue-600 mt-2">
                      {dashboardStats.berkas_siswa?.lengkap} /{" "}
                      {dashboardStats.berkas_siswa?.total}
                    </div>
                  </div>
                </div>
              </>
            )}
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
