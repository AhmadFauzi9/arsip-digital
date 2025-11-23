# 📂 Controller: `uploadBatchIjazahController.go`

File ini berisi handler utama untuk fitur **Upload Ijazah secara Batch**. File ini memproses dua file input: Excel (`data_excel`) berisi metadata siswa dan ZIP (`zip_file`) berisi PDF ijazah.

---

## 📌 Fungsi Utama

### `UploadIjazahBatch(c *gin.Context)`

#### ✅ Tujuan

Mengelola upload ijazah secara massal melalui:

- Parsing Excel → Data siswa (`[]models.SiswaExcel`)
- Ekstraksi PDF dari ZIP
- OCR PDF → Ekstrak nama, nisn, ttl, nomor ijazah, nomor keputusan
- Pencocokan fuzzy hasil OCR dengan data Excel
- Upload file PDF ke Google Drive
- Simpan metadata ke database
- Log file yang gagal

---

## 🔄 Alur Eksekusi

### 1. Ambil File dari Form Request

```go
excelFile, _ := c.FormFile("data_excel")
zipFile, _ := c.FormFile("zip_file")
Jika tidak ada file Excel atau ZIP → error 400
```

2. Simpan File ke Folder Sementara

```go
os.MkdirTemp("", "excel-*") // untuk excel
os.MkdirTemp("", "zip-*")   // untuk zip
defer os.RemoveAll(...) untuk auto-cleanup
```

3. Parsing Excel → []models.SiswaExcel

```go
siswaList := helper.ParseExcelSiswa(pathKeExcel)
```

📌 Terkait:

helper.ParseExcelSiswa(file string) []models.SiswaExcel Diambil dari file helper/excelHelper.go

4. Ekstrak ZIP

```go
files := helper.ExtractZIP(zipPath)
```

📌 Fungsi:

- ExtractZIP mengekstrak file PDF dan mengembalikan list path

5. Loop File PDF → Jalankan OCR + Match

```go
for _, file := range files {
  namaOCR, nisnOCR, ttlOCR := helper.ScanOCR(file)
  matchedSiswa := helper.MatchNamaWithExcel(namaOCR, siswaList)
}
```

📌 Terkait:

- ScanOCR → helper/ocrHelper.go, menjalankan ocrScan.py, parsing JSON hasil OCR
- MatchNamaWithExcel → helper/matchHelper.go, mencocokkan nama hasil OCR dengan data Excel
- Menggunakan Levenshtein Distance

6. Validasi & Normalisasi Data

```go
   if len(nisnOCR) != 10 { continue }
   if matchedSiswa.NoIjazah == "" { continue }
// Format tanggal valid
```

Jika valid → lanjut ke penyimpanan & upload

7. Rename + Upload ke Google Drive

```go
   namaFileBaru := helper.SanitizeFileName(namaOCR) + ".pdf"
   uploadedFileID := helper.UploadToDrive(namaFileBaru, file)
```

📌 Terkait:

- SanitizeFileName() → helper/formatterHelper.go
- UploadToDrive() → helper/gdriveHelper.go
- Folder Drive diatur dari .env (GOOGLE_DRIVE_PARENT_FOLDER_ID)

8. Simpan Metadata ke Database

```go
   config.DB.Create(&models.DataIjazah{ ... })
```

📌 Tabel yang digunakan: data_ijazah

9. Catat File yang Gagal
   Jika tidak match atau error lainnya:

```go
config.DB.Create(&models.LogGagalFileBatch{ ... })
```

📌 Tabel: log_gagal_file_batch

🧩 Fungsi-Fungsi dan File Terkait
Fungsi File Keterangan

- ParseExcelSiswa() helper/excelHelper.go Baca Excel dan parsing ke struct siswa
- ExtractZIP() helper/zipHelper.go Ekstrak semua PDF dari file ZIP
- ScanOCR() helper/ocrHelper.go Jalankan script OCR Python ocrScan.py, parsing output
- MatchNamaWithExcel() helper/matchHelper.go Pencocokan fuzzy nama dari OCR ke Excel
- SanitizeFileName() helper/formatterHelper.go Menstandarkan nama file
- UploadToDrive() helper/gdriveHelper.go Upload file ke Google Drive
- models.DataIjazah models/dataIjazah.go Struktur model metadata ijazah
- models.LogGagalFileBatch models/logGagal.go Log file gagal saat upload batch
- config.DB config/config.go Koneksi database GORM
- .env backend/.env Folder Google Drive, ukuran maksimal file, dll

🧠 Catatan Tambahan
Fungsi ini menyimpan file gagal untuk pengecekan lebih lanjut (misal: nama tidak match, OCR gagal, format tidak valid).

- OCR bisa gagal jika kualitas PDF jelek atau data tidak sesuai template.
- Diupload ke Google Drive sesuai folder ID .env
- Performa tergantung jumlah file: disarankan < 100 per batch.

---

# 📂 Controller: `uploadSatuanIjazahController.go`

File ini menangani proses **upload ijazah satuan**. Proses dilakukan langsung melalui form HTML yang berisi input metadata siswa dan 1 file PDF ijazah.

---

## 🧠 Fungsi Utama

### `UploadIjazah(c *gin.Context)`

#### 📋 Tujuan

Mengunggah satu dokumen ijazah siswa berdasarkan input manual dari form: nama, NISN, TTL, kelas, tahun, dan PDF-nya.

---

