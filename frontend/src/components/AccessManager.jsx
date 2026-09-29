"use client";

import React, { useEffect, useMemo, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function AccessManager({ onSuccess, onError }) {
  const [loading, setLoading] = useState(true);
  const [savingRole, setSavingRole] = useState(false);
  const [savingPerms, setSavingPerms] = useState(false);

  const [permissions, setPermissions] = useState([]);
  const [users, setUsers] = useState([]);

  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState("guru");
  const [selectedExplicitPerms, setSelectedExplicitPerms] = useState([]);

  const selectedUser = useMemo(() => {
    return users.find((u) => String(u.id) === String(selectedUserId)) || null;
  }, [users, selectedUserId]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const perms = await makeAuthenticatedRequest(api("/access/permissions"), {
        method: "GET",
      });
      const us = await makeAuthenticatedRequest(api("/access/users"), {
        method: "GET",
      });

      setPermissions(Array.isArray(perms) ? perms : []);
      setUsers(Array.isArray(us) ? us : []);

      if (Array.isArray(us) && us.length > 0) {
        const current = us.find((u) => String(u.id) === String(selectedUserId)) || us[0];
        setSelectedUserId(String(current.id));
        setSelectedRole(String(current.role || "guru").toLowerCase());
        setSelectedExplicitPerms(
          Array.isArray(current.explicit_permissions)
            ? current.explicit_permissions
            : []
        );
      }
    } catch (e) {
      onError?.(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedUser) return;
    setSelectedRole(String(selectedUser.role || "guru").toLowerCase());
    setSelectedExplicitPerms(
      Array.isArray(selectedUser.explicit_permissions)
        ? selectedUser.explicit_permissions
        : []
    );
  }, [selectedUser]);

  const togglePerm = (code) => {
    const c = String(code || "")
      .toLowerCase()
      .trim();
    if (!c) return;
    setSelectedExplicitPerms((prev) => {
      if (prev.includes(c)) return prev.filter((x) => x !== c);
      return [...prev, c];
    });
  };

  const saveRole = async () => {
    if (!selectedUserId) return;
    setSavingRole(true);
    try {
      await makeAuthenticatedRequest(
        api(`/access/users/${selectedUserId}/role`),
        {
          method: "PUT",
          body: JSON.stringify({ role: selectedRole }),
        }
      );
      onSuccess?.("Peran (Role) pengguna berhasil diperbarui.");
      await loadAll();
    } catch (e) {
      onError?.(e);
    } finally {
      setSavingRole(false);
    }
  };

  const savePermissions = async () => {
    if (!selectedUserId) return;
    setSavingPerms(true);
    try {
      await makeAuthenticatedRequest(
        api(`/access/users/${selectedUserId}/permissions`),
        {
          method: "PUT",
          body: JSON.stringify({ permissions: selectedExplicitPerms }),
        }
      );
      onSuccess?.("Hak akses (Explicit Permissions) berhasil disimpan.");
      await loadAll();
    } catch (e) {
      onError?.(e);
    } finally {
      setSavingPerms(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-800">
              Pengaturan Akses Pengguna (Add Access)
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              RBAC
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Kelola peran (role) dan izin spesifik (explicit permissions) untuk pengguna tanpa harus menaikkan role menjadi admin.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
        >
          <span>↻</span>
          <span>{loading ? "Memuat..." : "Segarkan Data"}</span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <span>Memuat data pengguna dan permissions...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* PANEL KIRI: USER & ROLE */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-slate-50/80 rounded-2xl p-5 border border-slate-200/80 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Pilih Pengguna (User)
                </label>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full text-xs font-medium bg-white text-slate-700 border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-xs cursor-pointer"
                >
                  {users.map((u) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.username || u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Peran Utama (Role)
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="w-full text-xs font-medium bg-white text-slate-700 border border-slate-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-xs cursor-pointer"
                >
                  <option value="siswa">Siswa</option>
                  <option value="guru">Guru</option>
                  <option value="admin">Admin</option>
                  <option value="superuser">Superuser</option>
                </select>
              </div>

              <button
                type="button"
                onClick={saveRole}
                disabled={!selectedUserId || savingRole}
                className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-slate-800 to-slate-900 hover:from-slate-700 hover:to-slate-800 text-white text-xs font-bold rounded-xl py-2.5 shadow-sm transition-all cursor-pointer active:scale-98 disabled:opacity-50"
              >
                <span>{savingRole ? "Menyimpan..." : "Simpan Role"}</span>
              </button>
            </div>

            {/* EFFECTIVE PERMISSIONS CARD */}
            {selectedUser && (
              <div className="bg-indigo-50/60 rounded-2xl p-5 border border-indigo-100 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                  <span>🛡️</span>
                  <span>Effective Permissions Aktif</span>
                </div>
                <p className="text-[11px] text-indigo-700 leading-relaxed">
                  Gabungan izin otomatis dari peran (role) dan izin khusus yang diberikan.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {Array.isArray(selectedUser.effective_permissions) &&
                  selectedUser.effective_permissions.length > 0 ? (
                    selectedUser.effective_permissions.map((perm) => (
                      <span
                        key={perm}
                        className="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white text-indigo-800 border border-indigo-200 shadow-2xs font-mono"
                      >
                        {perm}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">
                      Tidak ada permission aktif.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* PANEL KANAN: EXPLICIT PERMISSIONS */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Explicit Permissions (Izin Khusus)
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Centang hak akses khusus yang ingin diberikan secara eksplisit kepada pengguna terpilih.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                {selectedExplicitPerms.length} dipilih
              </span>
            </div>

            {permissions.length === 0 ? (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
                Daftar permissions belum tersedia di server. Pastikan backend sudah menjalankan database seeding permissions.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto p-1.5 border border-slate-200/80 rounded-2xl bg-slate-50/50">
                {permissions.map((p) => {
                  const code = String(p.code || "").toLowerCase();
                  const checked = selectedExplicitPerms.includes(code);
                  return (
                    <label
                      key={code}
                      onClick={() => togglePerm(code)}
                      className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${
                        checked
                          ? "bg-indigo-50/80 border-indigo-300 text-indigo-950 shadow-xs"
                          : "bg-white/80 border-slate-200/80 hover:bg-white text-slate-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {}}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold font-mono tracking-tight text-slate-900">
                          {code}
                        </div>
                        {p.name && (
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {p.name}
                          </div>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={savePermissions}
                disabled={!selectedUserId || savingPerms}
                className="inline-flex items-center gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-xl px-6 py-2.5 text-xs font-bold shadow-md shadow-indigo-500/20 hover:shadow-indigo-500/30 transition-all cursor-pointer active:scale-98 disabled:opacity-50"
              >
                <span>💾</span>
                <span>{savingPerms ? "Menyimpan..." : "Simpan Permissions"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
