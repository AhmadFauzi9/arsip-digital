"use client";

import { makeAuthenticatedRequest, getAuthToken } from "@/utils/auth";
import { safeOpenModal, safeCloseModal } from "@/components/Modal";

const API_BASE =
  (process.env.NEXT_PUBLIC_BACKEND_URL
    ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
    : "") || "";

function api(path) {
  if (API_BASE) return `${API_BASE}/api${path}`;
  return `/api${path}`;
}

// Fungsi untuk mengunduh file tunggal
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

// Fungsi untuk mengunduh multiple file (Ijazah & KK)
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

// Fungsi untuk melihat detail file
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

// Fungsi untuk memindahkan item ke trash
export async function handleTrash(item, onActionSuccess) {
  const id = item.ID ?? item.id;
  if (!id) {
    throw new Error("ID item tidak valid");
  }

  const url = api(`/berkas_siswa/soft-delete/${id}`);
  await makeAuthenticatedRequest(url, {
    method: "PUT",
  });

  if (onActionSuccess) {
    onActionSuccess();
  }

  return true;
}

// Fungsi untuk mengedit data siswa
export function handleEdit(item, onUploadClick) {
  if (!item) {
    throw new Error("Item tidak valid");
  }

  // Panggil fungsi untuk membuka modal edit
  if (onUploadClick && typeof onUploadClick === "function") {
    onUploadClick(item);
  } else {
    console.error("onUploadClick bukan fungsi yang valid");
  }

  return true;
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

// Fungsi untuk menghapus item secara permanen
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

// Fungsi untuk melihat file ijazah
export async function handleViewIjazah(item) {
  try {
    await handleDetail(item, "ijazah");
  } catch (err) {
    safeOpenModal(
      "error",
      err?.message || "Gagal melihat file ijazah.",
      "Peringatan"
    );
  }
}

// Fungsi untuk menghapus file ijazah
export async function handleDeleteIjazah(item, onActionSuccess) {
  const studentName = item.NamaSiswa || item.nama_siswa || "siswa ini";

  safeOpenModal(
    "confirm",
    `Apakah Anda yakin ingin menghapus berkas Ijazah?`,
    "Konfirmasi",
    async () => {
      try {
        safeOpenModal("loading", "Menghapus berkas Ijazah...");

        const id = item.ID ?? item.id;
        const endpoint = api(`/berkas_siswa/delete/${id}/ijazah`);
        await makeAuthenticatedRequest(endpoint, { method: "DELETE" });

        if (onActionSuccess) {
          onActionSuccess();
        }

        safeCloseModal();
        safeOpenModal(
          "success",
          `Berkas Ijazah dari ${studentName} berhasil dihapus.`,
          "Berhasil"
        );
      } catch (err) {
        safeCloseModal();
        safeOpenModal(
          "error",
          err?.message || "Gagal menghapus berkas Ijazah.",
          "Peringatan"
        );
      }
    }
  );
}

// Fungsi untuk melihat file KK
export async function handleViewKK(item) {
  try {
    await handleDetail(item, "kk");
  } catch (err) {
    safeOpenModal(
      "error",
      err?.message || "Gagal melihat file KK.",
      "Peringatan"
    );
  }
}

// Fungsi untuk menghapus file KK
export async function handleDeleteKK(item, onActionSuccess) {
  const studentName = item.NamaSiswa || item.nama_siswa || "siswa ini";

  safeOpenModal(
    "confirm",
    `Apakah Anda yakin ingin menghapus berkas Kartu Keluarga?`,
    "Konfirmasi",
    async () => {
      try {
        safeOpenModal("loading", "Menghapus berkas KK...");

        const id = item.ID ?? item.id;
        const endpoint = api(`/berkas_siswa/delete/${id}/kk`);
        await makeAuthenticatedRequest(endpoint, { method: "DELETE" });

        if (onActionSuccess) {
          onActionSuccess();
        }

        safeCloseModal();
        safeOpenModal(
          "success",
          `Berkas KK dari ${studentName} berhasil dihapus.`,
          "Berhasil"
        );
      } catch (err) {
        safeCloseModal();
        safeOpenModal(
          "error",
          err?.message || "Gagal menghapus berkas KK.",
          "Peringatan"
        );
      }
    }
  );
}

// --- FUNGSI BARU UNTUK KEBUTUHAN TOOLBAR BARU (BERDASARKAN TAB) ---

/**
 * Mengunduh semua file berdasarkan kelas.
 * Backend harus menyediakan endpoint untuk ini.
 * @param {string} kelas - Kelas siswa (contoh: "VII A")
 */
export async function handleDownloadZipByKelas(kelas) {
  if (!kelas) {
    throw new Error("Kelas harus diisi.");
  }

  const url = api(`/berkas_siswa/download/zip-by-class`);
  const token = getAuthToken();

  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ kelas }), // Hanya kirim kelas
  });

  if (!res.ok) {
    let txt = "";
    try {
      txt = await res.text();
    } catch {}
    throw new Error(
      `Gagal download ZIP per kelas (HTTP ${res.status}): ${txt}`
    );
  }

  const blob = await res.blob();
  const urlObj = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = urlObj;
  link.download = `berkas-siswa-${kelas.replace(/\s/g, "_")}-${Date.now()}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(urlObj), 5000);

  return true;
}

/**
 * Memicu dialog print browser untuk mencetak halaman saat ini.
 * Diasumsikan ada CSS khusus untuk media print.
 */
export function handlePrintTable() {
  // Buat elemen untuk tampilan print
  const printContainer = document.createElement("div");
  printContainer.className = "print-container";

  // Tambahkan CSS print ke dokumen jika belum ada
  if (!document.querySelector('link[href*="print.css"]')) {
    const printStyles = document.createElement("link");
    printStyles.rel = "stylesheet";
    printStyles.type = "text/css";
    printStyles.href = "/styles/print.css";
    printStyles.media = "print";
    document.head.appendChild(printStyles);
  }

  // Ambil data kelas
  const kelas = document.querySelector(".filters b")?.textContent || "";
  const waliKelas =
    document.querySelectorAll(".filters b")[1]?.textContent || "";
  const tahunAjaran =
    document.querySelectorAll(".filters b")[2]?.textContent || "";

  // Buat header untuk print
  const printHeader = document.createElement("div");
  printHeader.className = "print-header";
  printHeader.innerHTML = `
    <h1>CHECKLIST BERKAS SISWA KELAS ${kelas}</h1>
    <p>MTs AL AMIRIYYAH Blokagung</p>
    <p>Tahun Ajaran ${tahunAjaran}</p>
  `;

  // Buat info kelas untuk print
  const classInfo = document.createElement("div");
  classInfo.className = "print-class-info";
  classInfo.innerHTML = `
    <table>
      <tr>
        <td style="width: 100px; border: none;">Kelas</td>
        <td style="width: 3px; border: none;">:</td>
        <td style="border: none;">
          <b>${kelas}</b>
        </td>
      </tr>
      <tr>
        <td style="width: 100px; border: none;">
          Wali Kelas
        </td>
        <td style="width: 3px; border: none;">:</td>
        <td style="border: none;">
          <b>${waliKelas || "-"}</b>
        </td>
      </tr>
    </table>
    <div>
      <p>Dicetak pada: ${new Date().toLocaleDateString("id-ID")}</p>
    </div>
  `;

  // Buat tabel baru untuk print dengan struktur yang benar
  const printTable = document.createElement("table");
  printTable.className = "print-table";

  // Buat header tabel baru untuk print
  const newTableHeader = document.createElement("thead");
  newTableHeader.innerHTML = `
    <tr>
      <th rowSpan="2">No</th>
      <th rowSpan="2">Induk</th>
      <th rowSpan="2">NISN</th>
      <th rowSpan="2">Nama</th>
      <th rowSpan="2">Berkas Ijazah</th>
      <th rowSpan="2">Berkas KK</th>
      <th rowSpan="2">Keterangan</th>
    </tr>
  `;
  printTable.appendChild(newTableHeader);

  // Buat body tabel baru
  const newTableBody = document.createElement("tbody");

  // Salin data dari tabel asli
  const originalRows = document.querySelectorAll(".ijazah-table tbody tr");
  originalRows.forEach((row) => {
    const newRow = document.createElement("tr");

    // Salin kolom yang diperlukan (indeks 0-4, 6, 8)
    // 0: No, 1: Induk, 2: NISN, 3: Nama, 4: Berkas Ijazah, 6: Berkas KK, 8: Keterangan
    const columnsToCopy = [0, 1, 2, 3, 4, 6, 8];

    columnsToCopy.forEach((index) => {
      if (row.cells[index]) {
        const newCell = row.cells[index].cloneNode(true);
        newRow.appendChild(newCell);
      }
    });

    newTableBody.appendChild(newRow);
  });

  printTable.appendChild(newTableBody);

  // Buat footer untuk print
  // const printFooter = document.createElement("div");
  // printFooter.className = "print-footer";
  // printFooter.innerHTML = `<p style="margin: 0">MTs AL AMIRIYYAH Blokagung - ${new Date().getFullYear()}</p>`;

  // Buat bagian tanda tangan
  // Buat bagian tanda tangan
  const signatureSection = document.createElement("div");
  signatureSection.className = "signature-section";

  // Mengganti "Banyuwangi" dengan "Blokagung" sesuai gambar
  // Menggunakan "short" untuk bulan dan membiarkan hari/bulan/tahun kosong seperti format di gambar.
  // Di sini saya asumsikan tanggal dibuat otomatis dan hanya bagian teksnya saja yang diubah.

  const tanggalLengkap = new Date().toLocaleDateString("id-ID", {
    year: "numeric",
    month: "long", // Menggunakan 'long' agar bulan berupa tulisan
    day: "numeric",
  });

  // Format tanggal seperti di gambar (misalnya: Blokagung, 16 November 2025)
  const [tanggal, bulan, tahun] = tanggalLengkap.split(" ");
  const tanggalFormatGambar = `Blokagung, ${tanggal} ${bulan} ${tahun}`;

  signatureSection.innerHTML = `
    <div style="text-align: center;">
        <p style="margin: 0;">${tanggalFormatGambar}</p>
        <p style="margin: 0;">Mengetahui,</p>
    </div>

    <div style="display: flex; justify-content: space-between; text-align: center;">

        <div style="flex: 1; margin-right: 20px;">
            <p style="margin-top: 15px; margin-bottom: 40px;">KEPALA MADRASAH</p>
            <p style="font-weight: bold; text-decoration: underline; margin-top: 50px;">AHMADI, M.Pd.I</p>
            <p style="margin: 0;">NIP. -</p>
        </div>

        <div style="flex: 1; margin-left: 20px;">
            <p style="margin-top: 15px; margin-bottom: 40px;">WALI KELAS</p>
            <p style="font-weight: bold; text-decoration: underline; margin-top: 50px;">${waliKelas}</p>
            <p style="margin: 0;">NIP. </p>
        </div>
    </div>
`;

  // Tambahkan semua elemen ke container print
  printContainer.appendChild(printHeader);
  printContainer.appendChild(classInfo);
  printContainer.appendChild(printTable);
  printContainer.appendChild(signatureSection);
  // printContainer.appendChild(printFooter);

  // Simpan konten asli halaman
  const originalContent = document.body.innerHTML;

  // Ganti konten halaman dengan konten print
  document.body.innerHTML = "";
  document.body.appendChild(printContainer);

  // Cetak halaman
  window.print();

  // Kembalikan konten asli halaman
  document.body.innerHTML = originalContent;

  // Reload event listeners yang mungkin hilang
  window.location.reload();
}

/**
 * Menghapus semua data siswa berdasarkan kelas (soft delete).
 * Backend harus menyediakan endpoint untuk ini.
 * @param {string} kelas - Kelas siswa
 */
export async function handleBulkDeleteByKelas(kelas) {
  if (!kelas) {
    throw new Error("Kelas harus diisi.");
  }

  const url = api(`/berkas_siswa/delete-by-class`);
  await makeAuthenticatedRequest(url, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kelas }), // Hanya kirim kelas
  });

  return true;
}
