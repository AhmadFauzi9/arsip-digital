package models

type OCRResult struct {
	// --- Data Identitas Utama ---
	JenjangPendidikan string `json:"jenjang_pendidikan"` // "SMA", "MTS", "MA"
	NomorIjazah       string `json:"nomor_ijazah"`
	NamaSiswa         string `json:"nama_siswa"`
	NISN              string `json:"nisn"`

	// --- Data Kelahiran ---
	TempatLahir  string `json:"tempat_lahir"`
	TanggalLahir string `json:"tanggal_lahir"`

	// --- Data Administratif ---
	NomorKeputusan string `json:"nomor_keputusan"` // SK Kelulusan
	TahunLulus     string `json:"tahun_lulus"`     // Tahun Ajaran

	// --- Data Sekolah ---
	NamaSekolah string `json:"nama_sekolah"`
	NPSN        string `json:"npsn"`

	// --- Metadata Sistem ---
	ConfidenceScore float64 `json:"confidence_score"` // Keyakinan OCR (0.0 - 1.0)
	RawText         string  `json:"raw_text"`         // Untuk debugging
}
