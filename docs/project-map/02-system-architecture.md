# Arsitektur Sistem (System Architecture)

## Rekonstruksi Saat Ini — Awal (Preliminary)

Diagram ini hanya mencatat hubungan tingkat registrasi yang telah terkonfirmasi. Perilaku kontroler, storage, OCR, Redis, dan basis data akan diperluas setelah implementasinya ditinjau.

```mermaid
flowchart TD
    U[User] --> FE[Next.js frontend\nfrontend/]
    FE --> NAPI[Next.js route handlers\nfrontend/src/app/api]
    NAPI -->|HTTP, expected proxy relationship\nrequires verification| GO[Go/Gin API :8084\nbackend/main.go]
    GO --> CORS[CORS middleware]
    CORS --> ROUTES[Public + auth route registration]
    ROUTES --> AUTH[AuthMiddleware\nprotected API]
    AUTH --> ROLE[RequireRoles\nguru/admin/superuser zones]
    ROLE --> HANDLERS[Controllers]
    HANDLERS --> ORM[GORM models]
    ORM --> MYSQL[(MySQL)]
    HANDLERS -. potential integration; unverified .-> STORAGE[Dropbox / Google API / IDCloudHost helpers]
    HANDLERS -. potential integration; unverified .-> OCR[Python OCR engine]
    GO -. connection attempted; usage unverified .-> REDIS[(Redis)]
```

## Alur Entry Point Backend Terkonfirmasi

`backend/main.go` memuat nilai environment, mewajibkan `JWT_SECRET`, menyambung ke basis data dan Redis, memanggil GORM `AutoMigrate` untuk model yang didaftarkan, melakukan seeding superuser jika belum ada, menyemai pengaturan `storage_type` jika belum ada, mengonfigurasi Gin dengan CORS, meregistrasikan `PublicRoutes` dan `AuthRoutes`, serta mendengarkan pada port `:8084`.

Ini adalah **observasi perilaku startup**, bukan anjuran untuk menjalankannya. Startup sengaja tidak dieksekusi selama audit ini karena dapat memigrasikan basis data dan melakukan seeding data.

## Topologi Proteksi Rute Terkonfirmasi

- `POST /api/login` terdaftar di luar middleware autentikasi.
- `GET /api/dashboard` berada di balik `AuthMiddleware`.
- `guruZone` berada di balik `AuthMiddleware` dan `RequireRoles("superuser", "admin", "guru")`.
- `adminZone` berada di balik `AuthMiddleware` dan `RequireRoles("superuser", "admin")`.

Penyaluran JWT secara persis, masa berlaku token, penyimpanan di sisi klien, dan format respons belum dinilai pada tahap ini.

## Observasi Awal Kritis

- `backend/main.go` memuat path Python virtual environment Linux tetap yang digunakan untuk perintah diagnostik daftar paket. Ini **TERKONFIRMASI** sebagai risiko portabilitas; keterkaitan produksi OCR berstatus **BELUM DAPAT DIPASTIKAN**.
- `backend/main.go` memuat password superuser default yang bersifat tetap dan mencatatnya ke log saat pembuatan awal. Ini adalah temuan keamanan **TERKONFIRMASI**. Kondisi paparan dan ruang lingkup mitigasinya akan didokumentasikan dalam tinjauan keamanan tanpa memodifikasi kode.

## Berkas Bukti (Evidence)

- `backend/main.go`
- `backend/routes/routes.go`
- `backend/routes/authRoutes.go`
- `backend/go.mod`

