# Future Engineering Roadmap — 10 Fitur Pasca-Bugfix & Remediasi

**Dokumentasi:** `docs/project-map/15-future-roadmap.md`  
**Fase Audit:** Batch 18 — Post-Remediation 92.8% Completion  
**Tanggal Formalisasi:** 2026-09-24  
**Otoritas:** Instruksi & Arah Produk Project Owner  
**Status:** DRAFT RESMI ROADMAP FITUR BARU (Menunggu Penjadwalan Implementasi)  

---

## 1. Pendahuluan & Latar Belakang

Setelah penyelesaian seluruh siklus bugfix dan mitigasi hutang teknis pada Batch 1 hingga Batch 8 (mencapai **92.8%** remediated tanpa penghapusan backup dan tanpa resiko downtime database), sistem **Arsip Digital** telah mencapai stabilitas arsitektural yang tinggi:
- BFF proxy peninggalan telah bersih dan seluruh rute terpusat langsung ke backend Go Gin (`:8084`).
- Penanganan konkurensi OCR dan file upload telah diproteksi semafor terbatas (*bounded semaphore*), panic recovery, dan deteksi batch menggantung (*dangling recovery*).
- Anti-orphan transaction rollback aktif pada seluruh operasi file Dropbox/cloud.
- Seluruh endpoint tabel dan query database telah terlindungi paginasi anti-OOM (*max cap 100*) dan export browser terlindung batas aman (*guard 5k*).

Dokumen ini mendefinisikan secara komprehensif **10 Fitur Masa Depan** yang dirumuskan dari visi Project Owner untuk memperluas Arsip Digital dari sekadar platform arsip kelulusan menjadi **Sistem Informasi Manajemen Arsip & Administrasi Sekolah/Madrasah Terpadu**.

---

## 2. Matriks Prioritas 10 Fitur

| No | Nama Fitur | Kategori | Tingkat Kesulitan | Prioritas Implementasi | Target Pengguna |
|:--:|---|---|:---:|:---:|---|
| **01** | **Permission Granular per Guru** | Security / RBAC | Medium | **P1 (Tinggi)** | Guru Mapel, Wali Kelas, Koordinator |
| **02** | **Backend Streaming Export Excelize** | Performance / Core | Medium | **P1 (Tinggi)** | Tata Usaha, Administrator |
| **03** | **Master Jabatan Template & Management** | Master Data | Low | **P2 (Sedang)** | Administrator |
| **04** | **Modul Penelusuran & Arsip Alumni** | Kesiswaan / Arsip | Medium | **P2 (Sedang)** | Alumni, TU, Administrator |
| **05** | **Modul Raport MID (Tengah Semester)** | Akademik | High | **P3 (Tengah)** | Wali Kelas, Kurikulum |
| **06** | **Modul Buku Induk Guru (Kepegawaian)** | Kepegawaian (SIMPEG) | High | **P3 (Tengah)** | Tata Usaha, Kepala Sekolah |
| **07** | **Modul Buku Induk Siswa Digital** | Kesiswaan / Master | High | **P2 (Sedang)** | Tata Usaha, Wali Kelas |
| **08** | **Modul Arsip Raport Semester** | Arsip Akademik | Medium | **P3 (Tengah)** | Wali Kelas, Kurikulum |
| **09** | **Modul Surat Menyurat & Persuratan TU** | Tata Usaha / Kesekretariatan | High | **P3 (Tengah)** | Staff Tata Usaha, Kepala Madrasah |
| **10** | **UI Redesign & Modern Design System** | Frontend / UX | High | **P4 (Lanjutan)** | Seluruh Pengguna Sistem |

---

## 3. Rincian Teknis & Spesifikasi 10 Fitur

### Fitur 01 — Permission Granular per Guru (RBAC Halus)
* **Latar Belakang:**  
  Saat ini sistem membedakan pengguna berdasarkan `role` (`admin`, `guru`, `superuser`). Namun penugasan guru sangat spesifik (guru mata pelajaran tertentu, wali kelas tertentu, atau koordinator bidang). Dibutuhkan kontrol akses granular sehingga guru hanya dapat mengunggah dan melihat berkas siswa di kelas bimbingannya.
* **Spesifikasi Teknis:**
  * Penambahan tabel pivot relasional `user_permissions` dan `guru_assignments` (Guru $\leftrightarrow$ Kelas $\leftrightarrow$ Tahun Ajaran).
  * Middleware Go Gin `RequireScope("berkas_siswa.write", "kelas_assigned")` yang memvalidasi token JWT claims terhadap kepemilikan kelas.
  * UI frontend mengunci navigasi tingkat kelas sesuai penugasan guru yang login.

---

### Fitur 02 — Backend Streaming Export XLSX via Excelize
* **Latar Belakang:**  
  Mitigasi Batch 8 telah memasang batas aman 5.000 baris di client-side (SheetJS) untuk mencegah tab browser hang atau crash OOM. Untuk mengekspor data berskala besar (>10.000 s.d. 100.000 baris data arsip), ekspor harus diproses di sisi backend menggunakan library Go `excelize/v2` via HTTP chunked transfer streaming.
