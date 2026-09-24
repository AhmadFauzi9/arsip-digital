// frontend/src/app/(dashboard)/settings/audit/page.jsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Icon from "@/components/ui/Icon";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

import "@/styles/style.css";
import "@/styles/table.css";

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);

  // Filters
  const [moduleFilter, setModuleFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", page.toString());
      params.set("page_size", pageSize.toString());
      if (moduleFilter) params.set("module", moduleFilter);
      if (actionFilter) params.set("action", actionFilter);
      if (searchTerm) params.set("search", searchTerm);

      const res = await makeAuthenticatedRequest(
        api(`/audit/logs?${params.toString()}`)
      );
      if (res.ok) {
        const data = await res.json();
        setLogs(data.data || []);
        setTotal(data.total || 0);
      } else {
        setLogs([]);
        setTotal(0);
      }
    } catch (err) {
      console.error("Gagal mengambil log audit:", err);
      setLogs([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, moduleFilter, actionFilter, searchTerm]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchTerm(searchInput.trim());
  };

  const handleResetFilters = () => {
    setModuleFilter("");
    setActionFilter("");
    setSearchInput("");
    setSearchTerm("");
    setPage(1);
  };

  const totalPages = Math.ceil(total / pageSize) || 1;

  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      return d.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  const getActionBadge = (action) => {
    const act = (action || "").toUpperCase();
    switch (act) {
      case "DELETE":
      case "PERMANENT_DELETE":
        return {
          bg: "#ffebe9",
          color: "#cf222e",
          border: "#ff8182",
          label: act === "PERMANENT_DELETE" ? "HAPUS PERMANEN" : "HAPUS",
        };
      case "CREATE":
        return {
          bg: "#dafbe1",
          color: "#1a7f37",
          border: "#4ac26b",
          label: "BUAT / UPLOAD",
        };
      case "UPDATE":
        return {
          bg: "#ddf4ff",
          color: "#0969da",
          border: "#54aeff",
          label: "UBAH",
        };
      case "EXPORT":
        return {
          bg: "#fff8c5",
          color: "#9a6700",
          border: "#d4a72c",
          label: "EKSPOR",
        };
      case "LOGIN":
        return {
          bg: "#fbefff",
          color: "#8250df",
          border: "#c297ff",
          label: "LOGIN",
        };
      case "RESTORE":
        return {
          bg: "#e0f2fe",
          color: "#0284c7",
          border: "#7dd3fc",
          label: "PULIHKAN",
        };
      default:
        return {
          bg: "#f6f8fa",
          color: "#57606a",
          border: "#d0d7de",
          label: act || "-",
        };
    }
  };

  const getModuleBadge = (mod) => {
    const m = (mod || "").toUpperCase();
    const colors = {
      SKL: { bg: "#eef2ff", color: "#4f46e5" },
      IJAZAH: { bg: "#fdf4ff", color: "#c026d3" },
      BERKAS_SISWA: { bg: "#ecfdf5", color: "#059669" },
      MASTER_KELAS: { bg: "#f0fdfa", color: "#0d9488" },
      MASTER_TAHUN: { bg: "#fff7ed", color: "#ea580c" },
      USER: { bg: "#f8fafc", color: "#475569" },
      AUTH: { bg: "#f5f3ff", color: "#7c3aed" },
    };
    return colors[m] || { bg: "#f1f5f9", color: "#64748b" };
  };

  return (
    <div className="container-fluid py-4 px-md-4">
      <div className="row mb-3">
        <div className="col-12">
          <Breadcrumb
            items={[
              { label: "Pengaturan", href: "/settings" },
              { label: "Audit Trail & Security Logs", active: true },
            ]}
          />
        </div>
      </div>

      {/* Header Info */}
      <div className="card shadow-sm border-0 mb-4">
        <div className="card-body p-4">
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
            <div>
              <h4 className="fw-bold mb-1 text-dark d-flex align-items-center gap-2">
                <span>🛡️</span> Audit Trail & Log Keamanan
              </h4>
              <p className="text-muted small mb-0">
                Pencatatan riwayat setiap aksi sensitif sistem (upload, hapus, pulihkan, ekspor, dan otentikasi) secara kronologis untuk kepatuhan & audit forensik.
              </p>
            </div>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <span className="badge bg-success-subtle text-success border border-success-subtle px-3 py-2 rounded-pill small">
                ● Rate Limiter: Aktif (5 Login / 60 API)
              </span>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1 shadow-sm"
                onClick={fetchLogs}
                disabled={loading}
                title="Muat Ulang Log"
              >
                <span>🔄</span> {loading ? "Memuat..." : "Refresh"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Card */}
      <div className="card shadow-sm border-0 mb-4">
        <div className="card-body p-3">
          <form onSubmit={handleSearchSubmit} className="row g-2 align-items-center">
            {/* Search Input */}
            <div className="col-12 col-md-4">
              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Cari user, nama berkas, atau keterangan..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
                <button type="submit" className="btn btn-primary">
                  Cari
                </button>
              </div>
            </div>

            {/* Filter Module */}
            <div className="col-6 col-md-3">
              <select
                className="form-select form-select-sm"
                value={moduleFilter}
                onChange={(e) => {
                  setModuleFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua Modul</option>
                <option value="SKL">SKL</option>
                <option value="IJAZAH">Ijazah</option>
                <option value="BERKAS_SISWA">Berkas Siswa</option>
                <option value="MASTER_KELAS">Master Kelas</option>
                <option value="MASTER_TAHUN">Master Tahun</option>
                <option value="USER">User & Permission</option>
                <option value="AUTH">Otentikasi (Login)</option>
              </select>
            </div>

            {/* Filter Action */}
            <div className="col-6 col-md-3">
              <select
                className="form-select form-select-sm"
                value={actionFilter}
                onChange={(e) => {
                  setActionFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua Aksi</option>
                <option value="CREATE">CREATE / UPLOAD</option>
                <option value="UPDATE">UPDATE / UBAH</option>
                <option value="DELETE">DELETE (SOFT)</option>
                <option value="PERMANENT_DELETE">DELETE PERMANEN</option>
                <option value="RESTORE">RESTORE</option>
                <option value="EXPORT">EXPORT EXCEL</option>
                <option value="LOGIN">LOGIN</option>
              </select>
            </div>

            {/* Reset Button */}
            <div className="col-12 col-md-2 text-md-end">
              <button
                type="button"
                className="btn btn-light btn-sm text-secondary w-100 border"
                onClick={handleResetFilters}
              >
                Reset Filter
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Table Card */}
      <div className="card shadow-sm border-0">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr className="text-secondary small text-uppercase fw-semibold">
                  <th style={{ width: "60px" }} className="text-center py-3">No</th>
                  <th style={{ width: "170px" }}>Waktu</th>
                  <th style={{ width: "160px" }}>Pengguna</th>
                  <th style={{ width: "130px" }} className="text-center">Aksi</th>
                  <th style={{ width: "130px" }} className="text-center">Modul</th>
                  <th>Keterangan / Target</th>
                  <th style={{ width: "140px" }} className="text-end pe-3">IP Address</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" className="text-center py-5 text-muted">
                      <div className="spinner-border spinner-border-sm me-2 text-primary" role="status" />
                      Memuat data log audit...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-5">
                      <div className="text-muted mb-2">📋</div>
                      <div className="fw-semibold text-secondary">Belum ada riwayat aktivitas yang tercatat</div>
                      <small className="text-muted">Aktivitas sensitif akan terekam secara otomatis di sini</small>
                    </td>
                  </tr>
                ) : (
                  logs.map((log, idx) => {
                    const rowNumber = (page - 1) * pageSize + idx + 1;
                    const badge = getActionBadge(log.action);
                    const modBadge = getModuleBadge(log.module);

                    return (
                      <tr key={log.id || idx}>
                        <td className="text-center text-muted small">{rowNumber}</td>
                        <td className="small text-secondary fw-semibold">
                          {formatDate(log.created_at)}
                        </td>
                        <td>
                          <div className="d-flex align-items-center gap-1">
                            <span className="fw-semibold text-dark small">{log.user_name || "Sistem"}</span>
                            {log.user_id ? (
                              <span className="badge bg-light text-muted border small" style={{ fontSize: "0.65rem" }}>
                                #{log.user_id}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="text-center">
                          <span
                            className="badge px-2 py-1 small fw-semibold"
                            style={{
                              backgroundColor: badge.bg,
                              color: badge.color,
                              border: `1px solid ${badge.border}`,
                              fontSize: "0.75rem",
                            }}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="text-center">
                          <span
                            className="badge px-2 py-1 small fw-semibold"
                            style={{
                              backgroundColor: modBadge.bg,
                              color: modBadge.color,
                              fontSize: "0.75rem",
                            }}
                          >
                            {log.module || "-"}
                          </span>
                        </td>
                        <td>
                          <div className="small">
                            {log.target_name && (
                              <span className="fw-bold text-dark me-1">
                                {log.target_name}
                              </span>
                            )}
                            <span className="text-secondary">{log.detail}</span>
                            {log.target_id && log.target_id !== "ALL" && (
                              <span className="text-muted ms-1" style={{ fontSize: "0.7rem" }}>
                                (ID: {log.target_id})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="text-end pe-3">
                          <code className="text-secondary small">{log.ip_address || "127.0.0.1"}</code>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination & Footer */}
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-center p-3 border-top gap-2">
            <div className="small text-muted">
              Menampilkan {logs.length > 0 ? (page - 1) * pageSize + 1 : 0} -{" "}
              {Math.min(page * pageSize, total)} dari {total} entri log
            </div>

            <div className="d-flex align-items-center gap-2">
              <select
                className="form-select form-select-sm"
                style={{ width: "auto" }}
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                <option value={10}>10 / hal</option>
                <option value={20}>20 / hal</option>
                <option value={50}>50 / hal</option>
                <option value={100}>100 / hal</option>
              </select>

              <div className="btn-group btn-group-sm">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  &laquo; Sebelumnya
                </button>
                <span className="btn btn-outline-secondary disabled text-dark fw-semibold">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Selanjutnya &raquo;
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
