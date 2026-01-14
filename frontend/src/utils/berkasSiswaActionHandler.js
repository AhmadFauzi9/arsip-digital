// src/utils/berkasSiswaActionHandler.js
"use client";

import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth"; // Ambil fungsi Client
import { api, backendApi } from "@/utils/config"; // Ambil fungsi Shared URL
import { safeOpenModal, safeCloseModal } from "@/components/Modal";

function resolveApiBase(opts) {
  const base = opts?.apiBase;
  return typeof base === "string" && base.trim() ? base.trim() : "berkas_siswa";
}

// Fungsi untuk mengambil data berdasarkan tingkat
export async function fetchBerkasSiswaByTingkat(tingkat) {
  try {
    const response = await makeAuthenticatedRequest(
      api(`/berkas_siswa/list?tingkat=${tingkat}`),
      {
        method: "GET",
      }
    );
    return Array.isArray(response) ? response : response?.data ?? [];
  } catch (error) {
    console.error("Error fetching data:", error);
    throw error;
  }
}

// --- HELPER: DOWNLOAD SINGLE FILE (Dipakai oleh Multiple Download) ---
export async function downloadSingleFile(item, fileType, opts = {}) {
  const id = item.ID ?? item.id;
  if (!id) return false;

  const apiBase = resolveApiBase(opts);

  // Endpoint Next.js: /api/{apiBase}/download/[id]/[type]
  const url = api(`/${apiBase}/download/${id}/${fileType}`);
  const token = getAuthToken();

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (res.status === 404) return false; // File tidak ada
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);

    const blob = await res.blob();

    let filename = `BERKAS_${fileType.toUpperCase()}_${
      item.nama_siswa || id
    }.pdf`;
    const disposition = res.headers.get("Content-Disposition");
    if (disposition && disposition.includes("filename=")) {
      const match = disposition.match(/filename="?([^"]+)"?/);
      if (match && match[1]) filename = match[1];
    }

    const urlObj = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = urlObj;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => window.URL.revokeObjectURL(urlObj), 3000);

    return true;
  } catch (err) {
    console.error(`Gagal download ${fileType}:`, err);
    throw err;
  }
}

// --- FITUR UTAMA: DOWNLOAD MULTIPLE (Ijazah + KK) ---
export async function handleSingleDownloadMultipleFiles(item, opts = {}) {
  if (!item) throw new Error("Data item tidak valid.");

  let successCount = 0;
  let failedFiles = [];

  // 1. Download Ijazah
  try {
    const success = await downloadSingleFile(item, "ijazah", opts);
    if (success) successCount++;
    else failedFiles.push("Ijazah");
  } catch (e) {
    failedFiles.push("Ijazah (Error)");
  }

  await new Promise((resolve) => setTimeout(resolve, 800));

  // 2. Download KK
  try {
    const success = await downloadSingleFile(item, "kk", opts);
    if (success) successCount++;
    else failedFiles.push("KK");
  } catch (e) {
    failedFiles.push("KK (Error)");
  }

  if (successCount === 0) {
    throw new Error("Tidak ada file yang tersedia (Ijazah & KK kosong).");
  }

  if (failedFiles.length > 0) {
    return `Berhasil: ${successCount} file. Gagal/Tidak ada: ${failedFiles.join(
      ", "
    )}.`;
  }

  return `Berhasil mengunduh 2 file (Ijazah & KK).`;
}

// === === FITUR UTAMA: VIEW FILE (BLOB APPROACH) === ===