## 🔄 Alur Eksekusi

### 1. Ambil dan Validasi File

```go
file, _ := c.FormFile("file_ijazah")
```

File tidak boleh kosong

Ukuran file dibatasi menggunakan config.GetMaxUploadSize()

📌 Fungsi terkait:

config.GetMaxUploadSize() – membaca variabel .env MAX_UPLOAD_SIZE_MB_FILE_IJAZAH

2. Ambil Data Formulir

````go
nisn := c.PostForm("nisn")
nama := c.PostForm("nama")
ttl := c.PostForm("ttl")
kelas := c.PostForm("kelas")
tahunLulus := c.PostForm("tahun_lulus")
noIjazah := c.PostForm("no_ijazah")
keterangan := c.PostForm("keterangan")```
3. Validasi Data
- NISN harus 10 digit
- Nomor ijazah tidak boleh kosong
- TTL dan tahun harus valid
- Jika ada yang tidak sesuai → return dengan c.JSON(400, ...)

4. Normalisasi Data
```go
kelas = strings.ToUpper(kelas)
nama = helper.CapitalizeWords(nama)
````

📌 Fungsi terkait:

helper.CapitalizeWords() → dari formatterHelper.go

5. Simpan File ke Folder Sementara

```go
tempDir := os.MkdirTemp("", "ijazah-*")
defer os.RemoveAll(tempDir)
pathFile := filepath.Join(tempDir, helper.SanitizeFileName(nama)+".pdf")
```

📌 Fungsi:

helper.SanitizeFileName() → merapikan nama file agar aman di file system

6. Simpan File dan Upload ke Google Drive

```go
c.SaveUploadedFile(file, pathFile)
uploadedFileID := helper.UploadToDrive(filepath.Base(pathFile), pathFile)
```

📌 Fungsi:

UploadToDrive() → dari gdriveHelper.go, upload ke folder Drive default dari .env

7. Simpan Metadata ke Database

```go
data := models.DataIjazah{ ... }
config.DB.Create(&data)
```

📌 Struktur tabel:

models.DataIjazah
Field yang disimpan:
Nama, NISN, TTL, Kelas, NoIjazah, Keterangan, Path (Drive file ID), TahunLulus

8. Return ke Client

```go
c.JSON(200, gin.H{
  "message": "Ijazah berhasil diupload",
  "data": data,
})
```

🔗 Fungsi Terkait dari File Lain

| Fungsi                    | File                          | Deskripsi                          |
| ------------------------- | ----------------------------- | ---------------------------------- |
| CapitalizeWords()         | helper/formatterHelper.go     | Merapikan kapitalisasi nama        |
| SanitizeFileName()        | helper/formatterHelper.go     | Rename nama file                   |
| UploadToDrive()           | helper/gdriveHelper.go Upload | file PDF ke Google Drive           |
| config.GetMaxUploadSize() | config/config.go              | Ambil nilai batas upload dari .env |
| config.DB                 | config/config.go              | Instance GORM untuk database       |
| models.DataIjazah         | models/dataIjazah.go          | Model data untuk menyimpan ijazah  |

🧠 Catatan Tambahan

- Fungsi ini cocok untuk penginputan manual oleh operator.
- Validasi ringan, tapi cukup aman untuk menjaga integritas data.
- File PDF disimpan dengan nama berdasarkan nama siswa, misalnya: AHMAD_FAUZAN.pdf
- Google Drive menjadi tempat penyimpanan utama; file tidak disimpan lokal secara permanen.

---

# 📂 Controller: `trashIjazahController.go`

File ini berisi handler untuk fitur **pengelolaan arsip ijazah yang dihapus**. Mekanismenya adalah soft-delete, yaitu data tidak langsung dihapus permanen, melainkan dipindahkan ke "sampah" (trash) baik di database maupun Google Drive.

---

## 🧠 Fungsi Utama

### 1. `SoftDeleteIjazah(c *gin.Context)`

#### 📋 Tujuan

Memindahkan file ijazah ke "sampah" tanpa menghapusnya secara permanen dari database atau Google Drive.

#### 🔄 Langkah Eksekusi:

1. Ambil `id` dari parameter URL
2. Cari data berdasarkan ID
3. Ubah nama file dengan prefix `archive_`
4. Pindahkan file ke folder sampah di Google Drive
5. Tandai sebagai `deleted_at` (soft delete oleh GORM)
6. Simpan perubahan

📌 Fungsi terkait:

- `helper.MoveFileToTrash(fileID, trashFolderID)` → memindahkan file Google Drive
- `gorm.Model` → field `DeletedAt` digunakan GORM untuk soft delete

---

### 2. `ListTrashIjazah(c *gin.Context)`

#### 📋 Tujuan

Menampilkan semua arsip ijazah yang berada dalam status "sampah" (soft-deleted).

#### 🔄 Langkah Eksekusi:

- Query data menggunakan `Unscoped().Where("deleted_at IS NOT NULL")`
- Urutkan berdasarkan tanggal hapus (`DeletedAt`)
- Kembalikan array data

📌 Catatan:

- Soft delete tetap menyimpan data di database, hanya tidak muncul di query normal.

---

### 3. `RestoreIjazah(c *gin.Context)`

#### 📋 Tujuan

Mengembalikan arsip ijazah yang sebelumnya dihapus (restore dari trash).

#### 🔄 Langkah Eksekusi:

