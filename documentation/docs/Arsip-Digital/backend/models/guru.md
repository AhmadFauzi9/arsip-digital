---
sidebar_position: 8
title: Guru Model
sidebar_label: guru.go
---

# 👨‍🏫 Guru Model

<Highlight color="#ffb700">**File Path:** `backend/models/guru.go`</Highlight>

> **🔗 Hubungan File:** Model ini memiliki ketergantungan relasi _Many-to-Many_ terhadap **[Master Jabatan](./master_jabatan.md)**. Pastikan tabel master jabatan sudah terisi sebelum menginput data jabatan guru.

## 📖 Pengantar: Profil Profesional

Jika **User Model** adalah "KTP" (identitas login), maka **Guru Model** adalah "Dossier Kepegawaian" atau biodata lengkap seorang pengajar.

Model ini didesain untuk menangani kompleksitas peran seorang guru. Dalam dunia nyata, satu guru bisa memegang banyak jabatan sekaligus (misal: Guru Matematika merangkap Wakil Kepala Sekolah dan Pembina OSIS). Oleh karena itu, model ini tidak menyimpan jabatan sebagai teks biasa, melainkan terhubung ke **[Master Jabatan](./master_jabatan.md)**.

## ✨ Fitur Utama

1.  **Personal Data Centralization:** Menggabungkan data pribadi (Lahir, Gender) dengan data kedinasan (NIP, HP) dalam satu tabel.
2.  **Flexible Data Types:** Menggunakan tipe `String` untuk `NipNiy` dan `NoHp` guna menjaga format asli (seperti angka '0' di depan nomor HP) agar tidak terpotong oleh logika matematika integer.
3.  **Multi-Role Mechanism:** Mendukung satu guru memiliki banyak jabatan sekaligus melalui relasi _Many-to-Many_.

---

## 🧠 Visualisasi Relasi (ERD)

Diagram berikut menggambarkan posisi `Guru` yang menjembatani akun login dengan tabel referensi jabatan.

```mermaid
erDiagram
    USERS ||--|| GURUS : "Has One (Wajib)"
    GURUS }|--|{ MASTER_JABATAN : "Many to Many"
    GURUS ||--o| WALI_KELAS : "Has One (Opsional)"

    GURUS {
        uint ID PK
        uint UserID FK "Link ke Akun"
        string NamaLengkap
        string NipNiy "String (Format Aman)"
        string NoHp "String (081...)"
    }

    MASTER_JABATAN {
        uint ID PK
        string NamaJabatan
    }

    guru_jabatans {
        uint GuruID FK
        uint MasterJabatanID FK
    }
```

> **Info:** Tabel `guru_jabatans` (kotak paling bawah) dibuat otomatis oleh GORM sebagai jembatan penghubung (_Pivot Table_).

---

## 📚 Memahami Simbol PK & FK pada Diagram

Pada diagram ERD di atas, Anda akan menemukan singkatan **PK** dan **FK**. Ini adalah konsep fundamental dalam desain database yang menjaga integritas dan hubungan antar data.

Secara singkat:

- **PK = Primary Key (Kunci Utama)**
- **FK = Foreign Key (Kunci Asing)**

### 🔑 PK (Primary Key / Kunci Utama)

**Definisi:** PK adalah **identitas unik** untuk setiap baris data di dalam sebuah tabel. Tidak boleh ada dua baris yang memiliki PK yang sama.

**Analogi:** Anggaplah setiap tabel adalah sebuah lemari arsip. **PK** adalah **Nomor Induk Kependudukan (NIK)** atau nomor KTP setiap orang. NIK Anda unik dan hanya dimiliki oleh Anda seorang.

**Contoh pada Model Guru:**
Di tabel `GURUS`, field `ID` adalah **PK**. Artinya, setiap guru yang terdaftar akan memiliki `ID` yang unik (misal: Guru A punya ID 1, Guru B punya ID 2, dst). `ID` inilah yang digunakan sistem untuk merujuk pada guru tertentu tanpa kebingungan.

### 🔗 FK (Foreign Key / Kunci Asing)

**Definisi:** FK adalah sebuah kolom di satu tabel yang digunakan untuk **menghubungkan** ke **PK** di tabel lain. Ini adalah "jembatan" yang menciptakan relasi antar tabel.

**Analogi:** Lanjutkan analogi KTP. **FK** adalah **Nomor Kartu Keluarga (KK)** yang tercantum di KTP Anda. Nomor KK itu bukan identitas Anda pribadi, melainkan nomor yang menghubungkan Anda ke anggota keluarga lainnya (orang tua, saudara) di dalam satu database kependudukan.

**Contoh pada Model Guru:**
Di tabel `GURUS`, field `UserID` adalah **FK**.

- Tabel `USERS` menyimpan data login (misal: User dengan `ID` 5 adalah "budi.guru").
- Tabel `GURUS` menyimpan data profil guru.
- Untuk tahu profil guru mana yang milik "budi.guru", kita lihat di tabel `GURUS`, cari baris yang memiliki `UserID` bernilai **5**.

Jadi, `UserID` di tabel `GURUS` (sebagai **FK**) "menunjuk" ke `ID` di tabel `USERS` (sebagai **PK**).

| Istilah | Fungsi Utama                                                               | Contoh pada Model Guru                                |
| :------ | :------------------------------------------------------------------------- | :---------------------------------------------------- |
| **PK**  | Menjadi **identitas unik** di dalam tabelnya sendiri.                      | `ID` di tabel `GURUS`                                 |
| **FK**  | Menjadi **penunjuk ke identitas** (PK) di tabel lain untuk membuat relasi. | `UserID` di tabel `GURUS` yang menunjuk ke `USERS.ID` |

---

## 📝 Penjelasan Field & Strategi Data

