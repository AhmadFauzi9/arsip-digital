// src/utils/berkasSiswaActionHandler.js
"use client";

import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { exportBerkasSiswaToExcel } from "./exportExcel";
import { safeOpenModal, safeCloseModal } from "@/components/Modal";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

export async function downloadSingleFile(item, fileType) {
  const id = item.ID ?? item.id;
  if (!id) return false;

  const studentName = item.NamaSiswa || item.nama_siswa || "";
  const studentNisn = item.NISN || item.nisn || "";

  let baseFilename = `${studentName.replace(
    /[\s\./]/g,
    "_"
  )}_${studentNisn}.pdf`;
  if (studentName === "" && studentNisn === "") {
    baseFilename = item.FileName || item.file_name || `${id}.pdf`;
  }

  let filename = `BERKAS_${fileType.toUpperCase()}_${baseFilename}`;

  const url = api(`/berkas_siswa/download/${id}/${fileType}`);

  const token = getAuthToken();
  const res = await fetch(url, {
    method: "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (res.status === 404) {
    return false;
  }

  if (!res.ok) {
    let txt = "";
    try {
      txt = await res.text();
    } catch {}
    throw new Error(`Gagal download ${fileType} (HTTP ${res.status}): ${txt}`);
  }

  const blob = await res.blob();
  const urlObj = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = urlObj;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(urlObj), 3000);

  return true;
}

export async function handleSingleDownloadMultipleFiles(item) {
  if (!item) throw new Error("Data item tidak valid.");

  let successCount = 0;
  let failedFiles = [];

  try {
    const successIjazah = await downloadSingleFile(item, "ijazah");
    if (successIjazah) {
      successCount++;
    } else {
      failedFiles.push("Ijazah");
    }
  } catch (error) {
    throw new Error(`Gagal mengunduh Ijazah: ${error.message}`);
  }

  await new Promise((resolve) => setTimeout(resolve, 500));

  try {
    const successKK = await downloadSingleFile(item, "kk");
    if (successKK) {
      successCount++;
    } else {
      failedFiles.push("KK");
    }
  } catch (error) {
    throw new Error(`Gagal mengunduh KK: ${error.message}`);
  }

  if (successCount === 0) {
    throw new Error(
      `Tidak ada file yang tersedia untuk diunduh (Ijazah dan KK tidak lengkap).`
    );
  }

  if (failedFiles.length > 0) {
    return `Berhasil mengunduh ${successCount} file. ${failedFiles.join(
      " dan "
    )} tidak ditemukan.`;
  }

  return `Berhasil mengunduh 2 file (Ijazah dan KK).`;
}

export async function handleDetail(item, type) {
  const id = item.ID ?? item.id;
  if (!id) throw new Error("ID tidak ditemukan");
  if (!["ijazah", "kk"].includes(type)) {
    throw new Error("Type harus 'ijazah' atau 'kk'");
  }

  safeOpenModal("loading", "Sedang membuka file, mohon tunggu...");

  try {
    const nama = item.nama_siswa || item.NamaSiswa || "";
    const nisn = item.nisn || item.NISN || "";

    let filename = `${nama.replace(/[\s\./]/g, "_")}_${nisn}.pdf`;

    if (!nama && !nisn) {
      filename =
        item.FileName ||
        item.file_name ||
        item.NamaFile ||
        item.nama_file ||
        `${id}.pdf`;
    }

    const encoded = encodeURIComponent(filename);
    const url = api(`/berkas_siswa/view/${id}/${type}/${encoded}`);

    const token = getAuthToken();
    const res = await fetch(url, {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!res.ok) {
      throw new Error(`Gagal membuka file (HTTP ${res.status})`);
    }

    const blob = await res.blob();
    const objUrl = window.URL.createObjectURL(blob);

    safeCloseModal();

    window.open(`${objUrl}#filename=${encoded}`, "_blank");

    setTimeout(() => {
      window.URL.revokeObjectURL(objUrl);
    }, 20000);

    return true;
  } catch (err) {
    safeCloseModal();
    safeOpenModal(
      "error",
      err.message || "Terjadi kesalahan saat membuka file.",
      "Gagal Membuka File"
    );
    return false;
  }
}

export async function handleTrash(item) {
  const id = item.ID ?? item.id;
  if (!id) throw new Error("ID tidak ditemukan");

  const url = api(`/berkas_siswa/soft-delete/${id}`);
  await makeAuthenticatedRequest(url, { method: "DELETE" });

  return true;
}

// === EDIT (buka modal edit di parent) ===
export function handleEdit(item, openUploadModal) {
  openUploadModal(item);
  return true;
}

export async function handleBulkEdit(items, onSuccess) {
  if (!items || !items.length) throw new Error("Tidak ada item yang dipilih");

  const url = api(`/berkas_siswa/update/batch`);
  await makeAuthenticatedRequest(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });

  if (onSuccess) onSuccess();
  return true;
}

export async function handleBulkDelete(items, onSuccess) {
  if (!items || !items.length) throw new Error("Tidak ada item dipilih");

  for (const item of items) {
    const id = item.ID ?? item.id;
    if (!id) continue;
    const url = api(`/berkas_siswa/soft-delete/${id}`);
    await makeAuthenticatedRequest(url, { method: "DELETE" });
  }

  if (onSuccess) onSuccess();
  return true;
}

export async function handleDownloadZip(items, onSuccess) {
  if (!items || !items.length) throw new Error("Tidak ada item dipilih");
  const ids = items.map((i) => i.ID ?? i.id).filter(Boolean);

  const url = api(`/berkas_siswa/download/batch-zip`);
  const token = getAuthToken();

  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ids }),
  });

  if (!res.ok) {
    let txt = "";
    try {
      txt = await res.text();
    } catch {}
    throw new Error(`Gagal download zip (HTTP ${res.status}): ${txt}`);
  }

  const blob = await res.blob();
  const urlObj = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = urlObj;
  link.download = `berkas-siswa-selected-${Date.now()}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(urlObj), 5000);

  if (onSuccess) onSuccess();
  return true;
}

export async function handleDownloadExcel(items) {
  if (!items || !items.length) throw new Error("Tidak ada item dipilih");

  await new Promise((resolve, reject) => {
    try {
      exportBerkasSiswaToExcel(items);
      resolve(true);
    } catch (err) {
      reject(err);
    }
  });

  return true;
}

export async function handleRestore(item) {
  const id = item.ID ?? item.id;
  await makeAuthenticatedRequest(`/api/berkas_siswa/restore/${id}`, {
    method: "PUT",
  });
  return true;
}

export async function handlePermanentDelete(item) {
  const id = item.ID ?? item.id;
  await makeAuthenticatedRequest(`/api/berkas_siswa/permanent_delete/${id}`, {
    method: "DELETE",
  });
  return true;
}
