"use client";

import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

// === DOWNLOAD ZIP ===
export async function handleDownloadZipSKL(items) {
  if (!items || !items.length) throw new Error("Tidak ada item dipilih");
  const ids = items.map((i) => i.ID ?? i.id).filter(Boolean);

  const token = getAuthToken();
  const res = await fetch(api(`/skl/download/batch-zip`), {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ids }),
  });

  if (!res.ok) throw new Error(`Gagal download ZIP (HTTP ${res.status})`);

  const blob = await res.blob();
  const urlObj = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = urlObj;
  a.download = `skl-selected-${Date.now()}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(urlObj), 5000);
  return true;
}

// === BULK DELETE ===
export async function handleBulkDeleteSKL(items) {
  if (!items || !items.length) throw new Error("Tidak ada item dipilih");

  const ids = items.map((i) => i.ID ?? i.id).filter(Boolean);
  await makeAuthenticatedRequest(`/api/skl/delete/batch`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });

  return true;
}
