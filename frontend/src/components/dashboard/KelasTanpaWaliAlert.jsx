// frontend/src/components/dashboard/KelasTanpaWaliAlert.jsx
"use client";

import React from "react";
import Link from "next/link";

export default function KelasTanpaWaliAlert({
  kelasTanpaWali = 0,
  distribusi = [],
  loading = false,
}) {
  const totalSiswaDistribusi = (distribusi || []).reduce(
    (acc, curr) => acc + (curr.jumlah || 0),
    0
  );

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
        gap: 16,
      }}
    >
      {/* KIRI: KELAS TANPA WALI CARD / ACTION */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 12,
          padding: 20,
          boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
          border: "1px solid #e9ecef",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#1e293b" }}>
              Perhatian: Wali Kelas
            </h3>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: "3px 8px",
                borderRadius: 6,
                background: kelasTanpaWali > 0 ? "#fee2e2" : "#dcfce7",
                color: kelasTanpaWali > 0 ? "#dc2626" : "#16a34a",
              }}
            >
              {kelasTanpaWali > 0 ? `${kelasTanpaWali} Kelas Kosong` : "Semua Terisi"}
            </span>
          </div>

          {kelasTanpaWali > 0 ? (
            <div
              style={{
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: 8,
                padding: "14px 16px",
                fontSize: 13,
                color: "#991b1b",
                lineHeight: 1.5,
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                ⚠️ Ada {kelasTanpaWali} rombongan belajar yang belum memiliki Wali Kelas!
              </div>
              <div>
                Segera tugaskan guru sebagai wali kelas agar koordinasi presensi, arsip, dan monitoring berkas siswa dapat berjalan optimal.
              </div>
            </div>
          ) : (
            <div
              style={{
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                borderRadius: 8,
                padding: "14px 16px",
                fontSize: 13,
                color: "#166534",
                lineHeight: 1.5,
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                ✅ Semua Rombel Sudah Memiliki Wali Kelas
              </div>
              <div>
                Seluruh rombongan belajar aktif telah terpetakan dengan guru pembimbing wali kelas.
              </div>
            </div>
          )}
        </div>

        <div style={{ marginTop: 18, display: "flex", justifyContent: "flex-end" }}>
          <Link
            href="/settings/master"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "#0d6efd",
              color: "#ffffff",
              textDecoration: "none",
              padding: "9px 16px",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              boxShadow: "0 2px 4px rgba(13,110,253,0.2)",
            }}
          >
            ⚙️ Kelola Wali Kelas di Master Data →
          </Link>
        </div>
      </div>

      {/* KANAN: DISTRIBUSI SISWA PER TINGKAT */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 12,
          padding: 20,
          boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
          border: "1px solid #e9ecef",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#1e293b" }}>
            Distribusi Siswa per Tingkat
          </h3>
          <span style={{ fontSize: 11, background: "#f1f5f9", padding: "3px 8px", borderRadius: 6, color: "#64748b" }}>
            Total {totalSiswaDistribusi} Siswa
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {(distribusi || []).map((item, idx) => {
            const pct =
              totalSiswaDistribusi > 0
                ? Math.round((item.jumlah / totalSiswaDistribusi) * 100)
                : 0;

            const badgeColors = {
              7: { bar: "#0d6efd", badge: "#e7f1ff", text: "#0d6efd" },
              8: { bar: "#6f42c1", badge: "#f3e8ff", text: "#6f42c1" },
              9: { bar: "#198754", badge: "#d1e7dd", text: "#198754" },
            };
            const theme = badgeColors[item.tingkat] || { bar: "#0d6efd", badge: "#e7f1ff", text: "#0d6efd" };

            return (
              <div key={idx}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 6,
                        background: theme.badge,
                        color: theme.text,
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      Kelas {item.tingkat}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: "#334155" }}>
                      Tingkat {item.tingkat}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                    {item.jumlah}{" "}
                    <span style={{ fontSize: 11, fontWeight: 400, color: "#64748b" }}>
                      ({pct}%)
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div
                  style={{
                    height: 8,
                    width: "100%",
                    background: "#f1f5f9",
                    borderRadius: 4,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${pct}%`,
                      background: theme.bar,
                      borderRadius: 4,
                      transition: "width 0.5s ease",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
