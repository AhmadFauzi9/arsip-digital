// src/utils/validation.js

// Regex untuk NISN (10 digit angka)
const NISN_REGEX = /^\d{10}$/;
// Regex tahun lulus sesuai backend (YYYY-YYYY)
const TAHUN_REGEX = /^\d{4}-\d{4}$/;
// Maksimal ukuran file PDF default backend (2MB)
const MAX_FILE_SIZE = 2 * 1024 * 1024;
// Maksimal ukuran file batch ZIP (backend longgar, pakai 50MB)
const MAX_BATCH_FILE_SIZE = 50 * 1024 * 1024;

/**
 * Mengubah string menjadi huruf kapital semua.
 */
export const toUpper = (str) => (str ? String(str).toUpperCase() : "");

/**
 * Kapitalisasi setiap kata (backend pakai helper.CapitalizeWords).
 */
export const capitalizeWords = (str) => {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

/**
 * Validasi tahun lulus (YYYY-YYYY, tahun kedua harus = tahun pertama + 1).
 */
export const isValidTahunLulus = (tahun) => {
  if (!tahun || !TAHUN_REGEX.test(tahun)) return false;
  const [awal, akhir] = tahun.split("-").map(Number);
  return akhir === awal + 1;
};

/**
 * Validasi form upload satuan.
 */
export const validateIjazahSingleForm = (formData, file) => {
  const errors = {};

  if (!formData.nama || String(formData.nama).length > 50) {
    errors.nama = "Nama wajib diisi dan maksimal 50 karakter.";
  }
  if (!formData.nisn || !NISN_REGEX.test(String(formData.nisn || ""))) {
    errors.nisn = "NISN harus 10 digit angka.";
  }
  if (!formData.tempatLahir) {
    errors.tempatLahir = "Tempat lahir wajib diisi.";
  }
  if (!formData.tanggalLahir) {
    errors.tanggalLahir = "Tanggal lahir wajib diisi.";
  }
  if (!formData.kelas) {
    errors.kelas = "Kelas wajib dipilih.";
  }
  if (!formData.tahunLulus || !isValidTahunLulus(formData.tahunLulus)) {
    errors.tahunLulus =
      "Tahun Lulus harus format YYYY-YYYY (contoh: 2024-2025).";
  }
  if (!formData.noIjazah) {
    errors.noIjazah = "Nomor Ijazah wajib diisi.";
  }
  if (!formData.noKeputusan) {
    errors.noKeputusan = "Nomor Keputusan wajib diisi.";
  }

  if (!file) {
    errors.file = "File Ijazah (PDF) wajib diunggah.";
  } else if (file.type !== "application/pdf") {
    errors.file = "File harus berformat PDF.";
  } else if (file.size > MAX_FILE_SIZE) {
    errors.file = `Ukuran file maksimal ${MAX_FILE_SIZE / 1024 / 1024} MB.`;
  }

  return errors;
};

/**
 * Validasi form upload batch.
 */
export const validateIjazahBatchForm = (file) => {
  const errors = {};

  if (!file) {
    errors.file = "File Batch (ZIP) wajib diunggah.";
  } else if (
    file.type !== "application/zip" &&
    file.type !== "application/x-zip-compressed"
  ) {
    errors.file = "File harus berformat ZIP.";
  } else if (file.size > MAX_BATCH_FILE_SIZE) {
    errors.file = `Ukuran file maksimal ${
      MAX_BATCH_FILE_SIZE / 1024 / 1024
    } MB.`;
  }

  return errors;
};
