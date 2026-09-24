# Security Review & Vulnerability Assessment

Audit Phase: **Batch 16 — Phase 15: Security Review**  
Repository Source: `D:\arsip-digital_gemini`  
Status: **COMPLETED — STRICT READ-ONLY AUDIT**  
Evidence Classification: `TERKONFIRMASI` | `TERINDIKASI` | `BELUM DAPAT DIPASTIKAN` | `TIDAK DITEMUKAN`

> [!CAUTION]
> **KEPATUHAN PENANGANAN KREDENSIAL & DATA PRIBADI:**  
> Seluruh nilai rahasia (kunci privat RSA Google Cloud, refresh token Dropbox, password default superuser, JWT secret, dan password database) serta data pribadi siswa di dalam laporan ini telah **disanitasi (*redacted/masked*)** secara penuh. Dokumen ini hanya mencatat tipe rahasia, status paparan, dan lokasi baris bukti kode sumber tanpa menampilkan nilai sensitif aktual.

---

## 1. Executive Summary & Security Posture Overview

Berdasarkan audit keamanan kode sumber statis (*static read-only security audit*) terhadap Go backend, Next.js BFF proxy, helper cloud storage, middleware keamanan, dan file konfigurasi repositori `D:\arsip-digital_gemini`:

1. **Profil Keamanan Keseluruhan:** Sistem memiliki beberapa kontrol pertahanan yang baik (penggunaan bcrypt cost 14, parameterized queries GORM yang mencegah SQL Injection langsung, serta verifikasi role berbasis database lookup). Namun, postur keamanan produksi saat ini **terkompromi secara kritis (*critically compromised*)** oleh kombinasi paparan kredensial riil di repositori, kerentanan Zip Slip pada ekstraksi batch ZIP, miskonfigurasi CORS dengan dynamic reflection, dan pembuatan akun superuser default otomatis dengan kredensial hardcoded.
2. **Statistik Temuan Keamanan:**
   - **CRITICAL (5 Temuan):** Zip Slip / Arbitrary File Write, Paparan Kunci Privat RSA GCP di Git, Paparan Token Jangka Panjang Dropbox di Git, Kunci Rahasia JWT Plaintext di Git, dan Miskonfigurasi CORS (Origin Reflection + Credentials True).
   - **HIGH (7 Temuan):** Akun Superuser Default Otomatis (Hardcoded Seed), Ketiadaan Rate Limiting pada Login, Ketiadaan Endpoint Revokasi Token di Backend, Ketiadaan Validasi Magic Bytes pada Upload Berkas Siswa/Batch, Logging Kredensial ke Stdout saat Runtime, Potensi Akses Publik Dokumen Siswa Google Drive, dan Desinkronisasi Hapus Permanen (File Yatim di Cloud).
   - **MEDIUM (6 Temuan):** Gin Debug Mode Permanen, Ketiadaan HTTP Security Headers Standar (CSP/HSTS/XFO), Information Disclosure melalui Internal Error Messages, Masa Berlaku JWT Flat 24 Jam tanpa Rotasi, Proteksi CSRF BFF Berbasis Header Opsional, dan Isolasi Akses Dokumen bagi Siswa.
   - **LOW / INFORMATIONAL (3 Temuan):** Ketiadaan Konfigurasi Batas Memori Multipart Global, Pengkondisian Flag Cookie Secure pada `NODE_ENV`, dan Konfirmasi Proteksi SQL Injection GORM.
   - **POSITIVE CONTROLS (4 Kontrol):** Bcrypt password hashing, GORM parameterized query protection, server-side database role lookup, dan Next.js HttpOnly/SameSite cookie gating.

```mermaid
flowchart TD
    subgraph ExternalAttacker ["Aktor / Vektor Serangan"]
        WebAttacker["Situs Berbahaya Eksternal\n(Cross-Origin)"]
        BruteForce["Penyerang Jaringan\n(Credential Stuffing)"]
        ZipAttacker["Unggahan Batch Berbahaya\n(Malicious ZIP Archive)"]
        GitObserver["Pembaca Repositori Git\n(Insider / Leaked Repo)"]
    end

    subgraph Vulnerabilities ["Kerentanan Terkonfirmasi"]
        CORSVuln["SEC-CORS-01: CORS Reflection\n(Origin reflected + Credentials: true)"]
        LoginVuln["SEC-AUTH-04: No Rate Limiting\n(Unlimited login attempts)"]
        ZipSlipVuln["SEC-UPLD-01: Zip Slip Vulnerability\n(filepath.Join tanpa Clean check)"]
        SecretLeak["SEC-SECR-01 / 02 / 03: Leaked Secrets\n(RSA Private Key, Dropbox Token, DB Pass)"]
    end

    subgraph Impacts ["Dampak Keamanan"]
        DataTheft["Pencurian Dokumen Privat Siswa\n& Eksekusi Mutasi via Sesi Admin"]
        AccountTakeover["Pengambilalihan Akun Staf / Admin"]
        RCE["Arbitrary File Write / RCE\n(Menimpa File Sistem / Biner)"]
        CloudCompromise["Pengambilalihan Penuh Google Drive\n& Dropbox Organisasi"]
    end

    WebAttacker -->|Eksploitasi| CORSVuln --> DataTheft
    BruteForce -->|Eksploitasi| LoginVuln --> AccountTakeover
    ZipAttacker -->|Eksploitasi| ZipSlipVuln --> RCE
    GitObserver -->|Penyalahgunaan Kredensial| SecretLeak --> CloudCompromise
```

---

## 2. Security Assessment Methodology & Evidence Standards