// Fungsi generic untuk view
export async function handleDetail(item, type, opts = {}) {
  const id = item.ID ?? item.id;
  if (!id) throw new Error("ID tidak valid");

  safeOpenModal("loading", "Membuka file...");

  try {
    const apiBase = resolveApiBase(opts);

    // Endpoint Next.js: /api/{apiBase}/view/[id]/[type]
    const url = api(`/${apiBase}/view/${id}/${type}`);
    const token = getAuthToken();

    const res = await fetch(url, {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!res.ok) {
      throw new Error(`Gagal membuka file (Status: ${res.status})`);
    }

    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);

    safeCloseModal();

    window.open(blobUrl, "_blank");

    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);

    return true;
  } catch (error) {
    safeCloseModal();
    console.error(error);
    safeOpenModal(
      "error",
      "Gagal membuka file. Kemungkinan file belum diupload atau rusak.",
      "Error View"
    );
    return false;
  }
}

// --- WRAPPER VIEW IJAZAH (Agar kompatibel dengan tombol yang ada) ---
export async function handleViewIjazah(
  item,
  specificType = "ijazah_depan",
  opts = {}
) {
  await handleDetail(item, specificType, opts);
}

// --- WRAPPER VIEW KK (Agar kompatibel dengan tombol yang ada) ---
export async function handleViewKK(item, opts = {}) {
  await handleDetail(item, "kk", opts);
}

// Fungsi untuk memindahkan ke trash
export async function handleTrash(item, onSuccess) {
  try {
    const id = item.ID ?? item.id;
    if (!id) throw new Error("ID tidak valid");

    await makeAuthenticatedRequest(api(`/berkas_siswa/delete/${id}`), {
      method: "DELETE",
    });

    if (onSuccess) onSuccess();
  } catch (error) {
    throw new Error(error.message || "Gagal memindahkan ke trash");
  }
}

// Fungsi untuk mengedit data siswa
export async function handleEdit(item, onUploadClick) {
  if (onUploadClick) {
    onUploadClick(item);
  }
}

// Fungsi untuk memulihkan item dari trash
export async function handleRestore(item, onActionSuccess) {
  const id = item.ID ?? item.id;
  if (!id) {
    throw new Error("ID item tidak valid");
  }

  const url = api(`/berkas_siswa/restore/${id}`);
  await makeAuthenticatedRequest(url, {
    method: "PUT",
  });

  if (onActionSuccess) {
    onActionSuccess();
  }

  return true;
}

// Fungsi untuk menghapus item secara permanen by ID
export async function handlePermanentDelete(item, onActionSuccess) {
  const id = item.ID ?? item.id;
  if (!id) {
    throw new Error("ID item tidak valid");
  }

  const url = api(`/berkas_siswa/permanent-delete/${id}`);
  await makeAuthenticatedRequest(url, {
    method: "DELETE",
  });

  if (onActionSuccess) {
    onActionSuccess();
  }

  return true;
}

