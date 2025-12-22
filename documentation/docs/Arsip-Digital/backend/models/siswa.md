---
sidebar_position: 7
title: "Model Data Siswa: Struktur Dasar Identitas Peserta Didik"
sidebar_label: siswa.go
---

# 🗃️ Model Data Siswa: Struktur Dasar Identitas Peserta Didik

<Highlight>**File Path:** `backend/models/siswa.go`</Highlight>

Dokumen ini mendefinisikan _blueprint_ atau struktur data untuk entitas **Siswa** dalam sistem Arsip Digital. Bayangkan file ini sebagai blangko pendaftaran siswa yang telah distandarisasi dalam bentuk kode. Setiap kali sistem perlu menyimpan atau mengakses informasi seorang siswa, ia akan menggunakan struktur ini untuk memastikan data yang disimpan konsisten dan valid.

Model ini bertindak sebagai perantara antara aplikasi Go kita dan tabel `siswas` di dalam database. Dengan menggunakan library GORM, kita bisa menerjemahkan struktur Go ini menjadi skema tabel database secara otomatis.

## ✨ Fitur Utama

- **Identifikasi Unik:** Model ini memiliki beberapa lapis identifikasi unik, yaitu `ID` internal (dari GORM), `NISN` (Nomor Induk Siswa Nasional), dan `UserID` yang terhubung ke akun pengguna.
- **Integrasi dengan Pengguna (`User`):** Setiap data siswa secara langsung terhubung ke satu akun pengguna melalui field `UserID`, memastikan setiap siswa memiliki representasi unik dalam sistem login.
- **Struktur Data Terstandarisasi:** Setiap field didefinisikan dengan tipe data dan batasan yang jelas (seperti panjang maksimal dan keharusan untuk diisi) yang akan diterapkan di level database.
- **Serialisasi JSON Otomatis:** Model ini siap digunakan untuk _API_, karena setiap field telah diatur bagaimana formatnya saat dikonversi menjadi JSON.

## 📚 Memahami Simbol PK & FK

Sebelum kita bedah lebih dalam, penting untuk memahami dua konsep fundamental dalam basis data relasional:

- **Primary Key (PK):** Ini adalah **Nomor Induk Kependudukan (NIK)** untuk setiap baris data dalam sebuah tabel. PK harus unik dan tidak boleh kosong, menjamin setiap entitas dapat diidentifikasi secara tunggal. Pada model `Siswa`, PK-nya adalah field `ID` yang disediakan otomatis oleh `gorm.Model`.
- **Foreign Key (FK):** Ini adalah seperti **Nomor Kartu Keluarga (No. KK)** yang menghubungkan satu individu (dalam tabel `siswas`) kepada sebuah keluarga (dalam tabel `users`). FK adalah sebuah field dalam sebuah tabel yang merujuk pada Primary Key dari tabel lain. Pada model `Siswa`, field `UserID` adalah FK yang menghubungkan seorang siswa ke pengguna yang bersangkutan di tabel `users`.

## 🧩 Diagram Relasi Database (ERD)

Untuk memvisualisasikan hubungan antara siswa dan pengguna, kita dapat menggunakan diagram ERD berikut. Diagram ini menunjukkan bahwa satu `User` dapat memiliki (atau terkait dengan) satu data `Siswa`.

```mermaid
erDiagram
    USERS ||--|| SISWAS : "memiliki"
    USERS {
        int id PK
        string username
        string password
    }
    SISWAS {
        int id PK
        int user_id FK
        string nisn
        string nama_lengkap
    }
```

## 🔍 Bedah Kode & Analisis Tag

Mari kita bedah potongan kode per bagian untuk memahami fungsi dan tujuan dari setiap barisnya.

### 1. Deklarasi Package dan Import

```go
package models

import "gorm.io/gorm"
```

- `package models`: Baris ini menyatakan bahwa file ini berada dalam package `models`. Dalam Go, package digunakan untuk mengelompokkan kode yang memiliki fungsionalitas terkait. Semua model data kita akan berada di sini.
- `import "gorm.io/gorm"`: Ini adalah perintah untuk mengimpor library GORM, sebuah ORM (Object-Relational Mapping) populer di Go. GORM memungkinkan kita untuk berinteraksi dengan database menggunakan objek dan struktur Go, tanpa perlu menulis query SQL mentah.

### 2. Definisi Struct `Siswa`

```go
type Siswa struct {
	gorm.Model
	// ... field lainnya
}
```

- `type Siswa struct { ... }`: Ini adalah deklarasi _struct_ di Go. Struct adalah kumpulan field-field yang memiliki tipe data tertentu. Di sini, kita mendefinisikan bahwa sebuah `Siswa` memiliki beberapa properti.
- `gorm.Model`: Ini adalah "blok bangunan" dasar yang disediakan oleh GORM. Dengan menyertakannya, struct `Siswa` secara otomatis akan mewarisi beberapa field:
  - `ID` (uint): Primary Key unik untuk setiap siswa.
  - `CreatedAt` (time.Time): Stempel waktu kapan record dibuat.
  - `UpdatedAt` (time.Time): Stempel waktu kapan record terakhir kali diperbarui.
  - `DeletedAt` (gorm.DeletedAt): Untuk _soft delete_. Record tidak benar-benar dihapus, hanya ditandai sebagai dihapus.