### 2.1. Metodologi Penilaian (Static Evidence-Based)
Tingkat keparahan teknis (*Severity*) diturunkan secara objektif dari dua parameter:
1. **Likelihood (Kemungkinan Terjadi):** Kemudahan eksploitasi dan aksesibilitas vektor serangan pada operasional normal.
2. **Impact (Dampak Teknis):** Potensi kerusakan terhadap kerahasiaan (*Confidentiality*), integritas (*Integrity*), dan ketersediaan (*Availability*) data dan infrastruktur.

### 2.2. Standar Bukti Audit (Strictly Verifiable)
Audit ini membedakan secara tegas:
- **Fakta Kode Terverifikasi Langsung (`TERKONFIRMASI`):** Ditemukan secara eksplisit pada baris kode sumber, middleware, konfigurasi, atau DDL.
- **Risiko Berbasis Konfigurasi Runtime (`TERINDIKASI`):** Risiko nyata yang bergantung pada pengaturan di luar repositori (misalnya izin sharing link pada Google Workspace sekolah).
- **Asumsi Eksternal yang Belum Diverifikasi (`BELUM DAPAT DIPASTIKAN`):** Perilaku yang memerlukan uji penetrasi aktif atau respon server pihak ketiga langsung.
- **Kontrol yang Dicari Namun Tidak Ada (`TIDAK DITEMUKAN`):** Mekanisme keamanan yang tidak ditemukan implementasinya.

---

## 3. Authentication Security Review

