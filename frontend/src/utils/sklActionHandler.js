"use client";

import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { api } from "@/utils/config";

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
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });

  return true;
}

// === UPDATE SINGLE SKL (HANDLES CONFIRMATIONS) ===
export async function handleUpdateSingleSKL(
  id,
  data,
  file,
  confirmations = {}
) {
  const url = api(`/skl/update/${id}`);
  const token = getAuthToken();

  const formData = new FormData();

  // 1. Masukkan Data Teks
  formData.append("nisn", data.NISN || "");
  formData.append("nama_siswa", data.NamaSiswa || "");
  formData.append("tempat_lahir", data.TempatLahir || "");
  // Format Tanggal Harus YYYY-MM-DD sesuai yang dikirim dari Modal
  formData.append("tanggal_lahir", data.TanggalLahir || "");
  formData.append("kelas", data.Kelas || "");
  formData.append("tahun_lulus", data.TahunLulus || "");
  formData.append("keterangan", data.Keterangan || "");

  // 2. Masukkan Data Konfirmasi (Flag Penting!)
  if (confirmations.confirm_nisn_change) {
    formData.append("confirm_nisn_change", "true");
  }
  if (confirmations.confirm_file_overwrite) {
    formData.append("confirm_file_overwrite", "true");
  }

  // 3. Masukkan File (Jika Ada)
  if (file && file instanceof File) {
    formData.append("file", file);
  }

  // 4. Kirim Request
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // Jangan set Content-Type manual untuk FormData
    },
    credentials: "include",
    body: formData,
  });

  // 5. Baca Response JSON
  // Backend Go mengembalikan JSON baik saat sukses maupun saat butuh konfirmasi
  let result;
  try {
    result = await res.json();
  } catch (e) {
    throw new Error("Gagal memproses respon server.");
  }

  // 6. Return result lengkap agar Modal bisa membaca require_nisn_confirm
  return { ...result, status: res.status };
}

// === DOWNLOAD TEMPLATE EXCEL SKL ===
export async function downloadSKLTemplate() {
  const url = api("/skl/template");
  const token = getAuthToken();
  const res = await fetch(url, {
    method: "GET",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: "include",
  });

  if (!res.ok) {
    let txt = "";
    try {
      const errJson = await res.json();
      txt = errJson.error || errJson.message || "";
    } catch {
      txt = await res.text();
    }
    throw new Error(txt || `Gagal mengunduh template Excel (HTTP ${res.status})`);
  }

  const blob = await res.blob();
  const urlObj = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = urlObj;
  a.download = "template_batch_skl.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(urlObj), 5000);
  return true;
}