1. Ambil ID
2. Cari data yang `deleted_at`-nya tidak null
3. Kembalikan field `DeletedAt` menjadi `nil` → data kembali aktif
4. (Opsional) Kembalikan file dari folder trash ke folder aktif (tidak ada di kode ini, tapi bisa ditambahkan di `helper`)

---

### 4. `PermanentDeleteIjazah(c *gin.Context)`

#### 📋 Tujuan

Menghapus satu file ijazah dari database dan Google Drive secara permanen.

#### 🔄 Langkah Eksekusi:

1. Ambil ID
2. Cari data termasuk yang soft-deleted
3. Hapus dari Google Drive → `helper.DeleteFileFromDrive(fileID)`
4. Gunakan `Unscoped().Delete(...)` → hapus dari DB

📌 Catatan:

- Gunakan dengan hati-hati, ini tidak bisa dibatalkan.

---

### 5. `PermanentDeleteIjazahBatch(c *gin.Context)`

#### 📋 Tujuan

Menghapus **semua** arsip yang ada di trash secara permanen.

#### 🔄 Langkah Eksekusi:

- Ambil semua `DataIjazah` dengan `deleted_at IS NOT NULL`
- Loop dan hapus satu per satu:
  - Dari Google Drive
  - Dari database

---

## 🔗 Fungsi & File Terkait

| Fungsi                                   | File                     | Deskripsi                                                           |
| ---------------------------------------- | ------------------------ | ------------------------------------------------------------------- |
| `MoveFileToTrash(fileID, trashFolderID)` | `helper/gdriveHelper.go` | Memindahkan file dari folder utama ke folder sampah di Google Drive |
| `DeleteFileFromDrive(fileID)`            | `helper/gdriveHelper.go` | Hapus permanen file dari Google Drive                               |
| `config.DB.Unscoped()`                   | `config/config.go`       | Gunakan GORM tanpa filter soft delete                               |
| `.env`                                   | `backend/.env`           | Gunakan `GOOGLE_DRIVE_TRASH_FOLDER_ID` sebagai folder tujuan trash  |

---

## 🧠 Catatan Edukatif

- GORM menggunakan soft delete bawaan dengan field `DeletedAt` (waktu penghapusan).
- Dengan `Unscoped()`, kamu bisa mengakses dan menghapus data meskipun sudah ditandai deleted.
- File juga dipindahkan di Google Drive, bukan hanya database — ini menjaga konsistensi.
- Pemisahan trash dan permanen memungkinkan administrator melakukan pemulihan data jika terjadi kesalahan hapus.

---

# 📂 Controller: `restoreIjazahController.go`

File ini bertanggung jawab untuk menangani proses **pemulihan (restore)** arsip ijazah yang sebelumnya telah dihapus (soft-deleted). Proses ini dilakukan melalui penghapusan nilai pada field `DeletedAt`, sehingga data kembali aktif.

---

## 🧠 Fungsi Utama

### `RestoreIjazah(c *gin.Context)`

#### 📋 Tujuan

Mengembalikan (restore) satu arsip ijazah dari status _soft deleted_ menjadi aktif kembali.

---

## 🔄 Langkah Eksekusi

1. **Ambil ID dari URL**

```go
   id := c.Param("id")
   Cek Validitas ID
```

Validasi ID adalah integer
Jika gagal → kembalikan HTTP 400
Query Data (Termasuk yang Soft Deleted)

```go
var data models.DataIjazah
result := config.DB.Unscoped().First(&data, id)
```

Gunakan Unscoped() agar bisa melihat data yang sudah di-soft-delete
Cek Status Data
Jika DeletedAt == nil → data belum dihapus → return error
Set DeletedAt menjadi nil

```go
data.DeletedAt = nil
config.DB.Unscoped().Save(&data)
```

Kembalikan Response

```go
c.JSON(http.StatusOK, gin.H{
"message": "Ijazah berhasil dikembalikan",
"data": data,
})
```

🔗 Fungsi & File Terkait

| Fungsi/Objek         | File                 | Deskripsi                                                    |
| -------------------- | -------------------- | ------------------------------------------------------------ |
| config.DB.Unscoped() | config/config.go     | Query GORM termasuk data soft delete                         |
| models.DataIjazah    | models/dataIjazah.go | Model utama data arsip ijazah                                |
| DeletedAt            | GORM built-in        | Field khusus untuk menandai soft delete (nullable timestamp) |

🧠 Catatan Edukatif

- Soft delete adalah teknik penghapusan data tanpa benar-benar menghapusnya dari database. Data hanya ditandai DeletedAt dan tidak muncul dalam query biasa.
- Unscoped() digunakan saat ingin mengakses semua data, termasuk yang sudah dihapus sementara.
- Pemulihan hanya perlu mengosongkan field DeletedAt, dan data akan kembali muncul seperti biasa di halaman arsip.

🛠️ Saran Pengembangan

- Untuk pengalaman lengkap, pemulihan juga bisa disinkronkan dengan:
- Memindahkan file kembali dari folder trash ke folder aktif di Google Drive (belum ada dalam skrip ini).
- Logging aksi restore sebagai audit trail (fitur tambahan).

---

# 📂 Controller: `editIjazahController.go`

File ini menangani proses **pengeditan metadata arsip ijazah**. Hanya metadata yang dapat diubah — file PDF ijazah tidak diubah dari sisi isi maupun lokasi Google Drive-nya.

---

## 🧠 Fungsi Utama