// Fungsi untuk soft delete ijazah siswa by ID
// fileType bisa: "ijazah" | "ijazah_depan" | "ijazah_belakang"
export async function handleDeleteIjazah(item, onSuccess, fileType = "ijazah") {
  try {
    const id = item.ID ?? item.id;
    if (!id) throw new Error("ID tidak valid");

    const normalizedType = String(fileType || "ijazah").toLowerCase();

    const label =
      normalizedType === "ijazah_depan"
        ? "Ijazah Depan"
        : normalizedType === "ijazah_belakang"
        ? "Transkrip"
        : "Ijazah";

    // Validasi ketersediaan file per bagian (aman walau dipanggil tanpa disabled UI)
    const hasIjazahDepan = Boolean(
      item?.has_ijazah_depan ??
        item?.HasIjazahDepan ??
        item?.link_drive_ijazah_depan ??
        item?.LinkDriveIjazahDepan
    );
    const hasIjazahBelakang = Boolean(
      item?.has_ijazah_belakang ??
        item?.HasIjazahBelakang ??
        item?.link_drive_ijazah_belakang ??
        item?.LinkDriveIjazahBelakang
    );

    if (normalizedType === "ijazah_depan" && !hasIjazahDepan) {
      safeOpenModal("info", "File Ijazah Depan belum tersedia.", "Info");
      return;
    }
    if (normalizedType === "ijazah_belakang" && !hasIjazahBelakang) {
      safeOpenModal("info", "File Transkrip belum tersedia.", "Info");
      return;
    }

    // Konfirmasi tambahan jika file depan & belakang memakai file drive yang sama (gabungan 2 halaman)
    const driveDepan =
      item?.drive_file_id_ijazah_depan ?? item?.DriveFileIDIjazahDepan ?? "";
    const driveBelakang =
      item?.drive_file_id_ijazah_belakang ??
      item?.DriveFileIDIjazahBelakang ??
      "";

    const sharedNote =
      driveDepan &&
      driveBelakang &&
      String(driveDepan) === String(driveBelakang) &&
      (normalizedType === "ijazah_depan" ||
        normalizedType === "ijazah_belakang")
        ? "\n\n⚠️ Konfirmasi tambahan: File ini gabungan satu file (2 halaman). Jika Anda menghapus maka akan terhapus halaman depan dan belakang."
        : "";

    safeOpenModal(
      "confirm",
      `Apakah Anda yakin ingin menghapus ${label} ini?` + sharedNote,
      "Konfirmasi",
      async () => {
        try {
          // 1. TAMPILKAN LOADING
          safeOpenModal(
            "loading",
            `Sedang menghapus file ${label}...`,
            "Memproses"
          );

          // 2. Lakukan Request ke API
          await makeAuthenticatedRequest(
            api(`/berkas_siswa/delete/${id}/${normalizedType}`),
            { method: "DELETE" }
          );

          // 3. Tutup Loading & Tampilkan Sukses
          safeCloseModal();
          safeOpenModal("success", `${label} berhasil dihapus`, "Berhasil");

          if (onSuccess) onSuccess();
        } catch (error) {
          safeCloseModal();
          safeOpenModal(
            "error",
            error.message || `Gagal menghapus ${label}`,
            "Error"
          );
        }
      }
    );
  } catch (error) {
    safeOpenModal("error", error.message || "Gagal menghapus file", "Error");
  }
}
// Wrapper soft delete per bagian (fitur utama di halaman utama)
export async function handleDeleteIjazahDepan(item, onSuccess) {
  return handleDeleteIjazah(item, onSuccess, "ijazah_depan");
}

export async function handleDeleteIjazahBelakang(item, onSuccess) {
  return handleDeleteIjazah(item, onSuccess, "ijazah_belakang");
}

// Fungsi untuk soft delete KK siswa by ID
export async function handleDeleteKK(item, onSuccess) {
  try {
    const id = item.ID ?? item.id;
    if (!id) throw new Error("ID tidak valid");

    safeOpenModal(
      "confirm",
      "Apakah Anda yakin ingin menghapus KK ini?",
      "Konfirmasi",
      async () => {
        try {
          // 1. TAMPILKAN LOADING
          safeOpenModal("loading", "Sedang menghapus file KK...", "Memproses");

          // 2. Lakukan Request ke API
          await makeAuthenticatedRequest(api(`/berkas_siswa/delete/${id}/kk`), {
            method: "DELETE",
          });

          // 3. Tutup Loading & Tampilkan Sukses
          safeCloseModal();
          safeOpenModal("success", "KK berhasil dihapus", "Berhasil");

          if (onSuccess) onSuccess();
        } catch (error) {
          // 4. Handle Error
          safeCloseModal();
          safeOpenModal(
            "error",
            error.message || "Gagal menghapus KK",
            "Error"
          );
        }
      }
    );
  } catch (error) {
    safeOpenModal("error", error.message || "Gagal menghapus KK", "Error");
  }
}

