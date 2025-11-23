// src/components/StorageSelector.jsx
"use client";

import React, { useEffect, useState } from "react";
import { makeAuthenticatedRequest, api } from "@/utils/auth";

export default function StorageSelector({
  initialValue = "",
  onSaved,
  onError,
}) {
  const [value, setValue] = useState("");
  const [defaultValue, setDefaultValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const options = ["DROPBOX", "GOOGLE_DRIVE", "IDCLOUDHOST"];

  useEffect(() => {
    if (initialValue) {
      setValue(initialValue);
      setDefaultValue(initialValue);
      setLoading(false);
    } else {
      fetchCurrentStorage();
    }
  }, [initialValue]);

  async function fetchCurrentStorage() {
    try {
      const res = await makeAuthenticatedRequest(api("/settings/"));
      let current =
        res?.storage_type ||
        res?.data?.storage_type ||
        res?.settings?.[0]?.Value ||
        "";
      if (typeof current === "string" && current.trim() !== "") {
        current = current.toUpperCase();
        setValue(current);
        setDefaultValue(current);
      }
    } catch (err) {
      console.warn("fetch storage setting error:", err);
      onError?.(err);
    } finally {
      setLoading(false);
    }
  }

  async function save(e) {
    e?.preventDefault?.();
    if (!value) return;
    setSaving(true);
    try {
      const payload = {
        Key: "storage_type",
        Value: value,
      };
      // ✅ gunakan POST /api/settings/
      await makeAuthenticatedRequest(api("/settings/"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setDefaultValue(value);
      onSaved?.(value);
    } catch (err) {
      console.error("Storage save error:", err);
      onError?.(err);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>Memuat pengaturan penyimpanan...</p>;

  const isUnchanged =
    value.trim().toUpperCase() === defaultValue.trim().toUpperCase();

  return (
    <section className="master-section">
      <div className="card-header">
        <h2>Pilih Penyimpanan File</h2>
        <span>
          Semua file akan disimpan di penyimpanan yang dipilih (Dropbox, Google
          Drive, IdCloudHost)
        </span>
      </div>

      <div
        style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}
      >
        <form onSubmit={save} style={{ display: "flex", gap: 8 }}>
          <select
            id="storage_type"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="form-control"
            disabled={saving}
          >
            <option value="">-- Pilih Storage --</option>
            {options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving || !value || isUnchanged}
          >
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </form>
      </div>

      {isUnchanged && (
        <p style={{ marginTop: 8, color: "green" }}>
          Storage saat ini sudah diatur ke <b>{defaultValue}</b>.
        </p>
      )}
    </section>
  );
}