### `EditIjazah(c *gin.Context)`

#### 📋 Tujuan

Memperbarui informasi data ijazah seperti: nama, NISN, tempat/tanggal lahir, kelas, nomor ijazah, tahun lulus, dan keterangan.

---

## 🔄 Langkah Eksekusi

### 1. Ambil ID dari URL

```go
id := c.Param("id")
Cek apakah ID valid (integer)
```

Jika tidak valid → c.JSON(400, ...)

2. Query Data dari Database

```go
var data models.DataIjazah
result := config.DB.First(&data, id)
```

Jika data tidak ditemukan → 404 Not Found

3. Ambil Data Form dari Request

```go
nama := c.PostForm("nama")
nisn := c.PostForm("nisn")
ttl := c.PostForm("ttl")
kelas := c.PostForm("kelas")
tahunLulus := c.PostForm("tahun_lulus")
noIjazah := c.PostForm("no_ijazah")
keterangan := c.PostForm("keterangan")
```

4. Validasi

- NISN wajib 10 digit
- Nomor ijazah tidak boleh kosong
- TTL dan tahun lulus harus valid

```go
if len(nisn) != 10 || noIjazah == "" { ... }
```

5. Normalisasi Data

```go
kelas = strings.ToUpper(kelas)
nama = helper.CapitalizeWords(nama)
```

📌 Fungsi terkait:
CapitalizeWords() → helper/formatterHelper.go

6. Update dan Simpan Data

```go
data.Nama = nama
data.NISN = nisn
data.TTL = ttl
data.Kelas = kelas
data.TahunLulus = tahunLulus
data.NoIjazah = noIjazah
data.Keterangan = keterangan

config.DB.Save(&data)
```

7. Return Response

```go
c.JSON(http.StatusOK, gin.H{
    "message": "Data ijazah berhasil diperbarui",
    "data":    data,
})
```

🔗 Fungsi & File Terkait

| Fungsi            | File                      | Deskripsi                         |
| ----------------- | ------------------------- | --------------------------------- |
| CapitalizeWords() | helper/formatterHelper.go | Membuat huruf kapital per kata    |
| config.DB         | config/config.go          | Database handler menggunakan GORM |
| models.DataIjazah | models/dataIjazah.go      | Struktur data utama ijazah        |
| .PostForm(...)    | Gin Framework             | Ambil data form dari HTTP request |

🧠 Catatan Edukatif

- Proses edit hanya mempengaruhi metadata yang tersimpan di database, tidak memindahkan file PDF atau mengubah file di Google Drive.
- Fungsi validasi ringan tapi cukup aman (panjang NISN, non-empty field).
- Perubahan langsung disimpan menggunakan GORM .Save().

💡 Saran Pengembangan Tambahan

- Tambahkan validasi format tanggal (ttl) dan numeric untuk tahun
- Logging histori perubahan (audit trail)
- Autocomplete data saat form edit dibuka di frontend

# 📂 Controller: `detailIjazahController.go`

File ini menangani permintaan **pengambilan detail satu data ijazah** berdasarkan ID. Biasanya digunakan untuk menampilkan detail metadata arsip tertentu di frontend sebelum dilakukan tindakan seperti edit, restore, atau hapus permanen.

---

## 🧠 Fungsi Utama

### `GetDetailIjazah(c *gin.Context)`

#### 📋 Tujuan

Mengambil dan menampilkan satu record ijazah berdasarkan `id`, termasuk data yang sudah soft-deleted.

---

## 🔄 Langkah Eksekusi

### 1. Ambil ID dari Parameter URL

```go
id := c.Param("id")
ID berupa string → perlu dikonversi ke integer
```

Jika gagal → return HTTP 400 dengan pesan kesalahan

2. Query Database dengan Unscoped()

```go
var data models.DataIjazah
result := config.DB.Unscoped().First(&data, id)
```

Gunakan .Unscoped() agar bisa mengakses data yang telah soft-deleted (dalam trash)

3. Cek Jika Data Tidak Ditemukan

```go
if result.Error != nil {
    c.JSON(http.StatusNotFound, gin.H{...})
    return
}
```

Jika tidak ada data dengan ID tersebut → HTTP 404

4. Kembalikan JSON Response

```go
c.JSON(http.StatusOK, gin.H{
   "message": "Detail ijazah ditemukan",
   "data":    data,
})
```

Data dikembalikan dalam bentuk JSON
Dapat digunakan frontend untuk menampilkan detail atau membuka form edit

🔗 Fungsi & File Terkait

| Fungsi/Objek         | File                 | Deskripsi                                    |
| -------------------- | -------------------- | -------------------------------------------- |
| config.DB.Unscoped() | config/config.go     | Query semua record, termasuk soft-deleted    |
| models.DataIjazah    | models/dataIjazah.go | Model utama untuk menyimpan informasi ijazah |
| c.Param()            | Gin Framework        | Ambil parameter dari route URL               |
| c.JSON()             | Gin Framework        | Return data dalam format JSON                |

🧠 Catatan Edukatif

- Fungsi ini mendukung sistem trash karena mampu menampilkan data walaupun sudah dihapus secara soft-delete.
- Sangat cocok untuk fitur preview atau edit data di antarmuka pengguna.
- Dengan Unscoped(), kamu perlu hati-hati agar tidak mengekspos data yang seharusnya tersembunyi kepada user biasa — pastikan hanya admin yang bisa mengakses endpoint ini.