* **Spesifikasi Teknis:**
  * Instalasi library Go: `go get github.com/xuri/excelize/v2`.
  * Endpoint baru: `GET /api/ijazah/export/excel`, `GET /api/skl/export/excel`, `GET /api/berkas_siswa/export/excel`.
  * Menggunakan `excelize.NewStreamWriter()` untuk menulis baris data secara bertahap langsung ke `gin.Context.Writer` tanpa memuat seluruh file ke RAM server.
  * Header HTTP: `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` dengan `Content-Disposition: attachment; filename="arsip_ijazah_full.xlsx"`.

---

### Fitur 03 — Master Jabatan Template & Management
* **Latar Belakang:**  
  Batch 7 telah membangun endpoint `GET /api/master/jabatan` dengan auto-seed 7 jabatan standar. Fitur ini akan melengkapi manajemen jabatan secara penuh agar admin madrasah dapat menambah, mengedit, atau menghapus jabatan sesuai struktur organisasi sekolah (misal: "Pembina OSIS", "Kepala Perpustakaan", "Bendahara BOS").
* **Spesifikasi Teknis:**
  * CRUD API: `POST /api/master/jabatan`, `PUT /api/master/jabatan/:id`, `DELETE /api/master/jabatan/:id`.
  * Halaman antarmuka manajemen di menu **Settings $\rightarrow$ Master Jabatan**.
  * Kemampuan import dan export template penugasan jabatan dalam format CSV/Excel.

---

### Fitur 04 — Modul Penelusuran & Arsip Alumni
* **Latar Belakang:**  
  Setelah siswa lulus dan menerima Ijazah/SKL, data mereka perlu dikelompokkan ke dalam direktori khusus Alumni untuk kebutuhan akreditasi, pelacakan lulusan (*tracer study*), verifikasi keabsahan ijazah, dan legalisir digital.
* **Spesifikasi Teknis:**
  * Endpoint: `GET /api/alumni/list`, `GET /api/alumni/:id`, `PUT /api/alumni/:id/status`.
  * Pelacakan status alumni: Melanjutkan Studi (SMA/SMK/MA/PTN), Bekerja, Wirausaha, atau Belum Bekerja.
  * Fitur pencetakan Surat Keterangan Pernah Sekolah dan verifikasi legalisir berbasis QR Code unik yang terhubung ke dokumen arsip Dropbox.

---

### Fitur 05 — Modul Raport MID (Penilaian Tengah Semester)
* **Latar Belakang:**  
  Pengarsipan hasil penilaian formatif tengah semester (PTS / STS / MID) sering kali tercecer di file spreadsheet guru masing-masing. Diperlukan modul terpusat untuk menyimpan berkas PDF raport MID atau nilai rekapitulasi.
* **Spesifikasi Teknis:**
  * Tabel database: `arsip_raport_mids` (SiswaID, Kelas, Semester, TahunAjaran, LinkDrive, DriveFileID, NilaiSummary JSON).
  * Upload satuan dan batch ZIP per kelas untuk raport MID yang telah digenerate aplikasi e-raport.
  * Filter pencarian cepat berdasarkan NISN dan Tahun Pelajaran.

---

### Fitur 06 — Modul Buku Induk Guru (SIMPEG Kepegawaian)
* **Latar Belakang:**  
  Administrasi madrasah memerlukan pencatatan riwayat hidup dan arsip berkas kepegawaian tenaga pendidik dan kependidikan (SK Pengangkatan, Ijazah Terakhir, Sertifikat Pendidik, Riwayat Kepangkatan/Golongan).
* **Spesifikasi Teknis:**
  * Perluasan model `models.Guru`: NIP/NUPTK/NPK, Golongan/Ruang, Pendidikan Terakhir, Prodi, Tanggal Mulai Tugas (TMT), Status Kepegawaian (PNS / PPPK / GTT).
  * Tab penyimpanan berkas pribadi guru di folder cloud `/Berkas Guru/:nama_guru`.
  * Halaman profil detail guru dengan tab dokumen terpisah.

---

### Fitur 07 — Modul Buku Induk Siswa Digital
* **Latar Belakang:**  
  Buku Induk Siswa merupakan dokumen fisik wajib berukuran besar di madrasah yang rentan rusak atau terbakar. Digitalisasi buku induk memungkinkan seluruh histori siswa sejak diterima sampai tamat tercatat aman secara digital.
* **Spesifikasi Teknis:**
  * Tabel database: `buku_induk_siswas` menyimpan identitas komprehensif: Nomor Induk (No. Induk Lokal), NISN, NIK, Tempat/Tgl Lahir, Agama, Alamat Lengkap, Data Orang Tua/Wali (Nama, NIK, Pendidikan, Pekerjaan, Penghasilan), Asal Sekolah/Madrasah, Riwayat Penyakit, serta Catatan Prestasi.
  * Fitur Cetak Lembar Buku Induk standar format resmi Dinas/Kemenag (PDF layout ukuran F4/Folio).

