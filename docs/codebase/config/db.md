# Dokumentasi File: `backend/config/db.go`

---

## Ringkasan

File `db.go` bertanggung jawab untuk menangani koneksi ke database MySQL. File ini berisi fungsi utama untuk menginisialisasi koneksi database dan membuat instance `*gorm.` DB yang dapat diakses secara global di seluruh aplikasi. Tujuannya adalah memastikan aplikasi dapat terhubung ke database dengan aman dan efisien sebelum menjalankan operasi lain.

---

## Logika Script

#### Impor Paket yang Diperlukan:

- `fmt`: Digunakan untuk memformat string, khususnya untuk membuat Data Source Name (DSN) koneksi database.
- `log`: Digunakan untuk mencetak pesan status koneksi ke konsol, seperti Koneksi Database Berhasil.
- `gorm.io/driver/mysql`: Driver GORM untuk database MySQL. Paket ini memungkinkan GORM berkomunikasi dengan MySQL.
- `gorm.io/gorm`: Core library dari GORM yang menyediakan ORM (Object-Relational Mapping) untuk Go.

---

#### Variabel Global DB:

```Go
var DB *gorm.DB
```

Variabel DB dideklarasikan sebagai variabel global. Tujuannya adalah agar instance koneksi database `*gorm.` DB dapat diakses dari mana saja dalam aplikasi tanpa perlu meneruskannya sebagai parameter ke setiap fungsi. Ini memudahkan operasi database di seluruh controller atau service.

---

## Fungsi `ConnectDB()`

#### 1. Pengambilan Konfigurasi Database:

```Go
dbUser := GetEnv("DB_USER", "root")
dbPassword := GetEnv("DB_PASSWORD", "")
dbHost := GetEnv("DB_HOST", "localhost")
dbPort := GetEnv("DB_PORT", "3306")
dbName := GetEnv("DB_NAME", "arsip-digital")
```

Fungsi ini mengambil nilai konfigurasi database seperti user, password, host, port, dan nama database dari variabel lingkungan (environment variables). Fungsi `GetEnv` (ada di file `config/env.go`) akan mencoba mengambil nilai dari lingkungan. Jika tidak ditemukan, ia akan menggunakan nilai default yang telah ditentukan (`"root", "", "localhost", dll`).

---

#### 2. Pembuatan DSN (Data Source Name):

```Go
dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local", dbUser, dbPassword, dbHost, dbPort, dbName)
```

DSN adalah string yang berisi semua informasi yang dibutuhkan untuk terhubung ke database. `fmt.Sprintf` digunakan untuk menggabungkan variabel konfigurasi menjadi satu string yang valid. Parameter tambahan seperti `charset=utf8mb4`, `parseTime=True`, dan `loc=Local` penting untuk menangani encoding karakter, tipe data waktu, dan zona waktu dengan benar.

---

#### 3. Inisialisasi Koneksi GORM:

```Go
var err error
DB, err = gorm.Open(mysql.Open(dsn), &gorm.Config{})
```

Fungsi `gorm.Open` digunakan untuk membuka koneksi ke database. Ini menerima driver database `(mysql.Open(dsn))` dan objek konfigurasi GORM `(&gorm.Config{})`. Hasil dari koneksi `(instance *gorm.DB)` akan disimpan ke variabel global DB.

---

#### 4. Penanganan Error:

```Go
if err != nil {
        panic("Gagal Koneksi Database: " + err.Error())
}
```

Jika terjadi error saat mencoba terhubung ke database (misalnya, kredensial salah atau database tidak berjalan), program akan dihentikan `(panic)`. Ini adalah pendekatan yang umum digunakan untuk kegagalan fatal seperti koneksi database, karena aplikasi tidak bisa berjalan tanpa database.

---

#### 5. Pesan Sukses:

```Go
log.Println("Koneksi Database Berhasil")
```

Jika koneksi berhasil, pesan `"Koneksi Database Berhasil"` akan dicetak ke konsol untuk memberitahu developer bahwa proses inisialisasi berjalan dengan baik.

---

#### 6. Keterhubungan Antar File/Fungsi:

Fungsi `ConnectDB()` ini akan dipanggil di file utama aplikasi, seperti `main.go`. Biasanya, panggilan ini dilakukan di awal fungsi `main()` sebelum server mulai mendengarkan request.

Variabel Global DB akan digunakan di seluruh file yang memerlukan interaksi database, seperti controller atau repository yang berisi fungsi CRUD (Create, Read, Update, Delete) data. Contohnya, sebuah fungsi di `controllers/userController.go` dapat memanggil `config.DB.Create(&user)` untuk menyimpan data user baru.

Fungsi `GetEnv` terhubung dengan file lain di folder config, seperti `config/env.go`, yang berisi logika untuk membaca variabel lingkungan.
