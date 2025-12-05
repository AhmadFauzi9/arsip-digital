package models

type OCRResult struct {
	// --- Data Identitas Utama ---
	JenjangPendidikan string `json:"jenjang_pendidikan"`
	NomorIjazah       string `json:"nomor_ijazah"`
	NamaSiswa         string `json:"nama_siswa"`
	NISN              string `json:"nisn"`

	// --- Data Kelahiran ---
	TempatLahir  string `json:"tempat_lahir"`
	TanggalLahir string `json:"tanggal_lahir"`

	// --- Data Administratif ---
	NomorKeputusan string `json:"nomor_keputusan"`
	TahunLulus     string `json:"tahun_lulus"`

	// --- Data Sekolah ---
	NamaSekolah string `json:"nama_sekolah"`
	NPSN        string `json:"npsn"`

	Kelas      string `json:"kelas"`
	Keterangan string `json:"keterangan"`

	// --- Metadata Sistem ---
	ConfidenceScore float64 `json:"confidence_score"`
	RawText         string  `json:"raw_text"`
}
