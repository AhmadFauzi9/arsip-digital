// frontend/src/components/dashboard/StatsCards.jsx
"use client";

import React from "react";

export default function StatsCards({ stats = {}, loading = false }) {
  const cards = [
    {
      title: "TOTAL SISWA",
      value: stats?.total_siswa ?? 0,
      subtext: "Terdaftar dalam berkas siswa",
      color: "#0d6efd",
      bg: "#e7f1ff",
      icon: "🎓",
    },
    {
      title: "TOTAL GURU",
      value: stats?.total_guru ?? 0,
      subtext: "Tenaga pendidik & staf",
      color: "#6f42c1",
      bg: "#f3e8ff",
      icon: "👨‍🏫",
    },
    {
      title: "TOTAL KELAS",
      value: stats?.total_kelas ?? 0,
      subtext: "Rombongan belajar aktif",
      color: "#0dcaf0",
      bg: "#e0f7fa",
      icon: "🏫",
    },
    {
      title: "TAHUN AJARAN AKTIF",
      value: stats?.tahun_ajaran_aktif || "-",
      subtext: `Total ${stats?.total_tahun_ajaran ?? 0} tahun tercatat`,
      color: "#198754",
      bg: "#d1e7dd",
      icon: "📅",
    },
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: 16,
        marginBottom: 24,
      }}
    >
      {cards.map((c, idx) => (
        <div
          key={idx}
          style={{
            background: "#ffffff",
            borderRadius: 12,
            padding: "20px 22px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
            border: "1px solid #e9ecef",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            transition: "transform 0.15s ease, box-shadow 0.15s ease",
          }}
        >
          <div>
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "#6c757d",
                letterSpacing: 0.5,
                textTransform: "uppercase",
              }}
            >
              {c.title}
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 800,
                color: c.color,
                marginTop: 6,
                lineHeight: 1.1,
              }}
            >
              {loading ? "..." : c.value}
            </div>
            <div
              style={{
                fontSize: 12,
                color: "#94a3b8",
                marginTop: 6,
              }}
            >
              {c.subtext}
            </div>
          </div>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: "50%",
              background: c.bg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 26,
            }}
          >
            {c.icon}
          </div>
        </div>
      ))}
    </div>
  );
}