### 3. Analisis Field-field dan Tag-nya

Setiap field memiliki _tag_ yang berfungsi sebagai instruksi tambahan untuk GORM (saat berinteraksi dengan database) dan untuk _encoding_ JSON (saat mengirim data ke _frontend_).

```go
UserID       uint   `gorm:"not null;uniqueIndex" json:"user_id"`
```

- **Logika:** Field ini adalah jembatan penghubung ke tabel `users`. Setiap siswa wajib terkait dengan satu pengguna.
- `UserID uint`: Tipe datanya adalah `uint` (unsigned integer), cocok untuk menyimpan ID.
- `gorm:"not null;uniqueIndex"`:
  - `not null`: Field ini wajib diisi. Seorang siswa tidak bisa ada tanpa pengguna.
  - `uniqueIndex`: Membuat indeks unik pada kolom ini di database. Ini memastikan bahwa satu `UserID` tidak bisa dimiliki oleh lebih dari satu siswa, menciptakan hubungan satu-satu (one-to-one) antara `User` dan `Siswa`.
- `json:"user_id"`: Saat struct ini dikonversi ke JSON (misalnya untuk dikirim ke API), nama field ini akan menjadi `user_id` (menggunakan _snake_case_), bukan `UserID` (_camelCase_).

```go
NISN         string `gorm:"type:varchar(20);uniqueIndex" json:"nisn"`
```

- **Logika:** Menyimpan Nomor Induk Siswa Nasional, yang harus unik secara nasional.
- `NISN string`: Tipe datanya adalah `string` karena NISN bisa memiliki angka nol di depannya.
- `gorm:"type:varchar(20);uniqueIndex"`:
  - `type:varchar(20)`: Menentukan tipe data di database adalah `VARCHAR` dengan panjang maksimal 20 karakter. Ini lebih efisien daripada `TEXT` untuk string dengan panjang terbatas dan pasti.
  - `uniqueIndex`: Membuat indeks unik untuk memastikan tidak ada dua siswa dengan NISN yang sama.
- `json:"nisn"`: Nama field di JSON adalah `nisn`.

```go
Induk        string `gorm:"type:varchar(20)" json:"induk"`
```

- **Logika:** Menyimpan nomor induk sekolah, yang mungkin unik hanya di lingkup sekolah tersebut.
- `gorm:"type:varchar(20)"`: Menggunakan `VARCHAR` dengan panjang 20 karakter. Tidak ada `uniqueIndex` karena nomor induk sekolah bisa saja sama antar sekolah.
- `json:"induk"`: Nama field di JSON adalah `induk`.

```go
NamaLengkap  string `gorm:"type:varchar(150)" json:"nama_lengkap"` // Sesuai Ijazah
```

- **Logika:** Menyimpan nama lengkap siswa. Panjang 150 karakter dipilih agar cukup untuk menampung nama yang panjang, termasuk nama suku tertentu.
- `gorm:"type:varchar(150)"`: Tipe `VARCHAR` dengan panjang maksimal 150 karakter.
- `json:"nama_lengkap"`: Nama field di JSON adalah `nama_lengkap`.

```go
TempatLahir  string `gorm:"type:varchar(100)" json:"tempat_lahir"`
TanggalLahir string `gorm:"type:date" json:"tanggal_lahir"`
JenisKelamin string `gorm:"type:varchar(10)" json:"jenis_kelamin"`
```

- **Logika:** Field-field ini menyimpan data demografi dasar siswa.
- `TempatLahir`: `VARCHAR(100)` cukup untuk nama kota/kabupaten.
- `TanggalLahir`: `type:date` adalah tipe data spesifik di database yang hanya menyimpan informasi tanggal (tahun, bulan, hari) tanpa waktu. Ini sangat efisien dan akurat untuk data lahir.
- `JenisKelamin`: `VARCHAR(10)` bisa menampung nilai seperti "Laki-Laki" atau "Perempuan".

## 📄 Kode Lengkap (Full Code)

Berikut adalah kode sumber lengkap dari file `backend/models/siswa.go` tanpa ada bagian yang terkurang.

```go
// FILE: backend/models/siswa.go
package models

import "gorm.io/gorm"

type Siswa struct {
	gorm.Model
	UserID       uint   `gorm:"not null;uniqueIndex" json:"user_id"`
	NISN         string `gorm:"type:varchar(20);uniqueIndex" json:"nisn"`
	Induk        string `gorm:"type:varchar(20)" json:"induk"`
	NamaLengkap  string `gorm:"type:varchar(150)" json:"nama_lengkap"` // Sesuai Ijazah
	TempatLahir  string `gorm:"type:varchar(100)" json:"tempat_lahir"`
	TanggalLahir string `gorm:"type:date" json:"tanggal_lahir"`
	JenisKelamin string `gorm:"type:varchar(10)" json:"jenis_kelamin"`
}
```

---

```

```