// =========================
// PERMANENT DELETE PER BAGIAN (utama untuk halaman Trash Berkas Siswa)
// =========================
export async function handlePermanentDeleteIjazahDepan(item, onSuccess) {
  try {
    const id = item.ID ?? item.id;
    if (!id) throw new Error("ID tidak valid");

    const hasDepan = Boolean(
      item?.has_ijazah_depan ??
        item?.HasIjazahDepan ??
        item?.link_drive_ijazah_depan ??
        item?.LinkDriveIjazahDepan
    );
    if (!hasDepan) {
      safeOpenModal("info", "File Ijazah Depan belum tersedia.", "Info");
      return;
    }

    const driveDepan =
      item?.drive_file_id_ijazah_depan ?? item?.DriveFileIDIjazahDepan ?? "";
    const driveBelakang =
      item?.drive_file_id_ijazah_belakang ??
      item?.DriveFileIDIjazahBelakang ??
      "";

    const sharedNote =
      driveDepan &&
      driveBelakang &&
      String(driveDepan) === String(driveBelakang)
        ? "\n\n⚠️ Konfirmasi tambahan: File ini gabungan satu file (2 halaman). Jika Anda menghapus maka akan terhapus halaman depan dan belakang."
        : "";

    safeOpenModal(
      "confirm",
      "⚠️ PERINGATAN: Apakah Anda yakin ingin menghapus file Ijazah Depan ini secara PERMANEN?\n\nFile fisik di cloud storage akan dihapus total dan tidak dapat dikembalikan." +
        sharedNote,
      "Hapus Permanen",
      async () => {
        try {
          safeOpenModal(
            "loading",
            "Sedang menghapus permanen file Ijazah Depan...",
            "Memproses"
          );

          await makeAuthenticatedRequest(
            api(`/berkas_siswa/permanent-delete/${id}/ijazah_depan`),
            { method: "DELETE" }
          );

          safeCloseModal();
          safeOpenModal(
            "success",
            "File Ijazah Depan berhasil dihapus permanen",
            "Berhasil"
          );

          if (onSuccess) onSuccess();
        } catch (error) {
          safeCloseModal();
          safeOpenModal(
            "error",
            error.message || "Gagal menghapus permanen Ijazah Depan",
            "Error"
          );
        }
      }
    );
  } catch (error) {
    safeOpenModal(
      "error",
      error.message || "Gagal memproses permintaan",
      "Error"
    );
  }
}

export async function handlePermanentDeleteIjazahBelakang(item, onSuccess) {
  try {
    const id = item.ID ?? item.id;
    if (!id) throw new Error("ID tidak valid");

    const hasBelakang = Boolean(
      item?.has_ijazah_belakang ??
        item?.HasIjazahBelakang ??
        item?.link_drive_ijazah_belakang ??
        item?.LinkDriveIjazahBelakang
    );
    if (!hasBelakang) {
      safeOpenModal("info", "File Transkrip belum tersedia.", "Info");
      return;
    }

    const driveDepan =
      item?.drive_file_id_ijazah_depan ?? item?.DriveFileIDIjazahDepan ?? "";
    const driveBelakang =
      item?.drive_file_id_ijazah_belakang ??
      item?.DriveFileIDIjazahBelakang ??
      "";

    const sharedNote =
      driveDepan &&
      driveBelakang &&
      String(driveDepan) === String(driveBelakang)
        ? "\n\n⚠️ Konfirmasi tambahan: File ini gabungan satu file (2 halaman). Jika Anda menghapus maka akan terhapus halaman depan dan belakang."
        : "";

    safeOpenModal(
      "confirm",
      "⚠️ PERINGATAN: Apakah Anda yakin ingin menghapus file Transkrip ini secara PERMANEN?\n\nFile fisik di cloud storage akan dihapus total dan tidak dapat dikembalikan." +
        sharedNote,
      "Hapus Permanen",
      async () => {
        try {
          safeOpenModal(
            "loading",
            "Sedang menghapus permanen file Transkrip...",
            "Memproses"
          );

          await makeAuthenticatedRequest(
            api(`/berkas_siswa/permanent-delete/${id}/ijazah_belakang`),
            { method: "DELETE" }
          );

          safeCloseModal();
          safeOpenModal(
            "success",
            "File Transkrip berhasil dihapus permanen",
            "Berhasil"
          );

          if (onSuccess) onSuccess();
        } catch (error) {
          safeCloseModal();
          safeOpenModal(
            "error",
            error.message || "Gagal menghapus permanen Transkrip",
            "Error"
          );
        }
      }
    );
  } catch (error) {
    safeOpenModal(
      "error",
      error.message || "Gagal memproses permintaan",
      "Error"
    );
  }
}

