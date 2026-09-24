// frontend/src/components/dashboard/SecurityStatusCard.jsx
"use client";

import React from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon";

export default function SecurityStatusCard({ user = null }) {
  return (
    <div
      style={{
        background: "#ffffff",
        borderRadius: 12,
        padding: 20,
        boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
        border: "1px solid #e2e8f0",
        marginBottom: 24,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: "#eff6ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
            }}
          >
            🛡️
          </div>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: "#1e293b" }}>
              Integritas & Keamanan Sistem
            </h3>
            <p style={{ margin: "2px 0 0 0", fontSize: 12, color: "#64748b" }}>
              Proteksi proteksi rate-limiting & logging audit aktif otomatis
            </p>
          </div>
        </div>

        <Link
          href="/settings/audit"
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: "#0d6efd",
            textDecoration: "none",
            background: "#eff6ff",
            padding: "6px 12px",
            borderRadius: 6,
            border: "1px solid #bfdbfe",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          Lihat Log Audit &rarr;
        </Link>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
        }}
      >
        {/* Item 1: Rate Limiting */}
        <div
          style={{
            background: "#f8fafc",
            borderRadius: 8,
            padding: "12px 14px",
            border: "1px solid #f1f5f9",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>
              Rate Limiting (SEC-RATE-01)
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#16a34a",
                background: "#dcfce7",
                padding: "2px 6px",
                borderRadius: 4,
              }}
            >
              AKTIF
            </span>
          </div>
          <div style={{ fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
            Login: maks 5 req/menit per IP<br />
            API Global: maks 60 req/menit per user/IP
          </div>
        </div>

        {/* Item 2: Audit Trail */}
        <div
          style={{
            background: "#f8fafc",
            borderRadius: 8,
            padding: "12px 14px",
            border: "1px solid #f1f5f9",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>
              Audit Trail (TD-AUDIT-01)
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#16a34a",
                background: "#dcfce7",
                padding: "2px 6px",
                borderRadius: 4,
              }}
            >
              TERHUBUNG
            </span>
          </div>
          <div style={{ fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
            Merekam aksi upload, edit, hapus, ekspor Excel, dan otentikasi login
          </div>
        </div>

        {/* Item 3: Session Info */}
        <div
          style={{
            background: "#f8fafc",
            borderRadius: 8,
            padding: "12px 14px",
            border: "1px solid #f1f5f9",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>
              Sesi & Keamanan Peran
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#2563eb",
                background: "#dbeafe",
                padding: "2px 6px",
                borderRadius: 4,
                textTransform: "uppercase",
              }}
            >
              {user?.role || "GURU"}
            </span>
          </div>
          <div style={{ fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>
            Token HttpOnly dengan enkripsi JWT, CSRF defense, & RBAC per modul
          </div>
        </div>
      </div>
    </div>
  );
}