# 📂 Controller: `authController.go`

File ini berisi handler untuk proses **otentikasi pengguna** (login). Jika login berhasil, sistem akan memberikan token JWT dan data peran pengguna yang bersangkutan.

---

## 🧠 Fungsi Utama

### `Login(c *gin.Context)`

#### 📋 Tujuan

Melakukan proses login dengan validasi `username`, `password`, dan `role`. Jika berhasil, server akan mengembalikan token JWT.

---

## 🔄 Langkah Eksekusi

### 1. Ambil Data Login dari Form

```go
username := c.PostForm("username")
password := c.PostForm("password")
role := c.PostForm("role")
```

2. Validasi Input
   Semua field wajib diisi

```go
if username == "" || password == "" || role == "" {
    c.JSON(http.StatusBadRequest, ...)
}
```

3. Cari Pengguna di Database

```go
var user models.User
config.DB.Where("username = ? AND role = ?", username, role).First(&user)
```

Query berdasarkan kombinasi username dan role

4. Validasi Password

```go
err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(password))
```

Jika tidak cocok → return HTTP 401

5. Generate Token JWT

```go
token, err := helper.GenerateToken(user.ID, user.Username, user.Role)
```

📌 Fungsi Terkait:

GenerateToken() → di helper/jwtHelper.go
Biasanya berisi expiry time dan data pengguna di dalam klaim

6. Return Response ke Client

```go
c.JSON(http.StatusOK, gin.H{
    "message": "Login berhasil",
    "token":   token,
    "role":    user.Role,
})
```

🔐 Keamanan & Implementasi

| Fitur      | Penjelasan                                                                     |
| ---------- | ------------------------------------------------------------------------------ |
| Bcrypt     | Password disimpan dan dicek menggunakan hashing bcrypt                         |
| JWT        | Token otentikasi dikirim kembali untuk dipakai di header permintaan berikutnya |
| Role Check | Sistem membedakan akses berdasarkan peran (admin, user, dsb)                   |

🔗 Fungsi & File Terkait

| Fungsi/Objek                    | File Deskripsi             |
| ------------------------------- | -------------------------- | -------------------------------------------------- |
| bcrypt.CompareHashAndPassword() | golang.org/x/crypto/bcrypt | Verifikasi hash password                           |
| GenerateToken()                 | helper/jwtHelper.go        | Buat token JWT berdasarkan data pengguna           |
| models.User                     | models/user.go             | Model data pengguna (ID, Username, Password, Role) |
| config.DB                       | config/config.go           | Koneksi database                                   |
| .env                            | JWT_SECRET_KEY,            | TOKEN_EXPIRE_HOURS Konfigurasi token JWT           |

🧠 Catatan Edukatif

- Penggunaan bcrypt membuat penyimpanan password lebih aman.
- JWT memungkinkan backend tetap stateless tanpa menyimpan sesi login.
- Field role ditentukan saat login untuk membedakan hak akses.
- Disarankan endpoint ini hanya diakses melalui HTTPS untuk menghindari sniffing token.

# 📂 Controller: `usersController.go`

File ini berisi handler untuk **manajemen akun pengguna**, seperti:

- Melihat semua user
- Menambahkan user baru (register)
- Menghapus user

Semua fungsi ini cocok untuk diakses hanya oleh admin.

---

## 🧠 Fungsi Utama

---

### 1. `GetAllUsers(c *gin.Context)`

#### 📋 Tujuan

Menampilkan daftar semua pengguna yang terdaftar di sistem.

#### 🔄 Langkah Eksekusi:

```go
var users []models.User
config.DB.Find(&users)
```

Mengambil semua data user dari tabel users
Kembalikan sebagai JSON

🧠 Catatan:

Tidak menyaring berdasarkan role — semua akun ditampilkan

2. Register(c \*gin.Context)

📋 Tujuan
Menambahkan akun pengguna baru ke dalam sistem.

🔄 Langkah Eksekusi:
Ambil data dari form:

```go
username := c.PostForm("username")
password := c.PostForm("password")
role := c.PostForm("role")
```

Validasi:

```go
if username == "" || password == "" || role == "" {
    return c.JSON(400, ...)
}
```

Cek duplikasi username:

```go
config.DB.Where("username = ?", username).First(&existingUser)
```

Hash password:

```go
hashedPassword := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
```

Simpan user baru:

```go
user := models.User{
    Username: username,
    Password: hashedPassword,
    Role:     role,
}
config.DB.Create(&user)
```

Return response:

```go
c.JSON(200, gin.H{
    "message": "User berhasil diregistrasi",
    "user":    user,
})
```

3. DeleteUser(c \*gin.Context)
   📋 Tujuan
   Menghapus akun pengguna berdasarkan ID.

🔄 Langkah Eksekusi:
Ambil ID dari URL:

```go
id := c.Param("id")
```

Konversi ke integer dan validasi

Cek apakah user ditemukan:

```go
config.DB.First(&user, id)
```

Hapus user:

```go
config.DB.Delete(&user)
```

Return response:

```go
c.JSON(200, gin.H{
    "message": "User berhasil dihapus",
})
```

🔐 Keamanan & Batasan

| Fitur      | Penjelasan                                                                                |
| ---------- | ----------------------------------------------------------------------------------------- |
| Bcrypt     | Password user di-hash saat registrasi                                                     |
| Validasi   | Username Tidak bisa buat username ganda                                                   |
| Role-based | Role ditentukan manual saat register                                                      |
| Tidak ada  | autentikasi Handler ini perlu dilindungi middleware di router agar hanya admin bisa akses |

