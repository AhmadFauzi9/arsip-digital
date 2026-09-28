// frontend/src/app/(dashboard)/dashboard/page.jsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Icon from "@/components/ui/Icon";
import StatsCards from "@/components/dashboard/StatsCards";
import ArsipDonut from "@/components/dashboard/ArsipDonut";
import UploadTrendChart from "@/components/dashboard/UploadTrendChart";
import KelasTanpaWaliAlert from "@/components/dashboard/KelasTanpaWaliAlert";
import SecurityStatusCard from "@/components/dashboard/SecurityStatusCard";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

import "@/styles/style.css";

export default function MainDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await makeAuthenticatedRequest(api("/dashboard/stats"), {
        method: "GET",
      });
      if (res && typeof res === "object") {
        setStats(res);
      }
    } catch (err) {
      console.error("Gagal mengambil data statistik dashboard:", err);
      setError("Gagal memuat data statistik dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return (
    <div
      className="container p-6 md:p-8 space-y-6"
      style={{ paddingBottom: 40, paddingTop: 10 }}
    >
      {/* HEADER */}
      <div className="glass-card p-4 mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Icon
              src="/icons/home-alt.svg"
              className="w-5 h-5 text-white"
              alt="Dashboard"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">
              Dashboard Utama
            </h1>
            <Breadcrumb />
          </div>
        </div>
        <div>
          <button
            type="button"
            className="btn btn-outline-primary"
            onClick={fetchStats}
            disabled={loading}
            style={{
              padding: "7px 14px",
              fontSize: 13,
              borderRadius: 8,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            {loading ? "Memuat..." : "↻ Refresh Statistik"}
          </button>
        </div>
      </div>

      {error && (
        <div
          style={{
            background: "rgba(254, 226, 226, 0.8)",
            backdropFilter: "blur(8px)",
            border: "1px solid #fecaca",
            color: "#991b1b",
            padding: "12px 16px",
            borderRadius: 12,
            marginBottom: 20,
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      {/* ROW 1: TOP 4 METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatsCards stats={stats} loading={loading} />
      </div>

      {/* ROW 2: DONUT ARSIP & BAR BERKAS SISWA */}
      <div className="glass-card p-7 rounded-2xl mb-6">
        <div className="flex items-center justify-between pb-3 border-b border-white/40 mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <span>📊</span>
            <span>Distribusi Berkas & Kelengkapan Arsip</span>
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100">
            Realtime
          </span>
        </div>
        <ArsipDonut stats={stats} loading={loading} />
      </div>

      {/* ROW 3: UPLOAD TREND 7 HARI */}
      <div className="glass-card p-7 rounded-2xl mb-6">
        <div className="flex items-center justify-between pb-3 border-b border-white/40 mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <span>📈</span>
            <span>Tren Aktivitas Unggah (7 Hari Terakhir)</span>
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-violet-50 text-violet-600 border border-violet-100">
            Aktivitas Mingguan
          </span>
        </div>
        <UploadTrendChart trend={stats?.trend_upload_7hari} loading={loading} />
      </div>

      {/* ROW 4: KELAS TANPA WALI & DISTRIBUSI PER TINGKAT */}
      <div className="glass-card p-7 rounded-2xl mb-6">
        <div className="flex items-center justify-between pb-3 border-b border-white/40 mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <span>🏫</span>
            <span>Status Wali & Distribusi Kelas</span>
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-600 border border-amber-100">
            Rombel
          </span>
        </div>
        <KelasTanpaWaliAlert
          kelasTanpaWali={stats?.kelas_tanpa_wali ?? 0}
          distribusi={stats?.distribusi_per_tingkat ?? []}
          loading={loading}
        />
      </div>

      {/* ROW 5: INTEGRITAS & KEAMANAN SISTEM */}
      <div className="glass-card p-7 rounded-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/40 mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <span>🛡️</span>
            <span>Integritas & Keamanan Sistem</span>
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100">
            Aktif
          </span>
        </div>
        <SecurityStatusCard />
      </div>
    </div>
  );
}
