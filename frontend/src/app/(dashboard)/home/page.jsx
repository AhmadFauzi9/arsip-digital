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

  const userName = (user?.user?.name || user?.username || user?.name || user?.email || "Pengguna")
    .toString()
    .toUpperCase();

  return (
    <div className="container" style={{ paddingBottom: 40 }}>
      {/* HEADER */}
      <div className="card-header" style={{ marginBottom: 20 }}>
        <Icon
          src="/icons/home-alt.svg"
          alt="Home Icon"
          className="icon-title"
        />
        <div className="title">
          <h1>Dashboard Utama</h1>
          <Breadcrumb />
        </div>
        <div style={{ marginLeft: "auto" }}>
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

      {/* WELCOME BANNER */}
      <div
        style={{
          background: "linear-gradient(135deg, #0d6efd 0%, #0a58ca 100%)",
          borderRadius: 12,
          padding: "20px 24px",
          color: "#ffffff",
          marginBottom: 24,
          boxShadow: "0 4px 12px rgba(13,110,253,0.15)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>
            Selamat Datang, {userLoading ? "..." : userName}! 👋
          </h2>
          <p style={{ margin: "6px 0 0 0", fontSize: 13, opacity: 0.9 }}>
            Sistem Informasi Manajemen Arsip Dokumen Digital & Rombongan Belajar Sekolah
          </p>
        </div>
        <div
          style={{
            background: "rgba(255, 255, 255, 0.2)",
            backdropFilter: "blur(4px)",
            padding: "6px 14px",
            borderRadius: 20,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 0.5,
            textTransform: "uppercase",
          }}
        >
          Peran: {user?.role || "Staff"}
        </div>
      </div>

      {/* ROW 1: TOP 4 METRIC CARDS */}
      <StatsCards stats={stats} loading={statsLoading} />

      {/* ROW 2: DONUT ARSIP & BAR BERKAS SISWA */}
      <ArsipDonut stats={stats} loading={statsLoading} />

      {/* ROW 3: UPLOAD TREND 7 HARI */}
      <UploadTrendChart trend={stats?.trend_upload_7hari} loading={statsLoading} />

      {/* ROW 4: KELAS TANPA WALI & DISTRIBUSI PER TINGKAT */}
      <KelasTanpaWaliAlert
        kelasTanpaWali={stats?.kelas_tanpa_wali ?? 0}
        distribusi={stats?.distribusi_per_tingkat ?? []}
        loading={statsLoading}
      />

      {/* ROW 5: INTEGRITAS & KEAMANAN SISTEM */}
      <SecurityStatusCard user={user} />
    </div>
  );
}
