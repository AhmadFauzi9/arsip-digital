---
sidebar_position: 6
title: User Model
sidebar_label: users.go
---

# 👤 User Model

<Highlight>**File Path:** `backend/models/users.go`</Highlight>

## 📖 Pengantar: Identitas Tunggal

**User Model** adalah entitas paling mendasar dalam database Arsip Digital. Anda bisa membayangkannya sebagai **KTP (Kartu Tanda Penduduk)** dalam sistem ini.

Tidak peduli apakah seseorang itu adalah Kepala Sekolah, Guru, Staff Tata Usaha, atau Siswa, secara teknis mereka semua adalah **User**. Model ini menyimpan data autentikasi murni (Siapa yang boleh masuk), sedangkan data profil detail (Siapa nama lengkapnya, jabatannya, nilainya) disimpan di tabel terpisah yang "menempel" ke tabel ini.

Konsep ini disebut **Polymorphic Identity** (meski di sini kita menggunakan relasi _HasOne_ eksplisit). Keuntungannya:

1.  **Login Terpusat:** Satu pintu masuk untuk semua role.
2.  **Keamanan:** Password tersimpan di satu tempat yang terkunci rapat.
3.  **Integritas:** Jika akun User dihapus, data profil terkait otomatis ikut terhapus (_Cascading Delete_).

---

## 🧠 Struktur Relasi (ERD)

Diagram berikut menggambarkan bagaimana `User` bertindak sebagai _Parent Table_ yang memiliki relasi opsional (1-to-0/1) ke tabel profil spesifik.

```mermaid
erDiagram
    USERS ||--o| GURUS : "Has One (Optional)"
    USERS ||--o| SISWA : "Has One (Optional)"

    USERS {
        uint ID PK
        string Name "Unique (Username/NISN)"
        string Role "Penentu Arah (Switch)"
        string Password "Disembunyikan (JSON -)"
    }

    GURUS {
        uint UserID FK "OnDelete: CASCADE"
        string NIP
        string NamaLengkap
    }

    SISWA {
        uint UserID FK "OnDelete: CASCADE"
        string NISN
        string NamaLengkap
    }

```

---

## 📝 Penjelasan Field & Tag

Setiap baris dalam struct ini memiliki tujuan spesifik yang diatur melalui _Struct Tags_ (`gorm` dan `json`).