// Fungsi untuk menghapus ijazah secara PERMANEN (compat lama: /ijazah)
export async function handlePermanentDeleteIjazah(item, onSuccess) {
  try {
    const id = item.ID ?? item.id;
    if (!id) throw new Error("ID tidak valid");

    const driveDepan =
      item?.drive_file_id_ijazah_depan ?? item?.DriveFileIDIjazahDepan ?? "";
    const driveBelakang =
      item?.drive_file_id_ijazah_belakang ??
      item?.DriveFileIDIjazahBelakang ??
      "";
    const sharedNote =
      driveDepan &&
      driveBelakang &&
      String(driveDepan) === String(driveBelakang)
        ? "\n\n⚠️ Catatan: File Ijazah Depan & Transkrip terdeteksi gabungan satu file (2 halaman). Menghapus permanen akan menghapus halaman depan dan belakang."
        : "";

    safeOpenModal(
      "confirm",
      "⚠️ PERINGATAN: Apakah Anda yakin ingin menghapus file Ijazah ini secara PERMANEN?\n\nFile fisik di cloud storage akan dihapus total dan tidak dapat dikembalikan." +
        sharedNote,
      "Hapus Permanen",
      async () => {
        try {
          safeOpenModal(
            "loading",
            "Sedang menghapus permanen file ijazah...",
            "Memproses"
          );

          await makeAuthenticatedRequest(
            api(`/berkas_siswa/permanent-delete/${id}/ijazah`),
            { method: "DELETE" }
          );

          safeCloseModal();
          safeOpenModal(
            "success",
            "File Ijazah berhasil dihapus permanen",
            "Berhasil"
          );

          if (onSuccess) onSuccess();
        } catch (error) {
          safeCloseModal();
          safeOpenModal(
            "error",
            error.message || "Gagal menghapus permanen ijazah",
            "Error"
          );
        }
      }
    );
  } catch (error) {
    safeOpenModal(
      "error",
      error.message || "Gagal memproses permintaan",
      "Error"
    );
  }
}

// Fungsi untuk menghapus KK secara PERMANEN
export async function handlePermanentDeleteKK(item, onSuccess) {
  try {
    const id = item.ID ?? item.id;
    if (!id) throw new Error("ID tidak valid");

    safeOpenModal(
      "confirm",
      "⚠️ PERINGATAN: Apakah Anda yakin ingin menghapus file KK ini secara PERMANEN? \n\nFile fisik di cloud storage akan dihapus total dan tidak dapat dikembalikan.",
      "Hapus Permanen",
      async () => {
        try {
          // 1. TAMPILKAN LOADING
          safeOpenModal(
            "loading",
            "Sedang menghapus permanen file KK...",
            "Memproses"
          );

          // 2. Lakukan Request ke API
          // Endpoint: /berkas_siswa/permanent-delete/:id/kk
          await makeAuthenticatedRequest(
            api(`/berkas_siswa/permanent-delete/${id}/kk`),
            {
              method: "DELETE",
            }
          );

          // 3. Tutup Loading & Tampilkan Sukses
          safeCloseModal();
          safeOpenModal(
            "success",
            "File KK berhasil dihapus permanen",
            "Berhasil"
          );

          if (onSuccess) onSuccess();
        } catch (error) {
          // 4. Handle Error
          safeCloseModal();
          safeOpenModal(
            "error",
            error.message || "Gagal menghapus permanen KK",
            "Error"
          );
        }
      }
    );
  } catch (error) {
    safeOpenModal(
      "error",
      error.message || "Gagal memproses permintaan",
      "Error"
    );
  }
}