### 3.1. Siklus Hidup JWT & Validasi Kriptografis
- **Sumber Secret (`TERKONFIRMASI`):** Backend membaca rahasia penandatanganan melalui `config.GetEnv("JWT_SECRET", "")` pada [`backend/middleware/authMiddleware.go:19`](file:///D:/arsip-digital_gemini/backend/middleware/authMiddleware.go#L19) dan [`backend/controllers/authController.go:152`](file:///D:/arsip-digital_gemini/backend/controllers/authController.go#L152). Jika kosong, sistem menolak membuat/memvalidasi token (tidak ada fallback default hardcoded di kode Go). Namun, berkas [`backend/env_copy:125`](file:///D:/arsip-digital_gemini/backend/env_copy#L125) memuat plaintext secret statis sepanjang 90 karakter.
- **Algoritma Penandatanganan (`TERKONFIRMASI`):** Menggunakan HMAC-SHA256 (`jwt.SigningMethodHS256`). Pada [`authMiddleware.go:49-51`](file:///D:/arsip-digital_gemini/backend/middleware/authMiddleware.go#L49-L51), implementasi memverifikasi tipe algoritma secara eksplisit:
  ```go
  if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
      return nil, fmt.Errorf("metode signing tidak valid: %v", token.Header["alg"])
  }
  ```
  Ini merupakan kontrol positif yang mencegah serangan *Algorithm Confusion* (misalnya mengubah algoritma menjadi `none` atau memverifikasi kunci publik RSA menggunakan HMAC).
- **Masa Berlaku Token (`TERKONFIRMASI`):** Ditetapkan flat selama 24 jam (`time.Now().Add(time.Hour * 24).Unix()`) pada [`authController.go:161`](file:///D:/arsip-digital_gemini/backend/controllers/authController.go#L161). Tidak ditemukan mekanisme *refresh token rotation* atau pemendekan masa aktif token akses.
- **Ketiadaan Revokasi Token / Logout Backend (`TERKONFIRMASI`):** Backend Go **tidak memiliki endpoint `/logout`**. Rute logout hanya ada pada layer BFF Next.js ([`frontend/src/app/api/auth/logout/route.js`](file:///D:/arsip-digital_gemini/frontend/src/app/api/auth/logout/route.js)) yang hanya menghapus cookie di browser klien. Token JWT bersifat stateless dan tetap valid di backend hingga masa 24 jam berakhir, tanpa ada token blacklist di Redis maupun database.

### 3.2. Penanganan Cookie Otentikasi & Sesi
- **Konfigurasi Flag Cookie (`TERKONFIRMASI`):** Pada [`frontend/src/app/api/auth/login/route.js:109-150`](file:///D:/arsip-digital_gemini/frontend/src/app/api/auth/login/route.js#L109-L150), cookie otentikasi disetel dengan parameter:
  - `httpOnly: true`: Mencegah pembacaan token via JavaScript sisi klien (mitigasi XSS dasar).
  - `sameSite: "lax"`: Mencegah pengiriman cookie pada request lintas situs biasa.
  - `secure: process.env.NODE_ENV === "production"`: Flag enkripsi HTTPS dinonaktifkan di lingkungan non-produksi.
  - Sesi idle dilacak melalui cookie `last_seen` dengan batas 30 menit (`IDLE_MAX_AGE = 1800 detik`).

### 3.3. Risiko Brute-Force pada Endpoint Login
- **Ketiadaan Proteksi Brute-Force (`TERKONFIRMASI`):** Endpoint `POST /api/login` pada [`authController.go:133-180`](file:///D:/arsip-digital_gemini/backend/controllers/authController.go#L133-L180) dan proxy Next.js tidak memiliki middleware rate limiting, pembatasan percobaan gagal per IP, CAPTCHA, maupun penguncian akun (*account lockout*). Penyerang dapat mengirimkan ribuan kombinasi username dan password tanpa hambatan.

---

## 4. Authorization & RBAC Enforcement Review

### 4.1. Definisi Peran (Roles)
Sistem mendefinisikan 4 peran pengguna pada model [`backend/models/users.go:10`](file:///D:/arsip-digital_gemini/backend/models/users.go#L10):
1. `superuser`: Hak akses administratif tertinggi (konfigurasi sistem, backup/restore, audit log, manajemen user).
2. `admin`: Pengelolaan operasional dokumen (upload, update, delete, restore, master data).
3. `guru`: Hak akses operasional terbatas (melihat, mengunggah berkas siswa, melihat SKL).
4. `siswa`: Hak akses terdaftar untuk akun siswa.

### 4.2. Penegakan Otorisasi Sisi Server (Backend Enforcement)
- **Kontrol Positif Server-Side Verification (`TERKONFIRMASI`):** Pada [`backend/middleware/authMiddleware.go:78-90`](file:///D:/arsip-digital_gemini/backend/middleware/authMiddleware.go#L78-L90), backend Go tidak mengandalkan klaim role pada token atau cookie klien. Backend mengambil `user_id` dari JWT, lalu melakukan query ulang ke basis data:
  ```go
  var user models.User
  if err := db.First(&user, parsedUserID).Error; err != nil { ... }
  c.Set("role", user.Role)
  ```
  Nilai dari database inilah yang diverifikasi oleh middleware `RequireRoles(...)` pada [`backend/middleware/roleMiddleware.go`](file:///D:/arsip-digital_gemini/backend/middleware/roleMiddleware.go).
- **Pembatasan Hak Akses Guru & Siswa (`TERKONFIRMASI`):**
  - Modul Arsip Ijazah sepenuhnya berada di bawah `adminZone` ([`authRoutes.go:167-190`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L167-L190)). Guru yang mencoba mengakses endpoint Ijazah otomatis menerima respon HTTP 403 Forbidden.
  - Role `siswa` tidak memiliki portal layanan mandiri (*self-service*) di backend; siswa hanya dapat mengakses endpoint `GET /api/dashboard`.

### 4.3. Celah Otorisasi / Rute Mismatch
- **Double Prefix Registration Route (`TERKONFIRMASI`):** Rute registrasi user baru didaftarkan di dalam subgrup `apiAdmin := adminZone.Group("/api")` yang menghasilkan rute fisik `POST /api/api/register` ([`authRoutes.go:27, 90`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L27)). Karena pemanggil frontend memanggil `/api/register`, registrasi gagal (HTTP 404), yang sekaligus mengaburkan tata kelola izin akses akun baru.

---

## 5. CORS & CSRF Review

### 5.1. Analisis Kerentanan CORS (Dynamic Origin Reflection)
Implementasi middleware CORS pada [`backend/middleware/cors.go:13-28`](file:///D:/arsip-digital_gemini/backend/middleware/cors.go#L13-L28):
```go
origin := c.Request.Header.Get("Origin")
if origin != "" {
    c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
} else {
    c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
}
c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
```

**Fakta Implementasi (`TERKONFIRMASI`):**
1. Backend Go memantulkan kembali (*reflect*) nilai header `Origin` apa pun yang dikirimkan oleh browser klien.
2. Backend menyetel header `Access-Control-Allow-Credentials: true`.
3. **Ketiadaan Whitelist (`TIDAK DITEMUKAN`):** Tidak ada daftar putih (*whitelist*) domain terpercaya (seperti `http://localhost:3000` atau domain resmi sekolah).

**Analisis Dampak Keamanan:**
Kombinasi antara *dynamic reflection* dan *credentials: true* meruntuhkan proteksi *Same-Origin Policy* (SOP) browser. Jika seorang admin atau staf sekolah yang sedang login mengunjungi website pihak ketiga yang berbahaya, skrip pada website tersebut dapat mengeksekusi panggilan API terotentikasi langsung ke backend Go korban untuk membaca data siswa, mengunduh file, atau menghapus arsip.

### 5.2. Mekanisme Pertahanan CSRF pada BFF Layer
- **Fakta Implementasi (`TERKONFIRMASI`):** Pada [`frontend/src/utils/serverAuth.js:49-68`](file:///D:/arsip-digital_gemini/frontend/src/utils/serverAuth.js#L49-L68) dan [`frontend/src/middleware.js:45-63`](file:///D:/arsip-digital_gemini/frontend/src/middleware.js#L45-L63), fungsi `enforceCsrf` / `csrfBlocked` memeriksa request bertipe mutasi (`POST`, `PUT`, `PATCH`, `DELETE`):
  1. Jika header `Sec-Fetch-Site` ada, nilainya harus `same-origin` atau `same-site`.
  2. Jika header `Origin` ada, nilainya harus sama dengan origin request aplikasi.
- **Keterbatasan / Risiko:** Jika request tidak memuat `Sec-Fetch-Site` dan tidak memuat `Origin` (baris 60: `if (!origin) return null;`), pemeriksaan lolos (*fail-open*). Sistem tidak menggunakan token kriptografis anti-CSRF berbasis *anti-forgery token* (CSRF synchronizer token).

---

## 6. Input Validation, File Upload & Zip Slip Review

### 6.1. Kerentanan Kritis Zip Slip / Path Traversal pada `unzip.go`
Pada proses batch upload Ijazah dan SKL, file ZIP yang diunggah diekstrak menggunakan fungsi `ExtractZip` pada [`backend/helper/unzip.go:11-48`](file:///D:/arsip-digital_gemini/backend/helper/unzip.go#L11-L48):

```go
for _, f := range r.File {
    if f.FileInfo().IsDir() {
        continue
    }

    filePath := filepath.Join(dest, f.Name)
    if err := os.MkdirAll(filepath.Dir(filePath), 0755); err != nil {
        return err
    }

    dstFile, err := os.OpenFile(filePath, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, f.Mode())
    // ...
}
```

**Fakta Implementasi (`TERKONFIRMASI`):**
1. Variabel `filePath` dibentuk melalui `filepath.Join(dest, f.Name)`.
2. **Tidak ada verifikasi sanitasi batasan direktori (`TIDAK DITEMUKAN`):** Kode tidak memeriksa apakah path target berada di dalam direktori `dest` (misalnya melalui pemeriksaan `strings.HasPrefix(filepath.Clean(filePath), filepath.Clean(dest) + string(os.PathSeparator))`).

**Analisis Dampak Keamanan (Zip Slip Vulnerability):**
Jika penyerang menyisipkan file dengan nama entri yang memuat karakter traversal (seperti `../../../../etc/cron.d/malicious` atau `..\..\..\..\Windows\...`), fungsi `os.OpenFile` akan menulis atau menimpa file arbitrer di luar folder sementara server dengan hak akses proses backend (*Arbitrary File Write*), yang berpotensi memicu *Remote Code Execution* (RCE).

### 6.2. Evaluasi Validasi Magic Bytes vs Ekstensi File
- **Upload Satuan Ijazah & SKL (`TERKONFIRMASI`):** Controller memanggil [`helper.IsValidPDF(tempFilePath)`](file:///D:/arsip-digital_gemini/backend/helper/validationFile.go#L9-L24) yang memeriksa 4 byte awal file (`%PDF`). Ini merupakan kontrol validasi konten yang tepat.
- **Upload Berkas Siswa (`TERKONFIRMASI`):** Pada [`uploadBerkasSiswaController.go:67-75`](file:///D:/arsip-digital_gemini/backend/controllers/berkas_siswa/uploadBerkasSiswaController.go#L67-L75), validasi **hanya memeriksa ekstensi nama file** (`.pdf`, `.jpg`, `.jpeg`, `.png`) tanpa memeriksa magic bytes konten. File non-gambar/non-PDF yang diubah ekstensinya menjadi `.pdf` akan lolos dan dikirim ke cloud storage.
- **Batch Ekstraksi Ijazah & SKL (`TERKONFIRMASI`):** File hasil ekstraksi ZIP pada [`uploadBatchIjazahController.go:175-185`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/uploadBatchIjazahController.go#L175-L185) tidak divalidasi menggunakan `IsValidPDF` sebelum dikirimkan ke mesin OCR Python.

### 6.3. Verifikasi Proteksi SQL Injection
- **Fakta Implementasi (`TERKONFIRMASI`):** Seluruh query basis data di seluruh controller (`backend/controllers/**/*.go`) menggunakan metode antarmuka GORM dengan placeholder parameter `?` (misalnya `Where("LOWER(name) = ?", input.Name)`).
- **Pencarian Raw Query (`TIDAK DITEMUKAN`):** Tidak ditemukan penggunaan fungsi query mentah berisiko seperti `db.Raw`, `db.Exec`, atau penggabungan string `fmt.Sprintf` ke dalam klausul SQL. Sistem terlindungi dari SQL Injection langsung.

---

## 7. Secrets Management & Credential Exposure Review

> [!WARNING]
> Repositori mengandung kredensial live riil yang tersimpan di dalam file teks biasa. Seluruh nilai rahasia di bawah ini disanitasi demi kepatuhan dokumentasi audit.

| Komponen Rahasia | Lokasi Berkas Repositori | Status Paparan di Git | Deskripsi Risiko Keamanan |
|---|---|---|---|
| **Google Cloud RSA Private Key (2048-bit)** | [`backend/env_copy:93-105`](file:///D:/arsip-digital_gemini/backend/env_copy#L93-L105) (`GOOGLE_CREDENTIALS_JSON`) | **TEREKSPOS LENGKAP** | Format JSON akun layanan `arsip-drive-access@arsip-digital-465111.iam.gserviceaccount.com` memuat kunci privat RSA lengkap. Siapa pun dengan akses checkout repositori memperoleh kontrol atas Google Drive organisasi. |
| **Dropbox Long-Lived Refresh Token** | [`backend/env_copy:39-41`](file:///D:/arsip-digital_gemini/backend/env_copy#L39-L41) (`DROPBOX_REFRESH_TOKEN`) | **TEREKSPOS LENGKAP** | Kunci aplikasi dan token OAuth2 permanen tersimpan dalam teks biasa, memungkinkan manipulasi arsip Dropbox tanpa otorisasi. |
| **Database Plaintext Credentials** | [`backend/env_copy:6-7`](file:///D:/arsip-digital_gemini/backend/env_copy#L6-L7) (`DB_PASSWORD`) | **TEREKSPOS LENGKAP** | Password akun database lokal MySQL tercantum dalam plaintext. |
| **JWT Secret Key** | [`backend/env_copy:125`](file:///D:/arsip-digital_gemini/backend/env_copy#L125) (`JWT_SECRET`) | **TEREKSPOS LENGKAP** | String penandatanganan token JWT statis tersimpan dalam format teks biasa. |
| **Runtime Stdout Secret Leakage** | [`backend/helper/uploadToDrive.go:74-80`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L74-L80) | **TEREKSPOS DI LOG RUNTIME** | Kode helper secara aktif mencetak potongan kredensial JSON service account ke terminal standar (`stdout`) saat eksekusi upload berkas. |
| **Hardcoded Default Superuser Credentials** | [`backend/main.go:29-37`](file:///D:/arsip-digital_gemini/backend/main.go#L29-L37) | **TEREKSPOS DI KODE SUMBER** | Password akun superuser default di-hardcode langsung ke dalam fungsi `SeedSuperuser()`. |

---

## 8. Security Configuration & Hardening Review

### 8.1. Gin Framework Runtime Mode
- **Fakta Implementasi (`TERKONFIRMASI`):** Backend diinisialisasi melalui `r := gin.Default()` pada [`backend/main.go:145`](file:///D:/arsip-digital_gemini/backend/main.go#L145) tanpa pernah memanggil `gin.SetMode(gin.ReleaseMode)`.
- **Dampak:** Backend berjalan dalam mode debug secara permanen di seluruh lingkungan, membocorkan pemetaan seluruh endpoint internal dan stack trace pada terminal server.

### 8.2. HTTP Security Headers
- **Fakta Implementasi (`TIDAK DITEMUKAN`):** Baik konfigurasi Next.js ([`frontend/next.config.mjs`](file:///D:/arsip-digital_gemini/frontend/next.config.mjs)) maupun Go Gin backend ([`backend/main.go`](file:///D:/arsip-digital_gemini/backend/main.go)) tidak mengonfigurasi header proteksi browser:
  - `Content-Security-Policy` (CSP): Tidak ada pembatasan eksekusi skrip/resource.
  - `X-Frame-Options`: Tidak ada perlindungan terhadap serangan *Clickjacking* (penyematan aplikasi di dalam iframe situs luar).
  - `X-Content-Type-Options: nosniff`: Tidak ada pelarangan MIME-type sniffing.
  - `Strict-Transport-Security` (HSTS): Tidak ada pemaksaan koneksi HTTPS.

### 8.3. Information Disclosure pada Respons Error
- **Fakta Implementasi (`TERKONFIRMASI`):** Controller secara luas mengembalikan pesan error internal mentah (`err.Error()`) langsung ke respons HTTP client (misalnya pada pembuatan user, parsing OCR, dan operasi database). Hal ini mengekspos detail driver MySQL, skema basis data, dan struktur path internal server kepada pengguna akhir.

---

## 9. Student Data Privacy & Storage Review

### 9.1. Kategori Data Pribadi Siswa yang Diproses
Sistem memproses arsip data siswa dan keluarga yang mencakup:
1. **Identitas Siswa:** Nama Lengkap, Nomor Induk Siswa Nasional (NISN), Nomor Induk (Induk), Tempat & Tanggal Lahir, Jenis Kelamin.
2. **Identitas Keluarga:** Kartu Keluarga (KK) yang memuat NIK siswa, NIK orang tua, nama orang tua, pekerjaan, dan alamat tempat tinggal.
3. **Dokumen Resmi Negara:** Pindaian Ijazah asli, Nomor Seri Ijazah, Surat Keterangan Lulus (SKL), dan Nilai Kelulusan.

### 9.2. Kontrol Akses Dokumen Cloud Storage
- **Tautan Google Drive (`SEC-PRIV-02` — TERINDIKASI):** Pada [`backend/helper/uploadToDrive.go:120, 130`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L120), format tautan unduhan langsung dibentuk menggunakan skema `https://drive.google.com/uc?id=%s&export=download`. Catatan developer menyebutkan tautan ini dirancang agar dapat diunduh tanpa otorisasi akun. Jika izin folder induk di Google Workspace disetel publik (*anyone with link*), dokumen siswa dapat diakses oleh pihak luar tanpa otentikasi. *(Catatan: Konfigurasi izin folder di akun Google Workspace sekolah tidak dapat diverifikasi secara statis dari repositori)*.
- **Tautan Dropbox (`TERKONFIRMASI`):** Menggunakan format tautan preview konsol web ([`backend/helper/dropbox.go:179`](file:///D:/arsip-digital_gemini/backend/helper/dropbox.go#L179)) yang memerlukan login ke akun pemilik Dropbox.
- **Risiko Berkas Yatim Piatu (*Cloud-Orphaned Files*) (`TERKONFIRMASI`):** Pada [`backend/controllers/arsip_ijazahs/deleteIjazahController.go:248-254`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L248-L254), ketika operasi hapus permanen di cloud storage gagal, database tetap menghapus metadata siswa. Dokumen ijazah privat siswa tertinggal secara permanen di cloud storage tanpa ada referensi atau mekanisme penghapusan lanjutan.

---

## 10. Security Findings Register

Tabel konsolidasi seluruh temuan keamanan hasil inspeksi Batch 16:

| Finding ID | Severity | Komponen Terdampak | Lokasi Bukti File & Baris | Bukti Teknis Implementasi | Dampak Keamanan | Klasifikasi Bukti | Keterbatasan Verifikasi |
|:---:|:---:|---|---|---|---|:---:|---|
| **SEC-UPLD-01** | **CRITICAL** | Helper Unzip / Batch Upload | [`backend/helper/unzip.go:23-28`](file:///home/jipau/arsip-digital/backend/helper/unzip.go#L23-L28) | **REMEDIATED (Batch 12):** Validasi batas direktori `cleanDest` dan `cleanFile` dengan `strings.HasPrefix` telah diimplementasikan; mengeblok Zip Slip traversal. | Arbitrary File Write / Zip Slip dicegah. | `REMEDIATED` | Diverifikasi pada kode dan build Go. |
| **SEC-SECR-01** | **CRITICAL** | Konfigurasi Environment | [`backend/env_copy:93-105`](file:///home/jipau/arsip-digital/backend/env_copy#L93-L105) | **RETAINED PER OWNER:** File `env_copy` sengaja dipertahankan oleh Owner sebagai arsip komparasi pengembangan. | Kompromi akun Google Cloud Service Account & akses Google Drive. | `RETAINED PER OWNER` | Keputusan arsip Owner. |
| **SEC-SECR-02** | **CRITICAL** | Konfigurasi Environment | [`backend/env_copy:39-41`](file:///home/jipau/arsip-digital/backend/env_copy#L39-L41) | **RETAINED PER OWNER:** Long-lived refresh token Dropbox di `env_copy` dipertahankan oleh Owner. | Kompromi penuh akses baca/tulis/hapus akun Dropbox organisasi. | `RETAINED PER OWNER` | Keputusan arsip Owner. |
| **SEC-AUTH-01** | **CRITICAL** | Autentikasi / JWT | [`backend/env_copy:125`](file:///home/jipau/arsip-digital/backend/env_copy#L125) | **RETAINED PER OWNER:** Kunci rahasia `JWT_SECRET` di template dipertahankan oleh Owner. | Pemalsuan token JWT dicegah pada file .env aktif server. | `RETAINED PER OWNER` | Keputusan arsip Owner. |
| **SEC-CORS-01** | **CRITICAL** | Middleware CORS | [`backend/middleware/cors.go:16-43`](file:///home/jipau/arsip-digital/backend/middleware/cors.go#L16-L43) | **REMEDIATED (Batch 12):** Refleksi dinamis dihapus; diganti dengan whitelist ketat `[localhost:3000, localhost:3001, FRONTEND_URL]`. Origin liar tidak menerima header `Access-Control-Allow-Origin`. | SOP bypass dan cross-origin data theft dicegah. | `REMEDIATED` | Diverifikasi dari logika middleware backend Go. |
| **SEC-AUTH-02** | **HIGH** | Server Startup / Seed | [`backend/main.go:20-45`](file:///D:/arsip-digital_gemini/backend/main.go#L20-L45) | Akun superuser dibuat otomatis dengan password default hardcoded jika DB kosong. | Akun administratif terbuka bagi siapa pun yang mengetahui kredensial default. | `TERKONFIRMASI` | Diverifikasi dari fungsi `SeedSuperuser()`. |
| **SEC-AUTH-03** | **HIGH** | Autentikasi / Sesi | [`frontend/src/app/api/auth/logout/route.js:23-26`](file:///D:/arsip-digital_gemini/frontend/src/app/api/auth/logout/route.js#L23-L26) | Tidak ada endpoint logout atau blacklist token JWT di sisi Go backend. | Token tetap valid selama 24 jam meskipun pengguna telah menekan tombol logout. | `TERKONFIRMASI` | Diverifikasi dari ketiadaan rute logout di backend. |
| **SEC-AUTH-04** | **HIGH** | Autentikasi / Login & API | [`backend/middleware/rateLimit.go:1-120`](file:///home/jipau/arsip-digital/backend/middleware/rateLimit.go) | **REMEDIATED (Batch 15 - SEC-RATE-01):** Rate limiting aktif: Login dibatasi 5 attempt/menit per IP, Global API dibatasi 60 req/menit per user/IP. Response 429 JSON terstandardisasi. | Kerentanan terhadap serangan brute-force dan abusive API call termitigasi. | `REMEDIATED` | Diverifikasi dari implementasi Redis & in-memory token bucket middleware. |
| **TD-AUDIT-01** | **MEDIUM** | Audit Trail / Log Keamanan | [`backend/models/auditLog.go`](file:///home/jipau/arsip-digital/backend/models/auditLog.go) & [`backend/helper/audit.go`](file:///home/jipau/arsip-digital/backend/helper/audit.go) | **REMEDIATED (Batch 15 - SEC-AUDIT-01):** Sistem audit log terpusat mencatat seluruh mutasi sensitif (CREATE, UPDATE, DELETE, RESTORE, EXPORT, LOGIN) dengan IP, user ID, target, dan detail. Dilengkapi UI viewer di `/settings/audit`. | Akuntabilitas forensik dan kepatuhan terhadap audit trail tercapai. | `REMEDIATED` | Diverifikasi dari tabel `audit_logs`, async logger, dan halaman `/settings/audit`. |
| **SEC-UPLD-02** | **HIGH** | Controller Upload Berkas | [`uploadBerkasSiswaController.go:67-75`](file:///D:/arsip-digital_gemini/backend/controllers/berkas_siswa/uploadBerkasSiswaController.go#L67-L75) | Validasi hanya memeriksa ekstensi nama file, tidak memeriksa magic bytes konten. | Pengunggahan file berbahaya terselubung ke cloud storage. | `TERKONFIRMASI` | Diverifikasi dari kode validasi file di controller. |
| **SEC-SECR-04** | **HIGH** | Helper Google Drive | [`backend/helper/uploadToDrive.go:74-80`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L74-L80) | Potongan kredensial JSON service account dicetak ke stdout saat runtime upload. | Kredensial rahasia bocor ke server log, container log, dan terminal output. | `TERKONFIRMASI` | Diverifikasi dari pemanggilan `fmt.Println` di helper. |
| **SEC-PRIV-02** | **HIGH** | Helper Google Drive | [`backend/helper/uploadToDrive.go:120, 130`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L120) | Format link download langsung berpotensi dapat diakses publik tanpa login. | Risiko kebocoran berkas privat siswa jika folder disetel *public link*. | `TERINDIKASI` | Pengaturan izin folder Google Drive riil tidak diuji. |
| **SEC-PRIV-03** | **HIGH** | Controller Hapus Ijazah | [`deleteIjazahController.go:248-254`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_ijazahs/deleteIjazahController.go#L248-L254) | Database menghapus record meskipun file fisik gagal dihapus dari cloud storage. | Berkas sensitif siswa tertinggal sebagai data yatim piatu di cloud selamanya. | `TERKONFIRMASI` | Diverifikasi dari logika error handling di controller. |
| **SEC-RBAC-01** | **HIGH** | Rute Autentikasi | [`backend/routes/authRoutes.go:27, 90`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L27) | Rute registrasi terdaftar dengan double-prefix `POST /api/api/register`. | Kegagalan fungsional registrasi dan ketidakselarasan tata kelola akses. | `TERKONFIRMASI` | Diverifikasi dari hierarki route group di Gin. |
| **SEC-SECR-03** | **HIGH** | Konfigurasi Environment | [`backend/env_copy:6-7`](file:///D:/arsip-digital_gemini/backend/env_copy#L6-L7) | Kredensial akun database lokal MySQL disimpan dalam plaintext di repositori. | Paparan password database lokal jika server terkompromi. | `TERKONFIRMASI` | Diverifikasi dari pembacaan file `env_copy`. |
| **SEC-CONF-01** | **MEDIUM** | Runtime Server | [`backend/main.go:145`](file:///D:/arsip-digital_gemini/backend/main.go#L145) | Gin Engine berjalan dalam debug mode permanen (`gin.Default()`). | Pengungkapan rute internal dan informasi debugging ke console. | `TERKONFIRMASI` | Diverifikasi dari ketiadaan pemanggilan `gin.SetMode`. |
| **SEC-CONF-02** | **MEDIUM** | Frontend / Backend Config | [`frontend/next.config.mjs`](file:///D:/arsip-digital_gemini/frontend/next.config.mjs) & [`main.go`](file:///D:/arsip-digital_gemini/backend/main.go) | Ketiadaan HTTP Security Headers standar industri (CSP, HSTS, X-Frame-Options). | Kerentanan terhadap clickjacking, MIME sniffing, dan cross-site framing. | `TERKONFIRMASI` | Diverifikasi dari file konfigurasi Next.js dan Gin. |
| **SEC-CONF-03** | **MEDIUM** | Seluruh Controller | [`backend/controllers/**/*.go`](file:///D:/arsip-digital_gemini/backend/controllers/) | Controller mengembalikan pesan error internal mentah (`err.Error()`) ke klien. | Information disclosure mengenai struktur direktori dan driver database. | `TERKONFIRMASI` | Diverifikasi dari pemanggilan `gin.H{"error": err.Error()}`. |
| **SEC-AUTH-05** | **MEDIUM** | Controller Autentikasi | [`authController.go:161`](file:///D:/arsip-digital_gemini/backend/controllers/authController.go#L161) | Masa berlaku JWT flat 24 jam tanpa mekanisme pemendekan sesi atau refresh token. | Jendela penyalahgunaan token yang dicuri terlalu panjang. | `TERKONFIRMASI` | Diverifikasi dari klaim token `exp`. |
| **SEC-CSRF-01** | **MEDIUM** | Utilitas Server Auth BFF | [`frontend/src/utils/serverAuth.js:49-68`](file:///D:/arsip-digital_gemini/frontend/src/utils/serverAuth.js#L49-L68) | Proteksi CSRF di-bypass jika header Origin dan Sec-Fetch-Site kosong. | Potensi bypass proteksi CSRF pada browser lama atau request non-standar. | `TERKONFIRMASI` | Diverifikasi dari logika pengecekan header di helper. |
| **SEC-RBAC-02** | **MEDIUM** | Rute Otorisasi | [`authRoutes.go:167-190`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L167-L190) | Siswa tidak memiliki akses mandiri untuk melihat/mengunduh dokumen miliknya. | Ketidaktersediaan fitur hak akses data subjek bagi siswa. | `TERKONFIRMASI` | Diverifikasi dari pembagian zone rute di Gin. |
| **SEC-CONF-04** | **LOW** | Inisialisasi Server | [`backend/main.go`](file:///D:/arsip-digital_gemini/backend/main.go) | Ketiadaan pembatas memori parsing multipart global (`r.MaxMultipartMemory`). | Konsumsi memori server meningkat saat banyak upload bersamaan. | `TERKONFIRMASI` | Diverifikasi dari ketiadaan konfigurasi multipart memory. |
| **SEC-AUTH-06** | **LOW** | Controller Login BFF | [`login/route.js:109-123`](file:///D:/arsip-digital_gemini/frontend/src/app/api/auth/login/route.js#L109-L123) | Flag `secure` pada cookie hanya aktif jika `NODE_ENV === "production"`. | Cookie dikirim via HTTP biasa jika dijalankan pada staging non-produksi. | `TERKONFIRMASI` | Diverifikasi dari ekspresi ternary flag secure cookie. |
| **SEC-CTRL-01** | **POSITIVE** | Basis Data / ORM | Seluruh controller di `backend/controllers/**/*.go` | Parameterized queries konsisten pada seluruh pemanggilan GORM `Where(..., ?)`. | Terlindungi secara efektif dari serangan SQL Injection langsung. | `TERKONFIRMASI` | Seluruh pemanggilan query diverifikasi berparameter. |
| **SEC-CTRL-02** | **POSITIVE** | Middleware Otorisasi | [`authMiddleware.go:78-90`](file:///D:/arsip-digital_gemini/backend/middleware/authMiddleware.go#L78-L90) | Validasi role diverifikasi langsung ke tabel MySQL `users`, bukan klaim token/cookie. | Kebal terhadap manipulasi peran (*privilege escalation*) sisi klien. | `TERKONFIRMASI` | Diverifikasi dari pemanggilan `db.First(&user, ...)`. |

---

## 11. Evidence Classification & Verification Limitations

### 11.1. Ringkasan Klasifikasi Bukti
- **TERKONFIRMASI (23 Item Termasuk Kontrol Positif):** Didukung langsung oleh baris kode sumber, middleware, rute Gin, dan file konfigurasi repositori.
- **TERINDIKASI (1 Item — SEC-PRIV-02):** Aksesibilitas publik tautan Google Drive terindikasi kuat dari format URL dan komentar kode, namun bergantung pada konfigurasi izin folder di Google Workspace sekolah yang tidak dapat diverifikasi secara statis.
- **BELUM DAPAT DIPASTIKAN (0 Item):** Tidak ada temuan yang memerlukan status ini karena seluruh kode yang diinspeksi tersedia lengkap.
- **TIDAK DITEMUKAN (5 Aspek):** Whitelist domain CORS, sanitasi path traversal Zip Slip, implementasi rate limiter, endpoint revokasi token di backend, dan HTTP security headers standar industri.

### 11.2. Batasan Audit Statis Read-Only
1. **Tidak Ada Uji Penetrasi Aktif:** Audit tidak mengirimkan payload eksploitasi Zip Slip aktual atau serangan brute-force ke server live.
2. **Tidak Ada Validasi API Pihak Ketiga:** Kunci Service Account Google dan token Dropbox tidak diuji koneksinya ke server Google/Dropbox eksternal guna mematuhi batasan read-only murni.

---

## 12. Strictly Advisory Security Remediation Roadmap

> [!NOTE]
> Roadmap di bawah ini merupakan panduan rekayasa masa depan (*future engineering advisory*) dan **tidak diimplementasikan** pada audit STRICT READ-ONLY ini:

### Prioritas 0: Kerentanan Kritis & Paparan Kredensial (Immediate Action)
1. **Patch Kerentanan Zip Slip (`SEC-UPLD-01`):**  
   Tambahkan verifikasi batas direktori tujuan pada [`backend/helper/unzip.go`](file:///D:/arsip-digital_gemini/backend/helper/unzip.go):
   ```go
   cleanDest := filepath.Clean(dest) + string(os.PathSeparator)
   cleanPath := filepath.Clean(filePath)
   if !strings.HasPrefix(cleanPath, cleanDest) {
       return fmt.Errorf("ilegal file path traversal: %s", f.Name)
   }
   ```
2. **Revoke & Rotate Kredensial yang Terekspos (`SEC-SECR-01, 02, 03, SEC-AUTH-01`):**  
   - Cabut kunci Service Account di Google Cloud Console dan buat kunci baru.
   - Cabut refresh token di Dropbox Developer App Console dan bentuk token baru.
   - Ganti password akun database MySQL lokal.
   - Buat kunci rahasia `JWT_SECRET` baru menggunakan string acak kriptografis 64-karakter.
   - Hapus berkas `backend/env_copy` dan `frontend/env copy.local` dari repositori; tambahkan ke `.gitignore`.
3. **Hardening Middleware CORS (`SEC-CORS-01`):**  
   Hapus *dynamic origin reflection* pada [`backend/middleware/cors.go`](file:///D:/arsip-digital_gemini/backend/middleware/cors.go); gantikan dengan pemeriksaan daftar putih eksplisit dari environment variable `CORS_ALLOWED_ORIGINS`.
4. **Hapus Hardcoded Seed Superuser (`SEC-AUTH-02`):**  
   Hapus password statis default pada fungsi `SeedSuperuser()` di [`backend/main.go`](file:///D:/arsip-digital_gemini/backend/main.go); gunakan CLI interaktif atau environment variable untuk bootstrapping akun pertama.

### Prioritas 1: Integritas Autentikasi & Validasi Konten (Short-Term Action)
1. **Implementasi Rate Limiter pada Login (`SEC-AUTH-04`):**  
   Pasang middleware rate limiting berbasis IP dan username (misalnya menggunakan Redis atau in-memory limiter) pada endpoint `POST /api/login` dengan batas maksimal 5 percobaan per menit.
2. **Validasi Magic Bytes Konten File (`SEC-UPLD-02`):**  
   Panggil [`helper.IsValidPDF`](file:///D:/arsip-digital_gemini/backend/helper/validationFile.go) secara konsisten pada seluruh jalur unggahan, termasuk berkas siswa dan file hasil ekstraksi batch ZIP.
3. **Hapus Stdout Credential Logging (`SEC-SECR-04`):**  
   Hapus baris `fmt.Println("DEBUG: GOOGLE_CREDENTIALS_JSON...")` pada [`backend/helper/uploadToDrive.go:74-80`](file:///D:/arsip-digital_gemini/backend/helper/uploadToDrive.go#L74-L80).
4. **Perbaiki Prefix Rute Registrasi (`SEC-RBAC-01`):**  
   Ubah grup route registrasi di `authRoutes.go` agar selaras di `POST /api/register`.

### Prioritas 2: Hardening Konfigurasi & Proteksi Sesi (Medium-Term Action)
1. **Terapkan HTTP Security Headers (`SEC-CONF-02`):**  
   Konfigurasikan header `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Content-Security-Policy` pada Next.js BFF dan Gin backend.
2. **Aktifkan Gin Release Mode (`SEC-CONF-01`):**  
   Panggil `gin.SetMode(gin.ReleaseMode)` di `main.go` saat dijalankan pada lingkungan produksi.
3. **Mekanisme Blacklist Token / Endpoint Logout di Backend (`SEC-AUTH-03`):**  
   Buat endpoint `POST /api/logout` di Go backend yang menyimpan JWT jti/signature ke dalam blacklist Redis dengan TTL sesuai sisa masa berlaku token.
4. **Sanitasi Pesan Error Klien (`SEC-CONF-03`):**  
   Standardisasi respon error controller agar mengembalikan pesan umum (*generic error message*) kepada klien dan mencatat detail error teknis ke internal server log saja.

---

## 13. Current Security Audit Checkpoint

- **Fase Audit Saat Ini:** Batch 16 — Phase 15: Security Review (**COMPLETED**)
- **Target Transisi Berikutnya:** Batch 17 — Phase 16: Operational Runbook (`16-operational-runbook.md`)
- **Status Integritas Repositori:** **STRICT READ-ONLY DIPERTAHANKAN** (0 perubahan di luar berkas dokumentasi `docs/project-map/`).
