"use client";

import { useEffect, useMemo, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function AccessManager({ onSuccess, onError }) {
  const [loading, setLoading] = useState(true);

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
        const first = us[0];
        setSelectedUserId(String(first.id));
        setSelectedRole(String(first.role || "guru").toLowerCase());
        setSelectedExplicitPerms(
          Array.isArray(first.explicit_permissions)
            ? first.explicit_permissions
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
    try {
      await makeAuthenticatedRequest(
        api(`/access/users/${selectedUserId}/role`),
        {
          method: "PUT",
          body: JSON.stringify({ role: selectedRole }),
        }
      );
      onSuccess?.("Role berhasil diupdate.");
      await loadAll();
    } catch (e) {
      onError?.(e);
    }
  };

  const savePermissions = async () => {
    if (!selectedUserId) return;
    try {
      await makeAuthenticatedRequest(
        api(`/access/users/${selectedUserId}/permissions`),
        {
          method: "PUT",
          body: JSON.stringify({ permissions: selectedExplicitPerms }),
        }
      );
      onSuccess?.("Permission user berhasil disimpan.");
      await loadAll();
    } catch (e) {
      onError?.(e);
    }
  };

  return (
    <div style={{ marginTop: 24 }}>
      <h2 style={{ marginBottom: 8 }}>Add Access</h2>
      <p style={{ marginTop: 0, opacity: 0.8 }}>
        Kelola akses halus (permission) tanpa harus mengubah role user menjadi
        admin.
      </p>

      {/* <div
        style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}
      >
        <button type="button" onClick={loadAll} disabled={loading}>
          {loading ? "Memuat..." : "Refresh"}
        </button>
      </div> */}

      {loading ? (
        <div>Memuat data akses...</div>
      ) : (
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 16 }}
        >
          <div>
            <label style={{ display: "block", marginBottom: 6 }}>
              Pilih User
            </label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              style={{ width: "100%", padding: 8 }}
            >
              {users.map((u) => (
                <option key={u.id} value={String(u.id)}>
                  {u.username} ({u.role})
                </option>
              ))}
            </select>

            <div style={{ marginTop: 16 }}>
              <label style={{ display: "block", marginBottom: 6 }}>Role</label>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                style={{ width: "100%", padding: 8 }}
              >
                <option value="siswa">siswa</option>
                <option value="guru">guru</option>
                <option value="admin">admin</option>
                <option value="superuser">superuser</option>
              </select>

              <button
                type="button"
                onClick={saveRole}
                style={{ marginTop: 8 }}
                disabled={!selectedUserId}
              >
                Simpan Role
              </button>
            </div>

            {selectedUser && (
              <div style={{ marginTop: 16, fontSize: 12, opacity: 0.85 }}>
                <div>
                  <b>Effective permissions:</b>{" "}
                  {Array.isArray(selectedUser.effective_permissions)
                    ? selectedUser.effective_permissions.join(", ")
                    : "-"}
                </div>
              </div>
            )}
          </div>

          <div>
            <label style={{ display: "block", marginBottom: 6 }}>
              Explicit Permissions (untuk user terpilih)
            </label>

            {permissions.length === 0 ? (
              <div style={{ opacity: 0.8 }}>
                Daftar permissions masih kosong.
                <br />
                Pastikan backend sudah menjalankan migrasi + seeding
                permissions, dan endpoint <b>/access/permissions</b>{" "}
                mengembalikan data.
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                  border: "1px solid rgba(0,0,0,0.1)",
                  padding: 12,
                  borderRadius: 8,
                }}
              >
                {permissions.map((p) => {
                  const code = String(p.code || "").toLowerCase();
                  const checked = selectedExplicitPerms.includes(code);
                  return (
                    <label key={code} style={{ display: "flex", gap: 8 }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePerm(code)}
                      />
                      <span>
                        <b>{code}</b>
                        {p.name ? ` — ${p.name}` : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={savePermissions}
              style={{ marginTop: 12 }}
              disabled={!selectedUserId}
            >
              Simpan Permissions
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
