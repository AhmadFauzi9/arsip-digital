// frontend/src/components/dashboard/UploadTrendChart.jsx
"use client";

import React from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

export default function UploadTrendChart({ trend = [], loading = false }) {
  const formattedData = (trend || []).map((item) => {
    // Format tanggal "YYYY-MM-DD" menjadi "DD/MM"
    const parts = (item.date || "").split("-");
    const label = parts.length === 3 ? `${parts[2]}/${parts[1]}` : item.date;
    return {
      ...item,
      displayDate: label,
    };
  });

  return (
    <div
      style={{
        background: "#ffffff",
        borderRadius: 12,
        padding: 20,
        boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
        border: "1px solid #e9ecef",
        marginBottom: 24,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#1e293b" }}>
            📈 Tren Aktivitas Unggah (7 Hari Terakhir)
          </h3>
          <p style={{ margin: "4px 0 0 0", fontSize: 12, color: "#64748b" }}>
            Volume berkas ijazah, SKL, dan dokumen siswa yang diunggah ke sistem
          </p>
        </div>
        <span
          style={{
            fontSize: 12,
            background: "#eff6ff",
            color: "#1d4ed8",
            fontWeight: 600,
            padding: "4px 10px",
            borderRadius: 6,
          }}
        >
          Aktivitas Mingguan
        </span>
      </div>

      <div style={{ height: 260, width: "100%" }}>
        {loading ? (
          <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", color: "#94a3b8" }}>
            Memuat grafik tren...
          </div>
        ) : formattedData.length === 0 ? (
          <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", color: "#94a3b8" }}>
            Belum ada aktivitas unggah 7 hari terakhir
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={formattedData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="colorIjazah" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0d6efd" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#0d6efd" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="colorSKL" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6f42c1" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#6f42c1" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="colorBerkas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#198754" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#198754" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="displayDate" stroke="#94a3b8" fontSize={12} tickLine={false} />
              <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderRadius: 8,
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                  border: "1px solid #e2e8f0",
                  fontSize: 12,
                }}
              />
              <Legend verticalAlign="top" height={36} iconType="circle" />
              <Area
                type="monotone"
                dataKey="ijazah"
                name="Ijazah"
                stroke="#0d6efd"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorIjazah)"
              />
              <Area
                type="monotone"
                dataKey="skl"
                name="SKL"
                stroke="#6f42c1"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorSKL)"
              />
              <Area
                type="monotone"
                dataKey="berkas"
                name="Berkas Siswa"
                stroke="#198754"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorBerkas)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