🔗 Fungsi & File Terkait

| Fungsi/Objek                  | File                       | Deskripsi                          |
| ----------------------------- | -------------------------- | ---------------------------------- |
| bcrypt.GenerateFromPassword() | golang.org/x/crypto/bcrypt | Hash password                      |
| models.User                   | models/user.go             | Model akun pengguna                |
| config.DB                     | config/config.go           | Handler GORM database              |
| .PostForm(...)                | Gin Framework              | Ambil data dari form HTTP          |
| c.Param(...)                  | Gin Framework              | Ambil ID dari URL                  |
| middleware/AuthAdmin()        | optional (Jika ada)        | pembatasan akses hanya untuk admin |

🧠 Catatan Edukatif

- Fungsi Register ini tidak mengharuskan token atau autentikasi. Pastikan hanya bisa diakses oleh admin.
- Fungsi DeleteUser juga terbuka. Disarankan menggunakan middleware otorisasi.
- Sistem ini tidak mendukung reset password — bisa dikembangkan ke depan.

# 📂 Controller: `backupController.go`

Controller ini menangani fitur **backup data database** dengan cara mengeksekusi perintah `mysqldump` lalu menyimpannya sebagai file `.sql`. Backup akan diunggah ke Google Drive dan juga dikembalikan ke pengguna sebagai file unduhan.

---

## 🧠 Fungsi Utama

### `BackupDatabase(c *gin.Context)`

#### 📋 Tujuan

Melakukan proses backup seluruh database MySQL ke dalam format SQL, simpan sementara, upload ke Google Drive, dan kirim kembali ke client.

---

## 🔄 Langkah Eksekusi

### 1. Baca Konfigurasi Koneksi Database dari `.env`

```go
dbUser := os.Getenv("DB_USER")
dbPassword := os.Getenv("DB_PASSWORD")
dbName := os.Getenv("DB_NAME")
```

Variabel ini diambil dari file .env

2. Buat Nama File Backup

```go
backupFileName := fmt.Sprintf("backup-%s.sql", time.Now().Format("2006-01-02_15-04-05"))
```

Format nama file: backup-YYYY-MM-DD_HH-MM-SS.sql

3. Buat File Sementara

```go
tempDir := os.MkdirTemp("", "backup-*")
backupFilePath := filepath.Join(tempDir, backupFileName)
```

File .sql ini akan ditulis oleh perintah mysqldump

4. Jalankan Perintah mysqldump

```go
cmd := exec.Command("mysqldump", "-u"+dbUser, "-p"+dbPassword, dbName)
output, err := cmd.Output()
```

Output dump langsung dikembalikan sebagai byte
Jika error → 500 Internal Server Error

5. Tulis File .sql ke Disk

```go
os.WriteFile(backupFilePath, output, 0644)
```

6. Upload ke Google Drive

```go
helper.UploadToDrive(backupFileName, backupFilePath)
```

📌 Fungsi terkait:

UploadToDrive() dari helper/gdriveHelper.go

7. Kirim File ke Client (Download)

```go
c.FileAttachment(backupFilePath, backupFileName)
```

🔗 Fungsi & File Terkait

| Fungsi/Objek       | File                   | Deskripsi                                          |
| ------------------ | ---------------------- | -------------------------------------------------- |
| UploadToDrive()    | helper/gdriveHelper.go | Upload file ke Google Drive                        |
| os.Getenv()        | Go built-in            | Ambil konfigurasi dari environment                 |
| exec.Command()     | Go built-in            | Jalankan perintah terminal seperti mysqldump       |
| c.FileAttachment() | Gin                    | Mengembalikan file sebagai respons HTTP attachment |
| .env               | root folder            | Harus mengandung DB_USER, DB_PASSWORD, DB_NAME     |

🔐 Keamanan

- mysqldump mengeksekusi shell command secara langsung → pastikan environment aman
- Tidak ada otentikasi di dalam fungsi ini → wajib dibatasi hanya admin dengan middleware

🧠 Catatan Edukatif

- Backup ini berguna untuk pengamanan data — bisa dijadwalkan harian/mingguan.
- Penggunaan os.MkdirTemp() memastikan file hanya disimpan sementara dan tidak numpuk di server.

Bisa ditambahkan:

- Penyimpanan log backup
- Notifikasi ke email/Telegram setelah backup selesai
- Enkripsi file sebelum upload

# 📂 Controller: `downloadIjazahController.go`

File controller ini menangani proses **mengunduh file PDF ijazah** dari Google Drive berdasarkan `id` arsip ijazah yang ada di database.

---

## 🧠 Fungsi Utama

### `DownloadIjazah(c *gin.Context)`

#### 📋 Tujuan

Mengambil metadata arsip dari database berdasarkan `id`, kemudian menggunakan file ID dari Google Drive untuk mengunduh PDF-nya dan mengirimkannya ke pengguna sebagai file unduhan.

---

## 🔄 Langkah Eksekusi

### 1. Ambil `id` dari Parameter URL

```go
id := c.Param("id")
```

ID harus valid dan sesuai entri di database

2. Ambil Data dari Database

```go
var data models.DataIjazah
result := config.DB.First(&data, id)
```

Jika data tidak ditemukan → 404 Not Found

3. Ambil File ID Google Drive

