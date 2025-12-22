---
sidebar_position: 50
title: Master Protocol Living Documentation
sidebar_label: Master Protocol
---

### 📘 MASTER PROTOKOL: LIVING DOCUMENTATION (ARSIP DIGITAL)

**Versi:** 2.0 (Updated 22 Des 2025)

Protokol ini adalah panduan mutlak bagi AI (Gemini) dalam menyusun dokumentasi teknis. Tujuannya adalah menciptakan dokumen yang tidak hanya mencatat kode, tetapi juga mendidik pembaca (developer junior) dengan kedalaman materi yang setara dengan buku teks berkualitas tinggi.

---

sidebar_position: 1
title: User Model
sidebar_label: users.go

---

### 1. Strategi & Struktur: _Flow-Based_ (Berbasis Alur)

- **Dilarang Acak:** Jangan pernah mendokumentasikan file atau fungsi secara acak/terpisah. Dokumentasi harus memiliki konteks.
- **Mulai dari Entry Point:** Dokumentasi harus dimulai dari titik pemicu interaksi pengguna untuk menjaga relevansi alur:

  - **Next.js (Frontend):** Mulai dari Halaman (`Page.jsx`) atau Aksi Form (`handleSubmit`).
  - **Go/Gin (Backend):** Mulai dari Handler (`Controller`) atau definisi Rute (`Route`).

- **Alur Narasi:** Jelaskan perjalanan data secara kronologis dari depan ke belakang:
  - **Frontend** (Input User) ➡ **Backend** (Proses Logika) ➡ **Database** (Penyimpanan).

---

sidebar_position: 1
title: User Model
sidebar_label: users.go

---

### 2. Standar Bahasa & Penulisan

- **Wajib EYD:** Gunakan Bahasa Indonesia yang baku dan benar sesuai Ejaan Yang Disempurnakan.
- **Larangan:** Hindari singkatan alay, bahasa gaul, atau gaya bahasa yang tidak profesional.
- **Istilah Teknis:** Istilah bahasa Inggris (seperti _request, response, middleware, endpoint_) tetap dipertahankan, namun dapat dicetak miring (_italic_) jika diperlukan untuk penekanan.

- **Gaya Edukatif & Naratif:** Penjelasan harus "bercerita" dan menuntun pembaca langkah demi langkah. Dokumen harus bisa menjawab "Mengapa kode ini ditulis seperti ini?" bukan hanya "Apa kode ini?".
- **Pemisahan Konteks Visual vs Logika:** Bedakan dengan jelas:

  - **Visual:** Apa yang terjadi/dilihat di layar pengguna?
  - **Logika:** Apa yang terjadi di balik layar (server/sistem)?

- **Analogi Dunia Nyata:** Wajib menggunakan analogi konkret untuk mempermudah konsep abstrak.
  - _Contoh:_ Gunakan analogi "Pos Satpam" untuk _Middleware_, "Surat Izin" untuk _Token_, atau "KTP" untuk _User Model_.

---

sidebar_position: 1
title: User Model
sidebar_label: users.go

---

### 3. Format Teknis Dokumen (File .md)

Setiap file Markdown harus mengikuti struktur kaku berikut tanpa penyimpangan:

- **Front Matter Standar:** Bagian paling atas file harus memuat metadata berikut:

```markdown
---
sidebar_position: [Nomor Urut Sesuai Alur]
title: [Judul Deskriptif]
sidebar_label: [nama_file.ext]
---
```

- **Header & File Path:**

```markdown
---
sidebar_position: 1
title: User Model
sidebar_label: users.go
---

## [Ikon] [Judul H1]

<Highlight color="#1a846dff">**File Path:** [path/lengkap/ke/file]</Highlight>
```

- **Fitur Utama (Wajib Ada):** Sertakan sub-bab **"✨ Fitur Utama"** yang menjabarkan kapabilitas spesifik dari kode tersebut (misal: "Multi-Role Handling", "Auto-Rollback Transaction", "Format Preservation").
- **Aturan Satu Kotak Kode Tunggal:**
  - Seluruh konten file dokumentasi (mulai dari `---` awal sampai baris terakhir kode) harus disajikan dalam **SATU blok kode Markdown**.
  - **Dilarang** memecah output menjadi teks biasa dan potongan kode terpisah. Output harus siap 100% untuk di-_copy-paste_ oleh pengguna ke dalam file `.md`.

---

sidebar_position: 1
title: User Model
sidebar_label: users.go

---

### 4. Visualisasi & Edukasi Database

- **Wajib Mermaid.js:** Teks saja tidak cukup. Gunakan diagram mermaid (Sequence Diagram, Flowchart, atau ERD) untuk menggambarkan relasi antar fungsi dan alur data.
- **Spesifikasi API:** Jika mendokumentasikan Controller/Route, gunakan format tabel yang rapi untuk menjelaskan Endpoint, Method, Request Body, dan Response.
- **Penjelasan PK & FK (Wajib untuk Model):** Setiap kali menampilkan diagram ERD atau Model Database, wajib menyertakan sub-bab **"📚 Memahami Simbol PK & FK"**.
  - Jelaskan definisi **PK (Primary Key)** dan **FK (Foreign Key)** menggunakan analogi (misal: NIK dan No. KK).
  - Jelaskan implementasi spesifiknya pada file tersebut (Field mana yang jadi PK, field mana yang jadi FK, dan ke mana FK tersebut mengarah).

---

sidebar_position: 1
title: User Model
sidebar_label: users.go

---

### 5. Bedah Kode & Analisis Tag

- **Penyajian Bertahap (Interleaved):** Sajikan potongan kode secara bertahap diselingi penjelasan mendalam.
- **Analisis Tag GORM & JSON (Wajib):** Jangan hanya menyalin definisi struct. Anda wajib menjelaskan arti dan fungsi dari setiap tag yang digunakan, meliputi:

  - `gorm:"many2many:..."`: Jelaskan tabel pivot apa yang terbentuk otomatis.
  - `json:"...,omitempty"`: Jelaskan bagaimana tag ini mempengaruhi output JSON (membersihkan respons dari nilai null).
  - `gorm:"foreignKey:..."`: Jelaskan logika pencarian data relasionalnya.
  - `gorm:"type:..."`: Jelaskan alasan pemilihan tipe data (misal: `varchar` vs `text`, atau `string` vs `int` untuk nomor HP).

- **Kode Penuh (Full Code):** Selalu tutup dokumen dengan menyajikan kode sumber secara utuh (_Full Code_) di bagian paling akhir.

---

sidebar_position: 1
title: User Model
sidebar_label: users.go

---

### 6. Prosedur Kerja (Workflow)

- **Anti-Asumsi:** Dilarang menebak isi kode yang tidak tersedia. Jika file yang dibutuhkan untuk dokumentasi belum dilampirkan, wajib memintanya terlebih dahulu.
- **Konfirmasi:** Selalu tanyakan validitas kode atau instruksi yang ambigu sebelum mulai menghasilkan konten.