| Field        | Tipe Data | Tag GORM      | Fungsi & Logika                                                                                                                                         |
| ------------ | --------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gorm.Model` | Struct    | -             | **Otomatisasi.** Menyuntikkan field `ID`, `CreatedAt`, `UpdatedAt`, dan `DeletedAt` (Soft Delete).                                                      |
| `Name`       | String    | `uniqueIndex` | **Identifier Unik.** Mencegah dua user memiliki username/NISN yang sama.                                                                                |
| `Email`      | String    | -             | Opsional. Siswa mungkin tidak punya email, tapi Guru wajib punya untuk notifikasi (validasi di Controller).                                             |
| `Role`       | String    | -             | **Traffic Controller.** Menentukan apakah user diarahkan ke dashboard Admin, Guru, atau Siswa.                                                          |
| `Password`   | String    | `json:"-"`    | **Privasi Mutlak.** Tanda minus (`-`) berarti field ini **tidak akan pernah** dikirim ke Frontend saat response JSON, mencegah kebocoran hash password. |

---

## 🔬 Bedah Kode (Deep Dive)

Mari kita bedah bagian-bagian krusial dari kode ini, termasuk fungsi dari setiap tag yang digunakan.

### A. Relasi "Has One" yang Aman

GORM memungkinkan kita mendefinisikan relasi antar tabel langsung di level struct.

```go
// Pointer (*) menandakan relasi ini opsional (bisa null)
// Jika User adalah Siswa, maka field Guru akan nil, dan sebaliknya.
Guru  *Guru  `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" ...`
Siswa *Siswa `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" ...`
```

**Analisis Constraint:**

- `foreignKey:UserID`: Menunjuk field di tabel anak (`Guru` atau `Siswa`) yang menyimpan ID dari User ini.
- `OnDelete:CASCADE`: Ini fitur keamanan data yang kritis. Jika Anda menghapus User "Budi" dari tabel `users`, database akan **otomatis** memburu dan menghapus data profil Budi di tabel `gurus` atau `siswas`. Ini mencegah sampah data (_orphaned records_).

### B. Analisis Lengkap Tag GORM & JSON

Mari kita bedah tag-tag yang lebih spesifik yang mengatur perilaku model ini di database dan saat dikonversi ke JSON.

```go
type User struct {
    gorm.Model
    Name     string `gorm:"type:varchar(100);uniqueIndex" json:"name"`
    Email    string `gorm:"type:varchar(100)" json:"email"`
    Role     string `gorm:"type:varchar(50)" json:"role"`
    Password string `json:"-"`

    Guru  *Guru  `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"guru,omitempty"`
    Siswa *Siswa `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"siswa,omitempty"`
}
```

**Penjelasan Detail:**

- `gorm.Model`:

  - Ini bukan sebuah tag, melainkan sebuah _struct embedding_. Secara otomatis, ini akan menyuntikkan empat field ke dalam `User` struct: `ID` (PK), `CreatedAt`, `UpdatedAt`, dan `DeletedAt` (untuk _Soft Delete_). Ini adalah praktik standar untuk efisiensi.

- `gorm:"type:varchar(100);uniqueIndex"` (pada `Name`):

  - `type:varchar(100)`: Secara eksplisit mendefinisikan tipe kolom di database sebagai `VARCHAR` dengan panjang maksimal 100 karakter.
  - `uniqueIndex`: Membuat indeks unik di kolom ini, memastikan tidak ada dua User yang bisa memiliki `Name` (username/NISN) yang sama.

- `json:"-"` (pada `Password`):

  - Ini adalah aturan keamanan yang sangat penting. Tanda minus (`-`) memberi instruksi kepada _JSON marshaller_ untuk **selalu mengabaikan field ini** saat mengubah struct `User` menjadi JSON. Ini mencegah hash password bocor ke Frontend melalui API response.

- `*Guru` dan `*Siswa` (Tipe Pointer):

  - Tanda bintang (`*`) menandakan bahwa relasi ini bersifat **opsional**. Satu user bisa jadi adalah Guru, bisa jadi Siswa, atau bisa jadi bukan keduanya (misal: Admin). Jika seorang user adalah Siswa, maka field `Guru` akan bernilai `nil` (kosong), dan sebaliknya.

- `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;"`:

  - `foreignKey:UserID`: Memberitahu GORM untuk mencari relasi di tabel `Guru` atau `Siswa` dengan menggunakan kolom `UserID` sebagai penunjuknya.
  - `constraint:OnUpdate:CASCADE`: Jika `ID` dari User diubah, nilai `UserID` di tabel anak (`Guru`/`Siswa`) akan ikut diperbarui secara otomatis.
  - `constraint:OnDelete:CASCADE`: Jika User dihapus, data profil yang terkait di tabel anak (`Guru`/`Siswa`) akan ikut dihapus otomatis. Ini menjaga integritas data dan mencegah _orphaned records_.

- `json:"guru,omitempty"` dan `json:"siswa,omitempty"`:
  - `json:"guru"`: Mengubah nama field dari format Go (`Guru`, PascalCase) menjadi format JSON yang lebih umum (`guru`, snake_case).
  - `omitempty`: Singkatan dari "omit if empty". Artinya, **jangan sertakan field ini dalam output JSON jika nilainya kosong atau `nil`**. Ini membuat respons API lebih bersih. Jika seorang user adalah Siswa, respons JSON-nya akan mengandung `"siswa": {...}` dan **tidak akan mengandung** `"guru": null`.

---

## 💻 Kode Lengkap (`Full Code`)

Berikut adalah kode utuh dari file `backend/models/users.go`.

```go title="backend/models/users.go"
package models

import "gorm.io/gorm"

type User struct {
	gorm.Model
	Name     string `gorm:"type:varchar(100);uniqueIndex" json:"name"` // Username / NISN
	Email    string `gorm:"type:varchar(100)" json:"email"`            // Email (Boleh kosong untuk siswa)
	Role     string `gorm:"type:varchar(50)" json:"role"`              // superuser / admin / guru / siswa
	Password string `json:"-"`

	// Relasi (Opsional, untuk memudahkan query preload)
	Guru  *Guru  `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"guru,omitempty"`
	Siswa *Siswa `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"siswa,omitempty"`
}
```

---
