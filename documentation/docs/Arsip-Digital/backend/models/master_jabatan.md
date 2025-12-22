---
sidebar_position: 9
title: Master Jabatan
sidebar_label: master_jabatan.go
---

# 🏷️ Master Jabatan

<Highlight color="#ffb700">**File Path:** `backend/models/master_jabatan.go`</Highlight>

> **🔗 Hubungan File:** Model ini berfungsi sebagai "Kamus Data" yang digunakan secara langsung oleh **[Guru Model](./guru.md)**. Pastikan Anda memahami model ini sebelum melihat struktur data Guru.

### 📖 Pengantar: Kamus Data Jabatan

**Master Jabatan** adalah tabel referensi (_Lookup Table_) yang berfungsi menstandarisasi nama-nama jabatan struktural di sekolah.

Tanpa tabel ini, penulisan jabatan pada profil guru rentan inkonsistensi (contoh: satu admin menulis "Waka Kurikulum", yang lain menulis "Wakil Kurikulum"). Dengan model ini, kita menstandarisasi opsi tersebut di satu tempat.

## ✨ Fitur Utama

1.  **Data Consistency:** Mencegah duplikasi atau variasi penulisan nama jabatan.
2.  **Unique Constraint:** Sistem database akan menolak jika admin mencoba membuat dua jabatan dengan nama yang persis sama.
3.  **Lightweight Reference:** Dioptimalkan untuk operasi _Read-Heavy_ (lebih sering dibaca daripada diubah).

---

## 🧠 Visualisasi Relasi (ERD)

Model ini berdiri sebagai entitas referensi yang menjadi target relasi dari tabel Guru.

```mermaid
erDiagram
    MASTER_JABATAN ||--|{ GURU_JABATANS : "Direferensikan Oleh"

    MASTER_JABATAN {
        uint ID PK
        string NamaJabatan "Unique"
    }
```

---

### 📝 Penjelasan Field

| Field         | Tipe Data | Tag GORM | Logika & Alasan Teknis                                                                                                                                                                           |
| ------------- | --------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NamaJabatan` | String    | `unique` | **Pencegah Duplikasi.** Tag `unique` adalah aturan keras di level database yang menjamin tidak ada dua baris data dengan nama jabatan yang sama persis (Case Sensitive tergantung collation DB). |

---

### 🔬 Bedah Kode (Deep Dive)

Kode ini sangat ringkas namun perannya krusial.

```go
type MasterJabatan struct {
    gorm.Model // Menyediakan ID, CreatedAt, UpdatedAt, DeletedAt

    // Tag 'unique' menjamin integritas data referensi.
    // Jika user menginput "Kepala Sekolah" padahal sudah ada, DB akan melempar error.
    NamaJabatan string `gorm:"type:varchar(150);unique" json:"nama_jabatan"`
}

```

---

### 💻 Kode Lengkap (`Full Code`)

```go title="backend/models/master_jabatan.go"
package models

import "gorm.io/gorm"

type MasterJabatan struct {
	gorm.Model
	NamaJabatan string `gorm:"type:varchar(150);unique" json:"nama_jabatan"`
	// Contoh isi: "Koordinator Media", "Humas", "Pembina Pramuka"
}
```

---