| Field      | Tipe Data | Tag GORM      | Logika & Alasan Teknis                                                                             |
| ---------- | --------- | ------------- | -------------------------------------------------------------------------------------------------- |
| `UserID`   | uint      | `uniqueIndex` | **Kunci Asing.** Menghubungkan profil ini ke tabel `users`.                                        |
| `NipNiy`   | String    | `varchar(50)` | **Format Preservation.** String dipilih agar format spasi (contoh: `1990 01 1001`) tersimpan rapi. |
| `NoHp`     | String    | `varchar(20)` | **Leading Zero Safety.** Mencegah hilangnya angka '0' di depan nomor HP.                           |
| `Jabatans` | Slice     | `many2many`   | **Relasi Fleksibel.** Menghubungkan guru ke entitas **[Master Jabatan](./master_jabatan.md)**.     |

---

## 🔬 Bedah Kode (Deep Dive)

Mari kita bedah implementasi relasi dan tag-tag penting dalam kode ini secara lebih mendalam.

### A. Integrasi ke Akun Utama

```go
type Guru struct {
    gorm.Model
    // Menghubungkan ke User Model.
    // uniqueIndex memastikan 1 User = Max 1 Profil Guru.
    UserID uint `gorm:"not null;uniqueIndex" json:"user_id"`
```

### B. Relasi ke Master Jabatan

Ini adalah implementasi kode untuk hubungan yang disebutkan di awal dokumen.

```go
    // 'many2many:guru_jabatans' memberitahu GORM untuk membuat tabel pivot.
    // Field ini menampung array objek dari MasterJabatan.
    Jabatans []MasterJabatan `gorm:"many2many:guru_jabatans;" json:"jabatans"`
```

### C. Analisis Lengkap Tag GORM & JSON

Mari kita bedah tag-tag yang lebih spesifik yang mungkin belum kita bahas.

```go
    // Relasi balik ke Wali Kelas (Opsional, untuk mempermudah query)
    WaliKelas *WaliKelas `gorm:"foreignKey:GuruID" json:"wali_kelas,omitempty"`
```

**Penjelasan Detail:**

- `*WaliKelas` (Tipe Pointer):

  - Tanda bintang (`*`) menandakan bahwa relasi ini bersifat **opsional**. Tidak semua guru adalah wali kelas. Jika seorang guru bukan wali kelas, maka field `WaliKelas` akan bernilai `nil` (kosong). Ini adalah implementasi relasi **Has One (opsional)**.

- `gorm:"foreignKey:GuruID"`:

  - Tag ini secara eksplisit memberi tahu GORM cara menemukan data `WaliKelas` yang terkait.
  - **Logikanya:** "Cari di tabel `wali_kelas`, lalu temukan baris di mana kolom `GuruID`-nya sama dengan `ID` dari `Guru` ini."
  - Meskipun GORM bisa menebak berdasarkan konvensi nama, menuliskannya secara eksplisit membuat kode lebih mudah dibaca dan menghindari potensi kesalahan.

- `json:"wali_kelas,omitempty"`:
  - Tag ini memiliki dua bagian yang bekerja sama saat data dikonversi ke JSON untuk dikirim ke Frontend.
  - `json:"wali_kelas"`: Mengubah nama field dari format Go (`WaliKelas`, PascalCase) menjadi format JSON yang lebih umum (`wali_kelas`, snake_case).
  - `omitempty`: Ini adalah singkatan dari "omit if empty". Artinya, **jangan sertakan field ini dalam output JSON jika nilainya kosong atau `nil`**. Ini sangat berguna untuk membersihkan respons API. Jika guru bukan wali kelas, respons JSON tidak akan mengandung `"wali_kelas": null`, melainkan field `wali_kelas` akan tidak ada sama sekali.

**Contoh Tag Lain:**

- `gorm:"type:varchar(150)"` (pada `NamaLengkap`):
  - Secara eksplisit mendefinisikan tipe kolom di database sebagai `VARCHAR` dengan panjang maksimal 150 karakter. Ini memberikan kontrol penuh atas skema database.
- `gorm:"type:date"` (pada `TanggalLahir`):
  - Mendefinisikan kolom sebagai `DATE` (tanpa informasi waktu), yang lebih efisien daripada `DATETIME` jika kita hanya memerlukan tanggal.

---

## 💻 Kode Lengkap (`Full Code`)

```go title="backend/models/guru.go"
package models

import "gorm.io/gorm"

type Guru struct {
	gorm.Model
	UserID uint `gorm:"not null;uniqueIndex" json:"user_id"`

	NamaLengkap  string `gorm:"type:varchar(150)" json:"nama_lengkap"`
	TempatLahir  string `gorm:"type:varchar(100)" json:"tempat_lahir"`
	TanggalLahir string `gorm:"type:date" json:"tanggal_lahir"`
	JenisKelamin string `gorm:"type:varchar(10)" json:"jenis_kelamin"`

	// ✅ Sesuai Request: Data Personal Guru ditambahkan di sini
	// Agar Guru Mapel biasa (non-wali kelas) juga bisa punya NIP & No HP
	NipNiy string `gorm:"type:varchar(50)" json:"nip_niy"` // String agar bisa format spasi "1990... 1 001"
	NoHp   string `gorm:"type:varchar(20)" json:"no_hp"`   // String agar '0' di depan tidak hilang

	// Relasi Many-to-Many ke Jabatan
	Jabatans []MasterJabatan `gorm:"many2many:guru_jabatans;" json:"jabatans"`

	// Relasi balik ke Wali Kelas (Opsional, untuk mempermudah query)
	WaliKelas *WaliKelas `gorm:"foreignKey:GuruID" json:"wali_kelas,omitempty"`
}
```