// --- FUNGSI BARU UNTUK KEBUTUHAN TOOLBAR BARU (BERDASARKAN TAB) ---

// Fungsi untuk mengunduh ZIP berdasarkan kelas
export async function handleDownloadZipByKelas(tabKelas, opts = {}) {
  const { tahunAjaran = "", apiBase = "berkas_siswa" } = opts;

  if (!tabKelas) throw new Error("Kelas belum dipilih.");

  // endpoint dinamis: /api/berkas_siswa/... atau /api/arsip_berkas_siswa/...
  const url = api(`/${apiBase}/download/zip-by-class`);

  const payload = {
    kelas: tabKelas, // backend sudah normalisasi "9-A"/"9 A"/"9A"
  };
  if (tahunAjaran) payload.tahun_ajaran = tahunAjaran;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let errJson = null;
    try {
      errJson = await res.json();
    } catch {}
    throw new Error(
      errJson?.error ? JSON.stringify(errJson) : "Gagal download ZIP."
    );
  }

  const blob = await res.blob();
  const contentDisposition = res.headers.get("content-disposition") || "";
  const match = contentDisposition.match(/filename=([^;]+)/i);
  const filename = match ? match[1].replace(/"/g, "") : "berkas_siswa.zip";

  const link = document.createElement("a");
  link.href = window.URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// Fungsi untuk mencetak tabel
export function handlePrintTable() {
  // 1. VALIDASI DATA DOM
  const kelasEl = document.querySelector(".filters tr:nth-child(1) b");
  const tableBody = document.querySelector(".ijazah-table tbody");

  if (!kelasEl || !tableBody) {
    console.error(
      "Elemen tabel tidak ditemukan. Pastikan Anda berada di tab kelas."
    );
    return;
  }

  const kelas = kelasEl.textContent;
  const waliKelas =
    document.querySelector(".filters tr:nth-child(2) b")?.textContent || "-";
  const nipWaliKelas = "-";
  const tahunAjaran =
    document.querySelector(".filters tr:nth-child(3) b")?.textContent || "-";

  // 2. BUAT CONTAINER PRINT (Div Baru)
  const printContainer = document.createElement("div");
  printContainer.className = "print-container"; // Class ini akan ditangkap CSS @media print

  // 3. SUSUN HEADER & INFO
  const tanggalCetak = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const headerHTML = `
    <div class="print-header">
      <h1>CHECKLIST BERKAS SISWA KELAS ${kelas}</h1>
      <p>MTS AL AMIRIYYAH BLOKAGUNG</p>
      <p>Tahun Pelajaran ${tahunAjaran}</p>
    </div>
    <div class="print-info">
      <table style="width: 100%; border: none; font-size: 12px; margin-bottom: 10px;">
        <tr>
          <td style="width: 80px; border: none; text-align: left;">Kelas</td>
          <td style="width: 10px; border: none;">:</td>
          <td style="border: none; text-align: left;"><b>${kelas}</b></td>
          <td style="border: none; text-align: right;">Tanggal : ${tanggalCetak}</td>
        </tr>
        <tr>
          <td style="border: none; text-align: left;">Wali Kelas</td>
          <td style="border: none;">:</td>
          <td style="border: none; text-align: left;"><b>${waliKelas}</b></td>
          <td style="border: none;"></td>
        </tr>
      </table>
    </div>
  `;

  // 4. SUSUN TABEL (CLONE DATA ASLI)
  // Kita buat tabel baru lalu copy row dari tabel asli agar Badge & Icon ikut terbawa
  const tableHTML = document.createElement("table");
  tableHTML.className = "print-table";

  // Header Tabel
  tableHTML.innerHTML = `
    <thead>
      <tr>
        <th rowSpan="2" width="5%">No</th>
        <th rowSpan="2" width="8%">Induk</th>
        <th rowSpan="2" width="11%">NISN</th>
        <th rowSpan="2" width="35%">Nama Siswa</th>
        <th colSpan="2" width="8%">Ijazah</th>
        <th rowSpan="2" width="8%">KK</th>
        <th rowSpan="2" width="25%">Keterangan</th>
      </tr>
       <tr>
        <th>Depan</th>
        <th>Belakang</th>
      </tr>
     
    </thead>
    <tbody></tbody>
  `;

  const newBody = tableHTML.querySelector("tbody");
  const originalRows = tableBody.querySelectorAll("tr");

  originalRows.forEach((row) => {
    // Skip jika baris "Tidak ada data"
    if (row.cells.length < 5) return;

    const newRow = document.createElement("tr");

    // Kita ambil kolom: No(0), Induk(1), NISN(2), Nama(3), IjazahDepan(4), IjazahBelakang(5), KK(6), Ket(7)
    // Sesuaikan indeks ini dengan struktur tabel React Anda!
    // (Ingat: Kolom 8 adalah tombol aksi, kita lewati)
    const targetIndices = [0, 1, 2, 3, 4, 5, 6, 7];

    targetIndices.forEach((idx) => {
      if (row.cells[idx]) {
        // 1. Ambil sel asli dan kloningannya
        const originalCell = row.cells[idx];
        const newCell = originalCell.cloneNode(true);

        // 2. [PERBAIKAN] FIX BADGE COLOR & RADIUS
        // Kita cari elemen badge/span di dalam sel asli dan sel baru
        // Sesuaikan selector '.badge' atau 'span' dengan class yang Anda gunakan untuk label
        const originalBadges =
          originalCell.querySelectorAll("span, div, .badge");
        const newBadges = newCell.querySelectorAll("span, div, .badge");

        // Loop setiap badge untuk menyalin style 'mentah' dari layar ke print
        newBadges.forEach((nBadge, i) => {
          if (originalBadges[i]) {
            const computedStyle = window.getComputedStyle(originalBadges[i]);

            // Paksa style menjadi inline agar tidak berubah
            nBadge.style.backgroundColor = computedStyle.backgroundColor;
            nBadge.style.color = computedStyle.color;
            nBadge.style.borderRadius = computedStyle.borderRadius;
            nBadge.style.border = computedStyle.border;
            nBadge.style.padding = computedStyle.padding;

            // Penting: Agar browser tidak menghapus background saat print
            nBadge.style.printColorAdjust = "exact";
            nBadge.style.webkitPrintColorAdjust = "exact";
          }
        });

        newRow.appendChild(newCell);
      }
    });

    newBody.appendChild(newRow);
  });

  // 5. SUSUN TANDA TANGAN
  const signatureHTML = `
  <div class="signature-section">
     <div class="signature-flex">
        <div class="signature-box">
           <p>Mengetahui,</p>
           <p>Kepala Madrasah</p>
           <div class="signature-space"></div>
           <p class="signature-name">AHMADI, M.Pd.I</p>
           <p>NIY. 51005980040021</p> 
        </div>
        <div class="signature-box">
           <p>Blokagung, ${tanggalCetak}</p>
           <p>Wali Kelas</p>
           <div class="signature-space"></div>
           <p class="signature-name">${
             waliKelas !== "Tidak diketahui"
               ? waliKelas
               : "..........................."
           }</p>

           <p>NIP/NIY. ${nipWaliKelas}</p> 
        </div>
     </div>
  </div>
`;

  // Gabungkan semua ke container
  printContainer.innerHTML = headerHTML;
  printContainer.appendChild(tableHTML); // Append elemen tabel (bukan string)
  printContainer.insertAdjacentHTML("beforeend", signatureHTML);

  // 6. EKSEKUSI PRINT
  document.body.appendChild(printContainer);

  // Timeout kecil untuk memastikan render selesai (terutama gambar/icon)
  setTimeout(() => {
    window.print();
    // Hapus container setelah dialog print tertutup
    document.body.removeChild(printContainer);
  }, 100);
}

// Fungsi untuk soft delete bulk berdasarkan kelas
export async function handleBulkSoftDeleteByKelas(kelas, opts = {}) {
  const apiBase = opts?.apiBase || "berkas_siswa";
  const tingkat = String(kelas).split("-", "_")[0]; // "9-A" -> "9"

  const payload = { tingkat, kelas };
  if (opts.tahunAjaran) payload.tahun_ajaran = opts.tahunAjaran;

  await makeAuthenticatedRequest(api(`/${apiBase}/delete-by-tingkat`), {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// Batch restore (dipakai toolbar trash)
// =========================
// (OPSIONAL) BACKWARD COMPAT
// Kalau masih ada komponen lain yang sudah terlanjur import fungsi ini
// =========================
export async function handleRestoreSelected({ ids, router, opts = {} } = {}) {
  if (!Array.isArray(ids) || !ids.length) {
    safeOpenModal("info", "Pilih minimal 1 data", "Info");
    return false;
  }

  safeOpenModal("loading", "Memulihkan data...");
  try {
    await restoreBerkasSiswaBatch(ids, opts);
    safeCloseModal();
    safeOpenModal("success", "Restore batch berhasil", "Berhasil");
    try {
      router?.refresh?.();
    } catch {}
    return true;
  } catch (err) {
    safeCloseModal();
    safeOpenModal("error", err?.message || "Gagal restore batch", "Gagal");
    return false;
  }
}

// Batch permanent delete (dipakai toolbar trash)
export async function handlePermanentDeleteSelected({
  ids,
  router,
  opts = {},
} = {}) {
  if (!Array.isArray(ids) || !ids.length) {
    safeOpenModal("info", "Pilih minimal 1 data", "Info");
    return false;
  }

  safeOpenModal(
    "confirm",
    "Hapus permanen batch? Semua file fisik juga akan dihapus dan tidak bisa dikembalikan.",
    "Konfirmasi",
    async () => {
      safeOpenModal("loading", "Menghapus permanen data...");
      try {
        await permanentDeleteBerkasSiswaBatch(ids, opts);
        safeCloseModal();
        safeOpenModal("success", "Hapus permanen batch berhasil", "Berhasil");
        try {
          router?.refresh?.();
        } catch {}
      } catch (err) {
        safeCloseModal();
        safeOpenModal(
          "error",
          err?.message || "Gagal hapus permanen batch",
          "Gagal"
        );
      }
    }
  );

  return true;
}

// =========================
// TRASH: BATCH ACTIONS (API ONLY) - agar Toolbar bersih
// =========================
function normalizeIds(itemsOrIds) {
  if (!Array.isArray(itemsOrIds)) return [];
  return itemsOrIds
    .map((x) => (typeof x === "object" ? x?.ID ?? x?.id : x))
    .filter(Boolean);
}

export async function restoreBerkasSiswaBatch(itemsOrIds, opts = {}) {
  const apiBase = resolveApiBase(opts);
  const ids = normalizeIds(itemsOrIds);

  if (!ids.length) throw new Error("ids tidak boleh kosong");

  await makeAuthenticatedRequest(api(`/${apiBase}/restore/batch`), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });

  return true;
}

export async function permanentDeleteBerkasSiswaBatch(itemsOrIds, opts = {}) {
  const apiBase = resolveApiBase(opts);
  const ids = normalizeIds(itemsOrIds);

  if (!ids.length) throw new Error("ids tidak boleh kosong");

  await makeAuthenticatedRequest(api(`/${apiBase}/delete/permanent/batch`), {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });

  return true;
}