---

### Fitur 08 — Modul Arsip Raport Semester
* **Latar Belakang:**  
  Berbeda dari raport MID, raport akhir semester (Ganjil & Genap) memuat status Kenaikan Kelas atau Kelulusan yang memiliki masa retensi panjang.
* **Spesifikasi Teknis:**
  * Integrasi dengan struktur folder Dropbox: `/Arsip Raport/:tahun_ajaran/Kelas :kelas/`.
  * Penyimpanan file PDF raport kumulatif per tahun ajaran.
  * Validasi hash dokumen untuk menjamin lembar raport tidak dimanipulasi setelah diarsipkan.

---

### Fitur 09 — Modul Surat Menyurat & Persuratan Tata Usaha
* **Latar Belakang:**  
  Aktivitas operasional TU madrasah berpusat pada persuratan (surat permohonan, surat tugas, surat keterangan siswa, surat mutasi siswa). Integrasi persuratan dengan arsip digital mempermudah verifikasi siswa terkait surat yang diterbitkan.
* **Spesifikasi Teknis:**
  * Penomoran surat otomatis dengan format dinamis (contoh: `MTs.A/PP.00.5/{nomor}/{bulan-romawi}/{tahun}`).
  * Manajemen Surat Masuk (pencatatan nomor surat luar, asal surat, perihal, lampiran scan PDF, dan disposisi pimpinan).
  * Manajemen Surat Keluar (drafting, persetujuan pimpinan, pencetakan barcode/stempel digital, dan arsip file final).
  * Generator otomatis Surat Keterangan Masih Aktif Siswa dan Surat Keterangan Pindah/Mutasi.

---

### Fitur 10 — UI Redesign & Modernisasi Design System
* **Latar Belakang:**  
  Antarmuka pengguna saat ini telah berfungsi dengan baik namun masih menggunakan perpaduan gaya CSS manual dan komponen terpisah. Diperlukan konsolidasi antarmuka modern yang nyaman bagi staf TU dan guru madrasah.
* **Spesifikasi Teknis:**
  * Standarisasi Design Token (Color Palette, Typography, Spacing) berbasis Tailwind CSS & Shadcn/UI primitives.
  * Dukungan tema ganda: Light Mode (default bersih untuk lingkungan kantor) dan Dark Mode (kenyamanan kerja malam).
  * Komponen tabel canggih dengan *Virtual Scrolling* untuk rendering ribuan baris dengan performa 60 FPS tanpa jeda.
  * Desain responsif penuh yang ramah digunakan melalui tablet dan smartphone untuk monitoring pimpinan/kepala madrasah.

---

## 4. Rencana Tahapan Rilis (Phased Implementation Schedule)

```mermaid
gantt
    title Roadmap Pengembangan 10 Fitur Arsip Digital
    dateFormat  YYYY-MM-DD
    section Fase 1 (Fondasi & RBAC)
    Permission Granular per Guru         :a1, 2026-10-01, 21d
    Backend Streaming Export Excelize    :a2, after a1, 14d
    Master Jabatan Template Management   :a3, after a2, 10d
    section Fase 2 (Kesiswaan & SIMPEG)
    Buku Induk Siswa Digital            :b1, 2026-11-15, 28d
    Buku Induk Guru (SIMPEG)            :b2, after b1, 21d
    Modul Alumni & Penelusuran Lulusan   :b3, after b2, 21d
    section Fase 3 (Akademik & TU)
    Modul Raport MID                    :c1, 2027-01-10, 21d
    Modul Arsip Raport Semester         :c2, after c1, 21d
    Modul Persuratan Tata Usaha         :c3, after c2, 28d
    section Fase 4 (Modernisasi UI)
    UI Redesign & Modern Design System  :d1, 2027-03-15, 30d
```

---

## 5. Hubungan dengan Remediasi Hutang Teknis

Penerapan 10 fitur di atas dirancang untuk berdiri di atas fondasi kode yang telah bersih dari hutang teknis Batch 1–8:
1. **TD-019 (Export OOM):** Diperbaiki permanen pada level arsitektur di Fitur 02 (*Backend Streaming Excelize*).
2. **TD-021 (Pagination Limit):** Menjadi standar baku (*strict rule*) untuk API seluruh modul baru (Fitur 04 s.d. 09).
3. **TD-016 & TD-017 (Database Schema Drift):** Keputusan normalisasi skema DDL fisik MySQL akan dieksekusi bersamaan dengan migrasi tabel Buku Induk Siswa (Fitur 07) untuk meminimalkan jadwal pemeliharaan (*maintenance window*).

Dokumen ini menjadi acuan resmi pengembangan produk untuk siklus rilis berikutnya.
