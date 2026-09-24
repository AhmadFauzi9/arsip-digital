// frontend/src/components/settings/WaliKelasSelector.jsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function WaliKelasSelector({
  value,
  onChange,
  disabled = false,
  placeholder = "-- Pilih Wali Kelas --",
}) {
  const [gurus, setGurus] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function fetchGurus() {
      setLoading(true);
      try {
        const res = await makeAuthenticatedRequest(api("/guru/list?limit=100"), {
          method: "GET",
        });
        const list = Array.isArray(res)
          ? res
          : Array.isArray(res?.data)
            ? res.data
            : [];
        if (isMounted) {
          setGurus(list);
        }
      } catch (err) {
        console.warn("Gagal fetch guru list:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchGurus();
    return () => {
      isMounted = false;
    };
  }, []);

  const selectedGuru = useMemo(() => {
    if (!value) return null;
    return gurus.find((g) => (g.id || g.ID) === Number(value));
  }, [value, gurus]);

  const filteredGurus = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return gurus;
    return gurus.filter((g) => {
      const nama = (g.nama_lengkap || g.NamaLengkap || g.name || "").toLowerCase();
      const nip = (g.nip_niy || g.NipNiy || "").toLowerCase();
      return nama.includes(q) || nip.includes(q);
    });
  }, [gurus, searchTerm]);

  return (
    <div style={{ position: "relative", minWidth: 220 }}>
      <button
        type="button"
        disabled={disabled || loading}
        onClick={() => setIsOpen((prev) => !prev)}
        style={{
          width: "100%",
          padding: "6px 10px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          background: disabled ? "#f5f5f5" : "#fff",
          border: "1px solid #ced4da",
          borderRadius: 6,
          fontSize: 13,
          cursor: disabled ? "not-allowed" : "pointer",
          textAlign: "left",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, overflow: "hidden" }}>
          {selectedGuru ? (
            <>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: "50%",
                  background: "#e3f2fd",
                  color: "#0d6efd",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {(selectedGuru.nama_lengkap || selectedGuru.NamaLengkap || "G")
                  .charAt(0)
                  .toUpperCase()}
              </div>
              <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                <span style={{ fontWeight: 600, color: "#212529" }}>
                  {selectedGuru.nama_lengkap || selectedGuru.NamaLengkap}
                </span>
                {(selectedGuru.nip_niy || selectedGuru.NipNiy) && (
                  <span style={{ fontSize: 11, color: "#6c757d", marginLeft: 4 }}>
                    ({selectedGuru.nip_niy || selectedGuru.NipNiy})
                  </span>
                )}
              </div>
            </>
          ) : (
            <span style={{ color: "#888" }}>
              {loading ? "Memuat guru..." : placeholder}
            </span>
          )}
        </div>
        <span style={{ fontSize: 10, color: "#6c757d" }}>▼</span>
      </button>

      {isOpen && !disabled && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            zIndex: 1050,
            marginTop: 4,
            background: "#fff",
            border: "1px solid #ced4da",
            borderRadius: 6,
            boxShadow: "0 6px 16px rgba(0,0,0,0.15)",
            padding: 8,
            maxHeight: 260,
            overflowY: "auto",
          }}
        >
          <input
            type="text"
            placeholder="Cari nama atau NIP guru..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            autoFocus
            style={{
              width: "100%",
              padding: "6px 8px",
              fontSize: 12,
              borderRadius: 4,
              border: "1px solid #ced4da",
              marginBottom: 6,
              boxSizing: "border-box",
            }}
          />

          <div
            onClick={() => {
              onChange?.(null);
              setIsOpen(false);
              setSearchTerm("");
            }}
            style={{
              padding: "6px 8px",
              fontSize: 12,
              color: "#dc3545",
              cursor: "pointer",
              borderRadius: 4,
              fontWeight: 500,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "#fff5f5")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          >
            ✕ Kosongkan / Hapus Wali
          </div>

          {filteredGurus.map((g) => {
            const gid = g.id || g.ID;
            const isSelected = Number(value) === gid;
            const nama = g.nama_lengkap || g.NamaLengkap || g.name;
            const nip = g.nip_niy || g.NipNiy;
            return (
              <div
                key={gid}
                onClick={() => {
                  onChange?.(gid);
                  setIsOpen(false);
                  setSearchTerm("");
                }}
                style={{
                  padding: "6px 8px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  cursor: "pointer",
                  borderRadius: 4,
                  background: isSelected ? "#e7f1ff" : "transparent",
                  fontSize: 12,
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.background = "#f8f9fa";
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.background = "transparent";
                }}
              >
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: "50%",
                    background: isSelected ? "#0d6efd" : "#e9ecef",
                    color: isSelected ? "#fff" : "#495057",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 10,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {(nama || "G").charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1, overflow: "hidden" }}>
                  <div style={{ fontWeight: isSelected ? 600 : 500, color: "#212529" }}>
                    {nama}
                  </div>
                  {nip && (
                    <div style={{ fontSize: 10, color: "#6c757d" }}>NIP/NIY: {nip}</div>
                  )}
                </div>
                {isSelected && <span style={{ color: "#0d6efd", fontWeight: 700 }}>✓</span>}
              </div>
            );
          })}

          {filteredGurus.length === 0 && (
            <div style={{ padding: 8, fontSize: 12, color: "#888", textAlign: "center" }}>
              Tidak ada guru ditemukan.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
