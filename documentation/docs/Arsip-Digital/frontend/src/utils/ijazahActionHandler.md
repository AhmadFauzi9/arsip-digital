---
sidebar_position: 46
title: Handler Aksi Arsip Ijazah
sidebar_label: ijazahActionHandler.js
Slug: Arsip-Digital/frontend/src/utils/ijazahActionHandler
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/utils/ijazahActionHandler.js`</Highlight>

File ini adalah **kumpulan handler** untuk aksi pada data arsip ijazah, dipakai oleh UI (misalnya `ActionButtons`, toolbar bulk action, dll).
Tujuan utamanya:

- Menyediakan API yang konsisten untuk aksi: view, download, trash, edit, bulk edit, download ZIP, export Excel, restore, permanent delete
- Menangani detail teknis fetch (token, blob, FormData, URL encoding) agar komponen UI tetap bersih

---

## 🧭 Peta Endpoint yang Dipakai

| Aksi | Function | Endpoint (Next.js) | Catatan |
|---|---|---|---|
| Lihat PDF (tab baru) | `handleDetail` | `/api/ijazah/view/:id/:filename` | blob ➜ objectURL |
| Download PDF | `handleDownload` | `/api/ijazah/download/:id` | blob ➜ `<a download>` |
| Pindahkan ke trash | `handleTrash` | `/api/ijazah/delete/:id` | DELETE |
| Edit (buka modal) | `handleEdit` | (event) | dispatch `openEditIjazah` |
| Bulk Edit | `handleBulkEdit` | `/api/ijazah/update/batch` | PUT JSON |
| Update single + file | `handleUpdateSingleIjazah` | `/api/ijazah/update/:id` | PUT FormData + optional confirm |
| Bulk Delete | `handleBulkDelete` | `/api/ijazah/delete/:id` | loop DELETE |
| Download ZIP (selected) | `handleDownloadZip` | `/api/ijazah/download/batch-zip` | POST JSON ids |
| Export Excel | `handleDownloadExcel` | (local) | `exportIjazahToExcel(items)` |
| Restore | `handleRestore` | `/api/ijazah/restore/:id` | PUT |
| Permanent Delete | `handlePermanentDelete` | `/api/ijazah/delete/permanent/:id` | DELETE |

---

## 🔎 Detail Implementasi Penting

### 1) `handleDetail(item)` — view PDF di tab baru
Strategi penentuan nama file:
1. prioritas dari item: `NamaFileIjazah` / `nama_file` / `FileName` / `file_name`
2. fallback: susun `IJAZAH-<safe_name>-<nisn>.pdf`

Lalu:
- encode filename (`encodeURIComponent`)
- fetch blob dari `/api/ijazah/view/:id/:filename`
- buat `objectUrl` dan `window.open()` tab baru
- revoke object URL setelah 30 detik

### 2) `handleDownload(item)` — download PDF
- fetch blob dari `/api/ijazah/download/:id`
- gunakan `<a download="...">` agar memicu dialog unduhan
- filename di sisi client hanya “petunjuk”; idealnya backend juga mengirim `Content-Disposition`

### 3) Bulk & update dengan FormData
- `handleBulkEdit`: PUT JSON (batch update metadata)
- `handleUpdateSingleIjazah`: PUT FormData (metadata + optional file)
  - mendukung flags konfirmasi:
    - `confirm_nisn_change`
    - `confirm_file_overwrite`
  - return object hasil backend + status HTTP agar UI bisa membaca kebutuhan konfirmasi

### 4) `handleEdit(item)` menggunakan CustomEvent
Handler ini tidak memanggil API. Ia dispatch event `openEditIjazah` yang didengar oleh `page.jsx` untuk membuka `EditModal`.

### 5) Catatan konsistensi URL
Sebagian fungsi memakai `api("...")`, namun `handleRestore` dan `handlePermanentDelete` memakai path string langsung `"/api/..."`.
Ini tetap valid (path relatif), tetapi untuk konsistensi sebaiknya diseragamkan memakai `api()`.

---

## 🔁 Diagram singkat: Aksi Edit

```mermaid
sequenceDiagram
  autonumber
  participant UI as ActionButtons
  participant H as handleEdit()
  participant P as ArsipIjazahPage
  participant M as EditModal

  UI->>H: handleEdit(item)
  H->>P: dispatch event openEditIjazah(detail=item)
  P->>M: setEditItems + open modal
```

---

## ✅ Full Code (Sumber Utuh)

~~~js
// src/utils/ijazahActionHandler.js
"use client";

import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { api } from "@/utils/config";
import { exportIjazahToExcel } from "./exportExcel";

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

// === FUNGSI INI UNTUK MENANGANI UPDATE SINGLE + FILE ===
export async function handleUpdateSingleIjazah(
  id,
  data,
  file,
  confirmations = {}
) {
  const url = api(`/ijazah/update/${id}`);
  const token = getAuthToken();

  const formData = new FormData();

  // 1. Masukkan Data Teks
  formData.append("nisn", data.NISN || "");
  formData.append("nama_siswa", data.NamaSiswa || "");
  formData.append("tempat_lahir", data.TempatLahir || "");
  formData.append("tanggal_lahir", data.TanggalLahir || ""); // Format YYYY-MM-DD dari EditModal
  formData.append("kelas", data.Kelas || "");
  formData.append("tahun_lulus", data.TahunLulus || "");
  formData.append("no_ijazah", data.NoIjazah || "");
  formData.append("no_keputusan", data.NoKeputusan || "");
  formData.append("keterangan", data.Keterangan || "");

  // 2. Masukkan Data Konfirmasi (jika ada)
  if (confirmations.confirm_nisn_change) {
    formData.append("confirm_nisn_change", "true");
  }
  if (confirmations.confirm_file_overwrite) {
    formData.append("confirm_file_overwrite", "true");
  }

  // 3. Masukkan File (Jika User Mengupload Baru)
  if (file && file instanceof File) {
    formData.append("file", file);
  }

  // 4. Kirim Request
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      // JANGAN set Content-Type ke application/json, biarkan browser set multipart/form-data boundary
    },
    body: formData,
  });

  // 5. Baca Response JSON
  // Backend Go Anda mengembalikan JSON baik saat sukses, error, maupun butuh konfirmasi
  let result;
  try {
    result = await res.json();
  } catch (e) {
    throw new Error("Gagal memproses respon server.");
  }

  // 6. Return full result agar UI bisa mengecek flag 'require_...'
  // Kita sertakan status HTTP juga untuk pengecekan error non-logis
  return { ...result, status: res.status };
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
  await makeAuthenticatedRequest(`/api/ijazah/delete/permanent/${item.ID}`, {
    method: "DELETE",
  });
  return true;
}

~~~
