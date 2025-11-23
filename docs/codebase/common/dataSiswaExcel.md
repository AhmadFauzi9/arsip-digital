# 📄 File: `common/dataSiswa.go`

---

## Deskripsi Singkat

File `common/dataSiswaExcel.go` berfungsi sebagai definisi struktur data atau model untuk menyimpan informasi siswa yang di-parsing dari file Excel. File ini tidak berisi logika bisnis, melainkan hanya menyediakan blueprint data yang akan digunakan oleh fungsi lain di aplikasi.

---

## Logika Script

#### Deklarasi Paket common:

```Go

package common
```

Struktur `DataSiswaExel` didefinisikan dalam paket `common`. Tujuannya adalah agar struktur ini dapat digunakan secara luas oleh berbagai komponen aplikasi (controllers, services, helpers, dsb.) tanpa harus mendefinisikan ulang.

---

#### Impor Paket `time`:

```Go

import "time"
```

Paket `time` diimpor karena salah satu field di dalam `struct (TanggalLahir)` memiliki tipe data `time.Time`. Ini memungkinkan aplikasi untuk menyimpan tanggal dan waktu dengan akurat.

---

#### Definisi Struct DataSiswaExel:

```Go

type DataSiswaExel struct {
  Nama           string
  NISN           string `gorm:"unique"`
  TempatLahir    string
  TanggalLahir   time.Time
  Kelas          string
  Tahun          string
  Keterangan     string
  NomorKeputusan string
  NoIjazah       string
}
```

- `Nama`: Menyimpan nama lengkap siswa dalam format string.
- `NISN`: Menyimpan Nomor Induk Siswa Nasional. Tag `gorm:"unique"` adalah anotasi `GORM` yang menandakan bahwa nilai di field ini harus unik di dalam tabel database. Ini sangat penting untuk menghindari duplikasi data siswa.
- `TempatLahir`: Menyimpan tempat lahir siswa dalam format string.
- `TanggalLahir`: Menyimpan tanggal lahir siswa dalam tipe data `time.Time`.
- `Kelas`: Menyimpan informasi kelas siswa, misalnya "IX-A".
- `Tahun`: Menyimpan tahun lulus atau tahun akademik.
- `Keterangan`: Menyimpan keterangan tambahan tentang siswa.
- `NomorKeputusan`: Menyimpan nomor keputusan terkait ijazah atau kelulusan.
- `NoIjazah`: Menyimpan nomor ijazah siswa.

---

### Keterhubungan Antar File/Fungsi

- File `helper/excel.go`: Ini adalah koneksi utama. File `excel.go` kemungkinan besar berisi logika untuk membaca file Excel, mengurai setiap baris, dan memetakan data dari setiap baris ke dalam `struct DataSiswaExel`.

- File `controllers/uploadBatchIjazahController.go`: Controller ini kemungkinan akan menggunakan data yang sudah di-parsing menjadi struct DataSiswaExel untuk diproses lebih lanjut, seperti menyimpan data siswa ke database.

- File `models/arsip_ijazahs.go` atau `models/skl.go`: Data dari `struct DataSiswaExel` akan digunakan untuk mengisi field-field yang relevan di model database, yang kemudian disimpan menggunakan `GORM`.

- File `worker/batchWorker.go`: Jika proses parsing dan penyimpanan data Excel dilakukan secara asynchronous (background job), maka `batchWorker.go` akan menggunakan `struct` ini sebagai payload untuk memproses setiap siswa.