```go
fileID := data.FileID
```

FileID disimpan sebelumnya saat proses upload ke Google Drive

4. Unduh File dari Google Drive

```go
reader, err := helper.DownloadFromDrive(fileID)
```

Menggunakan helper khusus untuk Google Drive
Jika gagal → 500 Internal Server Error

📌 Fungsi terkait:

DownloadFromDrive() → di helper/gdriveHelper.go

5. Kirim File ke Client Sebagai Attachment

```go
c.Header("Content-Disposition", "attachment; filename="+data.FileName)
c.DataFromReader(http.StatusOK, -1, "application/pdf", reader, nil)
```

Menyisipkan header agar file langsung terunduh
filename diambil dari data.FileName

🔗 Fungsi & File Terkait

| Fungsi/Objek        | File                   | Deskripsi                                     |
| ------------------- | ---------------------- | --------------------------------------------- |
| models.DataIjazah   | models/dataIjazah.go   | Model data arsip ijazah                       |
| DownloadFromDrive() | helper/gdriveHelper.go | Fungsi untuk mengunduh file dari Google Drive |
| c.Param()           | Gin Framework          | Ambil parameter dari route URL                |
| c.DataFromReader()  | Gin Framework          | Kirim file sebagai stream ke client           |

🔐 Keamanan

- Endpoint ini memungkinkan pengguna mendownload file dari Google Drive melalui server backend
- Disarankan menambahkan autentikasi menggunakan JWT atau session middleware agar hanya pengguna yang berwenang bisa mengakses file

🧠 Catatan Edukatif

- Pengunduhan file tidak dilakukan langsung dari frontend → ini menambah lapisan keamanan
- DataFromReader digunakan agar file bisa di-stream langsung dari Google Drive ke client tanpa disimpan sementara
- Content-Disposition memastikan browser mengunduh, bukan menampilkan PDF inline

# 📂 Controller: `getListIjazah.go`

File controller ini menangani permintaan untuk **mengambil daftar seluruh arsip ijazah yang tersedia di database**, termasuk fitur pencarian berbasis nama siswa, institusi, dan pengurutan.

---

## 🧠 Fungsi Utama

### `GetListIjazah(c *gin.Context)`

#### 📋 Tujuan

Mengambil data daftar ijazah dari database dan menampilkannya dalam bentuk JSON. Mendukung pencarian berdasarkan kata kunci dan pengurutan hasil.

---

## 🔄 Langkah Eksekusi

### 1. Ambil Query Parameter dari URL

```go
keyword := c.Query("keyword")
sort := c.DefaultQuery("sort", "desc")
```

keyword → untuk pencarian nama/institusi
sort → asc atau desc, default = desc

2. Deklarasikan Variabel Hasil

```go
var data []models.DataIjazah
```

3. Query Berdasarkan Keyword (jika ada)

```go
query := config.DB.Order("created_at " + sort)
if keyword != "" {
    keyword = "%" + keyword + "%"
    query = query.Where("nama_siswa LIKE ? OR institusi LIKE ?", keyword, keyword)
}
```

Mencari nama siswa atau institusi yang mengandung keyword
Menggunakan LIKE untuk pencarian parsial

4. Ambil Data dari Database

```go
result := query.Find(&data)
if result.Error != nil {
    c.JSON(http.StatusInternalServerError, gin.H{...})
    return
}
```

5. Kirim Data ke Client

```go
c.JSON(http.StatusOK, gin.H{
    "message": "Berhasil mengambil data ijazah",
    "data":    data,
})
```

🔗 Fungsi & File Terkait

| Fungsi/Objek                       | File                 | Deskripsi                                                     |
| ---------------------------------- | -------------------- | ------------------------------------------------------------- |
| models.DataIjazah                  | models/dataIjazah.go | Model utama arsip ijazah                                      |
| config.DB                          | config/config.go     | Handler database menggunakan GORM                             |
| c.Query()                          | Gin Framework        | Ambil parameter dari URL                                      |
| DB.Order(...).Where(...).Find(...) | GORM                 | Query SQL dinamis berbasis parameter pencarian dan pengurutan |

🧠 Catatan Edukatif

- Gunakan LIKE untuk pencarian fleksibel berbasis kata kunci
- Query ini tidak melakukan paginasi — bisa menyebabkan beban besar jika data ratusan atau ribuan, sebaiknya tambahkan limit & offset untuk performa
- Fitur sort membuat daftar fleksibel (misal untuk urutkan dari yang terbaru atau terlama)

🔐 Keamanan

- Endpoint ini tidak memiliki autentikasi — disarankan untuk dilindungi dengan middleware jika data sensitif
- Data yang ditampilkan termasuk FileID, FileName, dan CreatedAt → pastikan hanya yang berhak yang bisa mengakses

# 📂 Controller: `logPerubahanIjazahController.go`

Controller ini bertugas menampilkan **riwayat perubahan (log edit)** yang pernah dilakukan terhadap data ijazah tertentu. Ini penting untuk transparansi dan pelacakan siapa yang mengubah data, serta kapan dan apa yang diubah.

---

## 🧠 Fungsi Utama

### `GetLogPerubahanIjazah(c *gin.Context)`

#### 📋 Tujuan

Mengambil daftar log perubahan berdasarkan `id` ijazah dari parameter URL.

---

## 🔄 Langkah Eksekusi

### 1. Ambil `id` dari Parameter URL

