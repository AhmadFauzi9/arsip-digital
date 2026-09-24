// frontend/src/components/dashboard/ArsipDonut.jsx
"use client";

import React from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Legend,
} from "recharts";

const COLORS = {
  sudah: "#198754",
  belum: "#dc3545",
  lengkap: "#0d6efd",
  kurang: "#ffc107",
};

export default function ArsipDonut({ stats = {}, loading = false }) {
  const ijazahData = [
    { name: "Sudah Upload", value: stats?.arsip_ijazah?.sudah_upload ?? 0 },
    { name: "Belum Upload", value: stats?.arsip_ijazah?.belum ?? 0 },
  ];

  const sklData = [
    { name: "Sudah Upload", value: stats?.arsip_skl?.sudah_upload ?? 0 },
    { name: "Belum Upload", value: stats?.arsip_skl?.belum ?? 0 },
  ];

  const berkasData = [
    {
      kategori: "Berkas Siswa",
      Lengkap: stats?.berkas_siswa?.lengkap ?? 0,
      Kurang: stats?.berkas_siswa?.kurang ?? 0,
    },
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
        gap: 16,
        marginBottom: 24,
      }}
    >
      {/* CARD 1: DONUT IJAZAH & SKL */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 12,
          padding: 20,
          boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
          border: "1px solid #e9ecef",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#1e293b" }}>
            Status Arsip Digital (Ijazah & SKL)
          </h3>
          <span style={{ fontSize: 11, background: "#f1f5f9", padding: "3px 8px", borderRadius: 6, color: "#64748b" }}>
            File Terarsip
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-around", alignItems: "center", minHeight: 220 }}>
          {/* Ijazah Donut */}
          <div style={{ textAlign: "center", width: 140 }}>
            <div style={{ height: 140, position: "relative" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ijazahData}
                    innerRadius={42}
                    outerRadius={62}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    <Cell fill={COLORS.sudah} />
                    <Cell fill={COLORS.belum} />
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  fontSize: 14,
                  fontWeight: 700,
                  color: "#334155",
                }}
              >
                {stats?.arsip_ijazah?.total ?? 0}
              </div>
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
              Ijazah
            </div>
            <div style={{ fontSize: 11, color: "#64748b" }}>
              {stats?.arsip_ijazah?.sudah_upload ?? 0} dari {stats?.arsip_ijazah?.total ?? 0} file
            </div>
          </div>

          {/* SKL Donut */}
          <div style={{ textAlign: "center", width: 140 }}>
            <div style={{ height: 140, position: "relative" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sklData}
                    innerRadius={42}
                    outerRadius={62}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    <Cell fill={COLORS.sudah} />
                    <Cell fill={COLORS.belum} />
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  fontSize: 14,
                  fontWeight: 700,
                  color: "#334155",
                }}
              >
                {stats?.arsip_skl?.total ?? 0}
              </div>
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
              SKL
            </div>
            <div style={{ fontSize: 11, color: "#64748b" }}>
              {stats?.arsip_skl?.sudah_upload ?? 0} dari {stats?.arsip_skl?.total ?? 0} file
            </div>
          </div>
        </div>

        {/* Legend */}
        <div style={{ display: "flex", justifyContent: "center", gap: 16, marginTop: 12, fontSize: 12 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: COLORS.sudah }} />
            Sudah Terupload
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: COLORS.belum }} />
            Belum Terupload
          </span>
        </div>
      </div>

      {/* CARD 2: BAR CHART KELENGKAPAN BERKAS SISWA */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 12,
          padding: 20,
          boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
          border: "1px solid #e9ecef",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#1e293b" }}>
            Kelengkapan Dokumen Berkas Siswa
          </h3>
          <span style={{ fontSize: 11, background: "#f1f5f9", padding: "3px 8px", borderRadius: 6, color: "#64748b" }}>
            Total {stats?.berkas_siswa?.total ?? 0} Siswa
          </span>
        </div>

        <div style={{ height: 210 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={berkasData} layout="vertical" margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
              <XAxis type="number" />
              <YAxis type="category" dataKey="kategori" hide />
              <Tooltip />
              <Legend verticalAlign="top" height={36} />
              <Bar dataKey="Lengkap" fill={COLORS.lengkap} radius={[0, 4, 4, 0]} />
              <Bar dataKey="Kurang" fill={COLORS.kurang} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-around",
            padding: "8px 12px",
            background: "#f8fafc",
            borderRadius: 8,
            fontSize: 12,
            marginTop: 4,
          }}
        >
          <div>
            <span style={{ color: "#64748b" }}>Dokumen Lengkap (Ijazah+KK): </span>
            <b style={{ color: COLORS.lengkap }}>{stats?.berkas_siswa?.lengkap ?? 0}</b>
          </div>
          <div>
            <span style={{ color: "#64748b" }}>Belum Lengkap: </span>
            <b style={{ color: "#d97706" }}>{stats?.berkas_siswa?.kurang ?? 0}</b>
          </div>
        </div>
      </div>
    </div>
  );
}
