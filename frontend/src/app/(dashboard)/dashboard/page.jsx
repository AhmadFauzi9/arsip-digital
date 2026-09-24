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
    <div className="container" style={{ paddingBottom: 40 }}>
      {/* HEADER */}
      <div className="card-header" style={{ marginBottom: 20 }}>
        <Icon
          src="/icons/home-alt.svg"
          className="icon-title"
          alt="Dashboard"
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
            background: "#fee2e2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            padding: "12px 16px",
            borderRadius: 8,
            marginBottom: 20,
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      {/* ROW 1: TOP 4 METRIC CARDS */}
      <StatsCards stats={stats} loading={loading} />

      {/* ROW 2: DONUT ARSIP & BAR BERKAS SISWA */}
      <ArsipDonut stats={stats} loading={loading} />

      {/* ROW 3: UPLOAD TREND 7 HARI */}
      <UploadTrendChart trend={stats?.trend_upload_7hari} loading={loading} />

      {/* ROW 4: KELAS TANPA WALI & DISTRIBUSI PER TINGKAT */}
      <KelasTanpaWaliAlert
        kelasTanpaWali={stats?.kelas_tanpa_wali ?? 0}
        distribusi={stats?.distribusi_per_tingkat ?? []}
        loading={loading}
      />

      {/* ROW 5: INTEGRITAS & KEAMANAN SISTEM */}
      <SecurityStatusCard />
    </div>
  );
}
