# Pemetaan Autentikasi & Otorisasi (Authentication & Authorization Map)

## Status

Status Audit: COMPLETED — analisis skema JWT, middleware autentikasi, otorisasi RBAC, dan integrasi frontend selesai diaudit

## Alur Autentikasi Terkonfirmasi (Confirmed Authentication Flow)

```mermaid
sequenceDiagram
    participant Browser
    participant Next as Next.js /api/auth/login
    participant Gin as Go POST /api/login
    participant DB as MySQL users
    Browser->>Next: name, password
    Next->>Gin: JSON POST /api/login
    Gin->>DB: case-insensitive name lookup
    DB-->>Gin: User + bcrypt hash
    Gin->>Gin: bcrypt compare; sign HS256 JWT (24h exp)
    Gin-->>Next: token + basic user fields
    Next-->>Browser: httpOnly token and role cookies
```

### Backend

- `POST /api/login` melakukan binding terhadap `name` dan `password`, melakukan query ke `users` dengan `LOWER(name) = ?`, membandingkan hash bcrypt, dan menerbitkan HS256 JWT dengan `user_id`, `role`, dan `exp` selama 24 jam (`backend/controllers/authController.go`).
- `AuthMiddleware` menerima `Authorization: Bearer <token>`, atau query parameter `auth` hanya jika header tidak ada. Middleware ini memvalidasi HMAC JWT menggunakan `JWT_SECRET`, mengambil data pengguna berdasarkan `user_id` dari basis data, serta menetapkan `user`/`role` yang diperoleh dari basis data ke dalam context Gin (`backend/middleware/authMiddleware.go`).
- Claims `role` pada JWT tidak digunakan sebagai sumber otorisasi akhir; `role` diambil langsung dari pengguna yang diperoleh dari basis data, yang merupakan karakteristik konsistensi yang positif (TERKONFIRMASI).

### Lapisan Frontend / BFF (Frontend / BFF Layer)

- `frontend/src/app/api/auth/login/route.js` meneruskan login ke backend, mengekstrak token, dan menetapkan cookie `token` dan `role` sebagai HTTP-only. Cookie `secure` hanya diaktifkan di lingkungan produksi, dan `sameSite` bernilai `lax`.
- Rute ini menetapkan `session_start` dan `last_seen` selama 30 menit namun menentukan masa berlaku cookie `token` berdasarkan JWT `exp` (hingga 30 hari, dengan token yang diterbitkan backend saat ini 24 jam). Middleware Next memperbarui `last_seen`; saat ini belum menegakkan kedaluwarsa idle (idle expiration) session-start/last-seen pada kode yang ditinjau. Ini merupakan **TERKONFIRMASI behavior gap**, dan belum menjadi kerentanan keamanan terkonfirmasi karena kedaluwarsa token di sisi server tetap ditegakkan.
- `frontend/src/middleware.js` memproteksi halaman non-publik dan seluruh rute Next `/api` menggunakan cookie token. Berkas ini mendekode `exp` tanpa memverifikasi signature untuk penanganan kedaluwarsa awal di sisi klien; verifikasi signature di backend tetap bersifat otoritatif.
- `frontend/src/utils/auth.js` masih membaca/menghapus `token` dan `role` pada `localStorage`, sedangkan rute login yang ditinjau menulis cookie HTTP-only. Alur halaman login lengkap harus diperiksa untuk memastikan apakah ini kode usang (obsolete) atau implementasi dual-storage.

## Topologi Otorisasi Terkonfirmasi (Confirmed Authorization Topology)

| Zona (Zone) | Kondisi Backend | Tujuan yang Teramati |
|---|---|---|
| Public | Tidak ada (none) | Hanya login (`POST /api/login`) |
| Authenticated | `AuthMiddleware` | Profil `GET /api/dashboard` |
| Guru zone | authenticated + `superuser`, `admin`, atau `guru` | Akses baca/unggah/edit untuk operasi dokumen siswa dan SKL terpilih |
| Admin zone | authenticated + `superuser` atau `admin` | Registrasi, pengaturan, backup/restore, master data, operasi destruktif, pengelolaan ijazah/SKL penuh, log |
| Frontend register page | cookie `role` pada middleware Next; halaman juga memeriksa localStorage | Pembatasan yang dimaksudkan untuk admin/superuser; penegakan penuh harus bergantung pada rute backend dan ditinjau sebagaimana adanya |

## Temuan Keamanan / Risiko yang Memerlukan Pemeriksaan Silang Lanjutan

| ID | Klasifikasi (Classification) | Berkas Bukti (Evidence) | Dampak / Tindak Lanjut |
|---|---|---|---|
| SEC-001 | CONFIRMED ISSUE | `backend/main.go` melakukan seeding `superuser` dengan kata sandi literal `jipau123` dan mencatatnya ke log pada pembuatan awal | Siapa pun yang dapat mengakses instance yang baru diinisialisasi dapat mengetahui kredensial istimewa ini. Memerlukan remediasi yang disetujui pemilik setelah audit. |
| SEC-002 | POTENTIAL ISSUE | `AuthMiddleware` menerima bearer token pada query parameter `auth` | String query dapat tersimpan di riwayat browser, log, proksi, dan perujuk (referrer). Periksa penggunaan aktual di frontend dan kebutuhan unduhan. |
| SEC-003 | POTENTIAL ISSUE | `backend/middleware/cors.go` memantulkan `Origin` arbitrer saat mengaktifkan kredensial (credentials) | Perlu peninjauan paparan browser/CORS dan paparan langsung backend. Cookie tampaknya dikirim ke Next.js, belum tentu Gin, tetapi reflected origin tanpa pembatasan tidak aman jika kredensial menjadi relevan. |
| SEC-004 | CONFIRMED DESIGN CONCERN | Middleware Next memercayai cookie `role` untuk pembatasan gerbang halaman/proksi | Middleware role Gin backend bersifat otoritatif untuk rute backend yang terdaftar; periksa seluruh rute proksi Next untuk penegakan lokal dan path backend langsung. |

## Berkas Bukti (Evidence)

- `backend/controllers/authController.go`
- `backend/middleware/authMiddleware.go`
- `backend/middleware/roleMiddleware.go`
- `backend/routes/authRoutes.go`
- `backend/main.go`
- `frontend/src/app/api/auth/login/route.js`
- `frontend/src/app/api/auth/logout/route.js`
- `frontend/src/middleware.js`
- `frontend/src/utils/auth.js`

