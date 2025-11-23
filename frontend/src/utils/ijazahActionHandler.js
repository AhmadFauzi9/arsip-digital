// src/utils/ijazahActionHandler.js
"use client";

import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { exportIjazahToExcel } from "./exportExcel";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

// === VIEW ===
export async function handleDetail(item) {
  const id = item.ID ?? item.id;
  if (!id) throw new Error("ID tidak ditemukan");

  // 1. Coba ambil nama file ASLI dari database dulu (Paling Aman)
  // Cek response JSON dari backend, biasanya ada field 'file_name' atau 'nama_file'
  let finalFilename =
    item.NamaFileIjazah || item.nama_file || item.FileName || item.file_name;

  // 2. Jika database kosong, BARU kita rakit manual (Fallback)
  if (!finalFilename) {
    const studentName = item.NamaSiswa || item.nama_siswa || "";
    const studentNisn = item.NISN || item.nisn || "";

    const safeName = studentName.replace(/[\s\./]/g, "_").toLowerCase();

    // 🔥 PERBAIKAN DISINI: Tambahkan "IJAZAH-"
    finalFilename = `IJAZAH-${safeName}-${studentNisn}.pdf`;
  }

  // Encode agar aman di URL
  const encodedFilename = encodeURIComponent(finalFilename);

  // 3. Panggil API Next.js
  // URL Akhir: /api/ijazah/view/201/IJAZAH-AULA_... .pdf
  const url = api(`/ijazah/view/${id}/${encodedFilename}`);

  const token = getAuthToken();
  const res = await fetch(url, {
    method: "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!res.ok) {
    // Kita baca pesan errornya (kemungkinan HTML dari backend)
    const errText = await res.text().catch(() => "Unknown error");

    // Kita lempar error yang lebih rapi agar tidak muncul HTML panjang di modal
    if (res.status === 404) {
      throw new Error("File tidak ditemukan di server (404).");
    }
    throw new Error(`Gagal membuka file (HTTP ${res.status})`);
  }

  const blob = await res.blob();
  const objectUrl = window.URL.createObjectURL(blob);

  // Tampilkan di tab baru
  const cleanUrl = `${objectUrl}#filename=${encodedFilename}`;
  window.open(cleanUrl, "_blank");

  setTimeout(() => window.URL.revokeObjectURL(objectUrl), 30000);

  return true;
}

// === DOWNLOAD PDF ===
export async function handleDownload(item) {
  const id = item.ID ?? item.id;
  if (!id) throw new Error("ID tidak ditemukan");

  // Gunakan nama Siswa/NISN dari item untuk membantu browser,
  // karena server mungkin membutuhkan waktu untuk merespons header.
  const studentName = item.NamaSiswa || item.nama_siswa || "";
  const studentNisn = item.NISN || item.nisn || "";

  // Server Go Anda kini yang menetapkan nama file (e.g., NamaSiswa_NISN.pdf),
  // tapi kita memberikan fallback/petunjuk yang sama di klien.
  let filename = `${studentName.replace(/[\s\./]/g, "_")}_${studentNisn}.pdf`;
  if (studentName === "" && studentNisn === "") {
    filename = item.FileName || item.file_name || item.NoIjazah || `${id}.pdf`;
  }

  const url = api(`/ijazah/download/${id}`);

  const token = getAuthToken();
  const res = await fetch(url, {
    method: "GET",
    // PENTING: Mengirim token di Header untuk autentikasi
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!res.ok) {
    let txt = "";
    try {
      // Mencoba mendapatkan pesan error spesifik dari server Go
      txt = await res.text();
    } catch {}
    throw new Error(`Gagal download (HTTP ${res.status}): ${txt}`);
  }

  // Mekanisme Fetch + Blob URL
  const blob = await res.blob();
  const urlObj = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = urlObj;

  // PENTING: Atribut download HARUS ada untuk memicu dialog unduhan
  a.download = filename.toString();

  document.body.appendChild(a);
  a.click();
  a.remove();

  // Cleanup Blob URL
  setTimeout(() => window.URL.revokeObjectURL(urlObj), 3000);

  return true;
}

// === TRASH (pindahkan ke trash) ===
// confirm dihandle di parent modal
export async function handleTrash(item) {
  const id = item.ID ?? item.id;
  if (!id) throw new Error("ID tidak ditemukan");

  const url = api(`/ijazah/delete/${id}`);
  await makeAuthenticatedRequest(url, { method: "DELETE" });

  return true;
}

// === EDIT (buka modal edit di parent) ===
export function handleEdit(item) {
  const ev = new CustomEvent("openEditIjazah", { detail: item });
  window.dispatchEvent(ev);
  return true;
}

// === BULK EDIT ===
export async function handleBulkEdit(items, onSuccess) {
  if (!items || !items.length) throw new Error("Tidak ada item yang dipilih");

  const url = api(`/ijazah/update/batch`);
  await makeAuthenticatedRequest(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });

  if (onSuccess) onSuccess();
  return true;
}

// === BULK DELETE ===
export async function handleBulkDelete(items, onSuccess) {
  if (!items || !items.length) throw new Error("Tidak ada item dipilih");

  for (const item of items) {
    const id = item.ID ?? item.id;
    if (!id) continue;
    const url = api(`/ijazah/delete/${id}`);
    await makeAuthenticatedRequest(url, { method: "DELETE" });
  }

  if (onSuccess) onSuccess();
  return true;
}

// === DOWNLOAD ZIP ===
export async function handleDownloadZip(items, onSuccess) {
  if (!items || !items.length) throw new Error("Tidak ada item dipilih");
  const ids = items.map((i) => i.ID ?? i.id).filter(Boolean);

  const url = api(`/ijazah/download/batch-zip`);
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
  link.download = `ijazah-selected-${Date.now()}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(urlObj), 5000);

  if (onSuccess) onSuccess();
  return true;
}

// === DOWNLOAD EXCEL ===
export async function handleDownloadExcel(items) {
  if (!items || !items.length) throw new Error("Tidak ada item dipilih");

  await new Promise((resolve, reject) => {
    try {
      exportIjazahToExcel(items);
      resolve(true);
    } catch (err) {
      reject(err);
    }
  });

  return true;
}

// === RESTORE ===
export async function handleRestore(item) {
  await makeAuthenticatedRequest(`/api/ijazah/restore/${item.ID}`, {
    method: "PUT",
  });
  return true;
}

// === PERMANENT DELETE ===
export async function handlePermanentDelete(item) {
  await makeAuthenticatedRequest(`/api/ijazah/permanent_delete/${item.ID}`, {
    method: "DELETE",
  });
  return true;
}
