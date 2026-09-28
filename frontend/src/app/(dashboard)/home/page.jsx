// frontend/src/app/(dashboard)/home/page.jsx
"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useUser } from "@/context/UserContext";
import Icon from "@/components/ui/Icon";
import Breadcrumb from "@/components/ui/Breadcrumb";
import StatsCards from "@/components/dashboard/StatsCards";
import ArsipDonut from "@/components/dashboard/ArsipDonut";
import UploadTrendChart from "@/components/dashboard/UploadTrendChart";
import KelasTanpaWaliAlert from "@/components/dashboard/KelasTanpaWaliAlert";
import SecurityStatusCard from "@/components/dashboard/SecurityStatusCard";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

import "@/styles/style.css";

export default function HomePage() {
  const { user, loading: userLoading } = useUser();
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      setStatsLoading(true);
      const res = await makeAuthenticatedRequest(api("/dashboard/stats"), {
        method: "GET",
      });
      if (res && typeof res === "object") {
        setStats(res);
      }
    } catch (err) {
      console.warn("Gagal mengambil data statistik dashboard:", err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const userName = (
    user?.user?.name ||
    user?.username ||
    user?.name ||
    user?.email ||
    "Pengguna"
  )
    .toString()
    .toUpperCase();

  return (
    <div className="w-full space-y-6">
      {/* HEADER */}
      <div className="glass-card bg-white/85 backdrop-blur-xl rounded-2xl p-5 md:p-4 shadow-[0_8px_32px_rgba(0,0,0,0.06)] border border-white/60 mb-2 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Icon
              src="/icons/home-alt.svg"
              alt="Home Icon"
              className="w-5 h-5 text-white"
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
            disabled={statsLoading}
            style={{
              padding: "7px 14px",
              fontSize: 13,
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            {statsLoading ? "Memuat..." : "↻ Refresh Data"}
          </button>
        </div>
      </div>

      {/* WELCOME BANNER WITH PATTERN DOT GRID & 2 GRADIENT BLOBS */}
      <div className="glass-card rounded-2xl p-6 md:p-5 mb-2 text-white relative overflow-hidden bg-gradient-to-r from-indigo-600/90 via-violet-600/90 to-purple-600/85 backdrop-blur-xl border border-white/30 shadow-[0_12px_40px_rgba(79,70,229,0.2)]">
        {/* Dot pattern background */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)",
            backgroundSize: "16px 16px",
          }}
          aria-hidden="true"
        />

        {/* 2 Decorative Gradient Blobs */}
        <div
          className="absolute -right-8 -top-8 w-44 h-44 rounded-full bg-pink-400/40 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute right-28 -bottom-10 w-48 h-48 rounded-full bg-blue-400/40 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="flex justify-between items-center flex-wrap gap-4 relative z-10">
          <div>
            <h2 className="text-2xl font-extrabold text-white tracking-tight">
              Selamat Datang, {userLoading ? "..." : userName}! 👋
            </h2>
            <p className="text-sm text-white/85 mt-1 font-normal max-w-xl">
              Sistem Informasi Manajemen Arsip Dokumen Digital & Rombongan
              Belajar Sekolah
            </p>
          </div>
          <div className="bg-white/20 backdrop-blur-md px-4 py-2 rounded-2xl text-xs font-bold tracking-wider uppercase border border-white/30 shadow-sm flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Peran: {user?.role || "Staff"}</span>
          </div>
        </div>
      </div>

      {/* ROW 1: TOP 4 METRIC CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-6 mb-6">
        <StatsCards stats={stats} loading={statsLoading} />
      </div>

      {/* ROW 2: DONUT ARSIP & BAR BERKAS SISWA */}
      <div className="glass-card p-6 md:p-5 rounded-2xl mb-6">
        <div className="flex items-center justify-between pb-3 border-b border-white/40 mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <span>📊</span>
            <span>Distribusi Berkas & Kelengkapan Arsip</span>
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100">
            Realtime
          </span>
        </div>
        <ArsipDonut stats={stats} loading={statsLoading} />
      </div>

      {/* ROW 3: UPLOAD TREND 7 HARI */}
      <div className="glass-card p-6 md:p-5 rounded-2xl mb-6">
        <div className="flex items-center justify-between pb-3 border-b border-white/40 mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <span>📈</span>
            <span>Tren Aktivitas Unggah (7 Hari Terakhir)</span>
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-violet-50 text-violet-600 border border-violet-100">
            Aktivitas Mingguan
          </span>
        </div>
        <UploadTrendChart
          trend={stats?.trend_upload_7hari}
          loading={statsLoading}
        />
      </div>

      {/* ROW 4: KELAS TANPA WALI & DISTRIBUSI PER TINGKAT */}
      <div className="glass-card p-6 md:p-5 rounded-2xl mb-6">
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
          loading={statsLoading}
        />
      </div>

      {/* ROW 5: INTEGRITAS & KEAMANAN SISTEM */}
      <div className="glass-card p-6 md:p-5 rounded-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/40 mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <span>🛡️</span>
            <span>Integritas & Keamanan Sistem</span>
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100">
            Aktif
          </span>
        </div>
        <SecurityStatusCard user={user} />
      </div>
    </div>
  );
}