```go
id := c.Param("id")
```

ID mengacu pada entri di tabel log_perubahan_ijazah

2. Ambil Data dari Database Berdasarkan ID

```go
var logs []models.LogPerubahanIjazah
result := config.DB.Where("ijazah_id = ?", id).Order("created_at desc").Find(&logs)
```

Menampilkan semua riwayat perubahan milik ijazah_id
Urutan ditampilkan dari yang terbaru ke terlama

3. Jika Gagal, Kembalikan Error

```go
if result.Error != nil {
    c.JSON(http.StatusInternalServerError, gin.H{
        "message": "Gagal mengambil log perubahan ijazah",
        "error":   result.Error.Error(),
    })
    return
}
```

4. Kirim Log ke Client

```go
c.JSON(http.StatusOK, gin.H{
    "message": "Berhasil mengambil log perubahan ijazah",
    "data":    logs,
})
```

🔗 Fungsi & File Terkait

| Fungsi/Objek              | File                         | Deskripsi                           |
| ------------------------- | ---------------------------- | ----------------------------------- |
| models.LogPerubahanIjazah | models/logPerubahanIjazah.go | Model berisi data riwayat perubahan |
| ijazah_id                 | FK                           | Mengacu ke data_ijazah.id           |
| config.DB                 | config/config.go             | GORM database handler               |
| c.Param("id")             | Gin                          | Ambil ID dari route URL             |
| Order("created_at desc")  | GORM                         | Sortir log terbaru ke paling lama   |

🧠 Catatan Edukatif
Penyimpanan log edit adalah praktik terbaik untuk audit trail
Format tabel log_perubahan_ijazah seharusnya mencakup:

- ijazah_id
- field_yang_diubah
- nilai_lama
- nilai_baru
- diubah_oleh
- created_at

Bisa digunakan untuk:

- Melihat siapa yang melakukan perubahan
- Kapan perubahan dilakukan
- Apa yang diubah dan dari mana ke mana

🔐 Keamanan

- Endpoint ini membuka semua riwayat perubahan, pastikan dibatasi hanya untuk pengguna berwenang seperti admin atau staff tertentu
- Sebaiknya dilindungi dengan middleware berbasis JWT/role check

# 📂 Controller: `restoreBatchIjazahController.go`

Controller ini berfungsi untuk **mengembalikan banyak ijazah sekaligus** dari status _"trash"_ (dihapus sementara) kembali ke status aktif. Biasanya digunakan saat pengguna ingin memulihkan arsip-arsip yang sebelumnya dihapus dalam batch.

---

## 🧠 Fungsi Utama

### `RestoreBatchIjazah(c *gin.Context)`

#### 📋 Tujuan

Mengembalikan kumpulan data ijazah yang sebelumnya ditandai sebagai "dihapus" (melalui kolom `deleted_at`) kembali ke keadaan aktif (normal).

---

## 🔄 Langkah Eksekusi

### 1. Ambil Data ID dari Request

```go
var request struct {
    IDs []uint `json:"ids"`
}
```

ID yang dikirim frontend berupa array ids dalam format JSON

2. Bind JSON ke Struct

```go
if err := c.ShouldBindJSON(&request); err != nil {
    c.JSON(http.StatusBadRequest, gin.H{
        "message": "Format permintaan tidak valid",
    })
    return
}
```

Validasi awal: jika request tidak bisa di-bind ke format JSON yang diharapkan

3. Update Kolom deleted_at Menjadi NULL

````go
result := config.DB.Model(&models.DataIjazah{}).
    Where("id IN ?", request.IDs).
    Update("deleted_at", nil)
    ```
Inilah inti dari proses restore: kolom deleted_at yang sebelumnya berisi waktu penghapusan di-nul-kan untuk mengembalikan status aktif
Dijalankan untuk seluruh id dalam array

4. Kirim Respons ke Client
```go
if result.Error != nil {
    c.JSON(http.StatusInternalServerError, gin.H{
        "message": "Gagal mengembalikan data ijazah",
    })
    return
}

c.JSON(http.StatusOK, gin.H{
    "message": "Data ijazah berhasil dikembalikan",
})
````

🔗 Fungsi & File Terkait

| Fungsi/Objek                     | File                 | Deskripsi                                                |
| -------------------------------- | -------------------- | -------------------------------------------------------- |
| models.DataIjazah                | models/dataIjazah.go | Model utama arsip ijazah                                 |
| ShouldBindJSON()                 | Gin                  | Parse dan validasi request JSON                          |
| config.DB.Model(...).Update(...) | GORM                 | Update data dalam batch berdasarkan array ID             |
| Soft Delete                      | GORM Feature         | Memanfaatkan kolom deleted_at untuk sistem recycle/trash |

🧠 Catatan Edukatif

- Soft delete dengan deleted_at adalah pendekatan yang aman karena tidak menghapus data secara permanen.
- Menggunakan Update("deleted_at", nil) adalah cara yang benar untuk melakukan restore terhadap data yang dihapus sementara.

Bisa dikembangkan untuk:

- Log aktivitas restore
- Validasi apakah id yang diminta benar-benar berada dalam status deleted

🔐 Keamanan

- Endpoint ini tidak dilindungi autentikasi pada skrip asli — sebaiknya hanya admin atau role tertentu yang diizinkan mengakses fungsi restore batch.
- Jika tidak dibatasi, semua user bisa melakukan restore data milik siapa pun.
