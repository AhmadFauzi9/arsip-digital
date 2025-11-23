# 📄 File: `controllers/authController.go`

---

## Gambaran Umum

File `authController.go` berisi logika otentikasi pengguna, termasuk fungsi untuk pendaftaran (Register) dan login (Login). File ini bertanggung jawab untuk memproses request dari client, memvalidasi data, berinteraksi dengan database untuk verifikasi, dan menghasilkan JSON Web Token (JWT) untuk otorisasi di request berikutnya.

---

## Logika Script

#### Impor Paket yang Diperlukan:

- `arsip-digital/backend/config`: Digunakan untuk mengakses konfigurasi database (`config.DB`) dan variabel lingkungan (`config.GetEnv`).
- `arsip-digital/backend/models`: Mengimpor model User yang merepresentasikan tabel users di database.
- `net/http`: Digunakan untuk mengirim kode status HTTP standar (misalnya `http.StatusBadRequest`).
- `time`: Digunakan untuk mengatur masa berlaku (kedaluwarsa) dari JWT.
- `github.com/gin-gonic/gin`: Kerangka kerja web utama yang digunakan untuk mengelola request dan response.
- `github.com/golang-jwt/jwt/v5`: Pustaka untuk membuat dan memvalidasi JWT.
- `golang.org/x/crypto/bcrypt`: Pustaka untuk mengenkripsi (hash) password dengan aman.

---

#### Variabel Global jwtKey:

```Go

var jwtKey = []byte(config.GetEnv("JWT_SECRET", "default_secret_key"))
```

Variabel ini menyimpan kunci rahasia (`secret key`) yang digunakan untuk menandatangani JWT. Kunci ini diambil dari variabel lingkungan JWT_SECRET untuk alasan keamanan. Jika tidak ada, ia akan menggunakan nilai default yang sebaiknya hanya digunakan untuk pengembangan.

---

#### Struct RegisterInput:

```Go

type RegisterInput struct {
  Name     string `json:"name" binding:"required"`
  Email    string `json:"email"`
  Password string `json:"password" binding:"required"`
  Role     string `json:"role" binding:"required"`
}
```

Ini adalah `struct` yang mendefinisikan format data yang diharapkan dari request JSON saat pendaftaran. Tag `json:"..."` membantu binding data JSON, sementara tag `binding:"required"` memastikan field tidak boleh kosong.

---

#### Fungsi Register(c \*gin.Context):

- Validasi Input: Menerima JSON dari request dan mencoba memetakan ke `struct RegisterInput`. Jika ada data yang tidak valid (misalnya, field yang wajib diisi kosong), fungsi akan mengembalikan `error 400 Bad Request`.
- Enkripsi Password: Menggunakan `bcrypt.GenerateFromPassword` untuk mengenkripsi password pengguna. `bcrypt` adalah algoritma yang aman untuk menyimpan password karena bersifat satu arah dan lambat, sehingga sulit untuk dipecahkan.
- Penyimpanan ke Database: Membuat objek `models.User` baru dengan data yang sudah divalidasi dan password yang sudah dienkripsi, lalu menyimpannya ke database menggunakan `config.DB.Create(&user)`.
- Penanganan Error: Jika ada error saat menyimpan ke database (misalnya, nama pengguna duplikat), ia akan mengembalikan `error 500 Internal Server Error`.
- Respons Sukses: Jika berhasil, mengembalikan status `201 Created` dengan pesan sukses.

---

#### Struct LoginInput:

```Go

type LoginInput struct {
  Name     string `json:"name" binding:"required"`
  Password string `json:"password" binding:"required"`
}
```

Ini adalah `struct` untuk menerima data login (nama pengguna dan password) dari `request`.

---

#### Fungsi Login(c \*gin.Context):

- Validasi Input: Mirip dengan Register, fungsi ini memvalidasi request JSON untuk memastikan Name dan Password ada.
- Pencarian Pengguna: Mencari pengguna di database berdasarkan name yang diberikan. `Query LOWER(name) = ?` memastikan pencarian tidak sensitif terhadap huruf besar/kecil.
- Verifikasi Password: Menggunakan `bcrypt`.`CompareHashAndPassword` untuk membandingkan password yang dimasukkan pengguna dengan password yang sudah dienkripsi di database. Proses ini lebih aman daripada membandingkan password secara langsung. Jika tidak cocok, ia mengembalikan `401 Unauthorized`.

---

#### Pembuatan JWT:

- Mengecek apakah `JWT_SECRET` sudah dikonfigurasi.
- Membuat `jwt.MapClaims` yang berisi data penting seperti `user_id`, `role`, dan `exp` (waktu kedaluwarsa).
- Membuat token baru dengan `jwt.NewWithClaims` dan menandatanganinya (`SignedString`) menggunakan `JWT_SECRET`.
- Respons Sukses: Jika semua verifikasi berhasil, fungsi ini mengembalikan `200 OK` dengan `JWT token` dan informasi dasar pengguna dalam format JSON. Token ini akan digunakan oleh client untuk mengakses endpoint yang dilindungi.

---

### Keterhubungan Antar File/Fungsi

- File `models/users.go`: Fungsi Register dan Login menggunakan struct models.User untuk memetakan data antara request dan database.
- File `config/db.go`: Kedua fungsi menggunakan variabel global `config.DB` untuk melakukan operasi database (membuat pengguna baru dan mencari pengguna).
- File `config/env.go`: Digunakan untuk mengambil nilai `JWT_SECRET` dari variabel lingkungan.
- File `routes/authRoutes.go` dan `routes/routes.go`: Fungsi Register dan Login akan **dihubungkan sebagai handler ** ke endpoint API (misalnya `/api/register` dan `/api/login`) di file-file ini.
- File `middleware/authMiddleware.go`: Setelah pengguna berhasil login dan mendapatkan `JWT`, `middleware` ini akan menggunakan token tersebut untuk memverifikasi dan mengotentikasi setiap request yang dilindungi.
