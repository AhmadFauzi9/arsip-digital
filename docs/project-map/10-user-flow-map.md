# User Flow & Journey Map

Audit Checkpoint: **Batch 12 Completed (Phase 10 — User Flow & Journey Map)**  
Repository Source: `D:\arsip-digital_gemini`  
Status: **READ-ONLY AUDIT — TERVERIFIKASI KODE SUMBER**

---

## 1. Executive Summary & Persona Taksonomi

Dokumen ini memetakan seluruh alur perjalanan pengguna (*User Journeys*) secara *end-to-end* yang direkonstruksi langsung dari penelusuran kode sumber frontend ([`frontend/src/app/(dashboard)/**`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29)), Next.js BFF proxy ([`frontend/src/app/api/**`](file:///D:/arsip-digital_gemini/frontend/src/app/api)), middleware ([`frontend/src/middleware.js`](file:///D:/arsip-digital_gemini/frontend/src/middleware.js), [`backend/middleware/**`](file:///D:/arsip-digital_gemini/backend/middleware)), controller backend ([`backend/controllers/**`](file:///D:/arsip-digital_gemini/backend/controllers)), dan skema basis data MySQL.

Berdasarkan implementasi kode, peran pengguna dikelompokkan ke dalam empat persona utama:

| Persona / Peran | Cakupan Fungsional Implementasi | Hak Akses Rute Berdasarkan Kode | Klasifikasi Bukti |
|---|---|---|---|
| **Superuser / Admin** | Pengelolaan penuh arsip (Ijazah, SKL, Berkas Siswa), eksekusi rollover tahun ajaran, manajemen user via modal register, pembersihan log error, konfigurasi storage, dan akses modul sampah (*trash*). | Memiliki akses ke seluruh grup rute backend (`adminZone.Group`), lolos pengecekan `RequireRoles("superuser", "admin")`. | **TERKONFIRMASI** |
| **Guru / Wali Kelas** | Akses operasional harian berkas siswa (melihat daftar siswa kelasnya, preview berkas Ijazah/KK, download berkas siswa, upload berkas satuan/batch, edit data metadata, dan melihat daftar SKL). | Dibatasi pada `guruZone.Group`. **Dilarang** mengakses modul Ijazah, Settings, Register Akun, serta **dilarang** melakukan hapus permanen atau restore trash (HTTP 403 Forbidden). | **TERKONFIRMASI** |
| **Siswa / Alumni** | Ditujukan untuk verifikasi data mandiri dan login berbasis NISN. | Memiliki form register khusus di `RegisterModal.jsx`, namun rute dashboard untuk siswa tidak memiliki menu UI tersendiri di Sidebar dan sebagian besar API terproteksi menolak peran siswa. | **TERKONFIRMASI** |
| **Guest / Unauthenticated** | Pengunjung tanpa sesi login aktif. | Hanya diizinkan mengakses halaman `/login` dan API publik (`/api/auth/login`, `/api/auth/logout`). Seluruh rute lain dicegat oleh Next.js `middleware.js` dan diredirect ke `/login?redirect=...`. | **TERKONFIRMASI** |

---

## 2. End-to-End User Journeys (Alur 1 s.d. 8)

### Alur 1: Autentikasi, Route Guarding & Inisialisasi Sesi (Session Bootstrap)

```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna (Browser)
    participant LoginUI as /login (LoginPage)
    participant NextMW as Next.js middleware.js
    participant BFF as /api/auth/login (BFF Proxy)
    participant Gin as Go Gin /api/login
    participant DB as MySQL (users table)
    participant UserCtx as UserContext & Dashboard

    User->>LoginUI: Input Username & Password -> Submit
    LoginUI->>BFF: POST /api/auth/login { name, password }
    BFF->>Gin: Forward POST http://localhost:8084/api/login
    Gin->>DB: Query User WHERE LOWER(username) = ? OR LOWER(email) = ?
    DB-->>Gin: Return User Record (Hash Password & Role)
    Gin->>Gin: bcrypt.CompareHashAndPassword()
    alt Password Salah
        Gin-->>BFF: HTTP 401 Unauthorized { error: "Password salah" }
        BFF-->>LoginUI: HTTP 401 { error: ... }
        LoginUI-->>User: Tampilkan alert pesan kesalahan
    else Password Benar
        Gin->>Gin: Generate JWT Token (claims: user_id, role, exp 24h)
        Gin-->>BFF: HTTP 200 OK { token, user: { id, name, role } }
        BFF->>BFF: Set HttpOnly Cookies: "token", "role", "session_start", "last_seen"
        BFF-->>LoginUI: HTTP 200 OK { message: "Login berhasil", user }
        LoginUI->>LoginUI: localStorage.setItem("role", role); localStorage.setItem("user_name", name)
        LoginUI->>NextMW: Redirect router.push("/home")
        NextMW->>NextMW: Validasi cookie "token" (JWT signature & exp)
        NextMW-->>UserCtx: Izinkan akses ke /home
        UserCtx->>BFF: GET /api/dashboard
        BFF->>Gin: GET /api/dashboard (Bearer Token)
        Gin-->>BFF: HTTP 200 OK { id, username, email, role }
        BFF-->>UserCtx: Hydrate UserContext state
        UserCtx-->>User: Tampilkan nama pengguna & role di dashboard
    end
```

- **Pre-conditions:** Pengguna belum memiliki sesi aktif atau cookie telah kedaluwarsa.
- **Trigger:** Pengguna menekan tombol "Login" pada formulir [`frontend/src/app/(auth)/login/page.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28auth%29/login/page.jsx#L22-L69).
- **Interaksi & Mutasi State:**
  1. Frontend memvalidasi input non-kosong, melakukan *trim*, dan mengubah username menjadi *lowercase*.
  2. Request dikirim ke Next.js BFF proxy [`frontend/src/app/api/auth/login/route.js`](file:///D:/arsip-digital_gemini/frontend/src/app/api/auth/login/route.js).
  3. BFF meneruskan payload ke backend Gin `POST /api/login` ([`backend/controllers/authController.go:21`](file:///D:/arsip-digital_gemini/backend/controllers/authController.go#L21)).
  4. Backend membandingkan hash via `bcrypt`. Jika cocok, token JWT HMAC-SHA256 diterbitkan.
  5. BFF membungkus token dalam cookie HTTP-only (`token`, `role`, `session_start`, `last_seen`).
  6. Browser dialihkan ke parameter `?redirect=...` atau default `/home`.
  7. Komponen [`frontend/src/context/UserContext.jsx`](file:///D:/arsip-digital_gemini/frontend/src/context/UserContext.jsx#L14-L35) memanggil `GET /api/dashboard` untuk mengisi context `user` dan `role`.
- **Failure Modes & Defisiensi Terkonfirmasi:**
  - **Statistik Dashboard Tidak Pernah Tampil (TERKONFIRMASI):** Pada [`home/page.jsx:41-49`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/home/page.jsx#L41-L49), komponen menunggu properti `user.stats`. Namun controller backend [`usersController.go:28-33`](file:///D:/arsip-digital_gemini/backend/controllers/usersController.go#L28-L33) hanya mengembalikan `{ id, username, email, role }`. Akibatnya, badge metrik statistik tidak pernah dirender.

---

### Alur 2: Pengelolaan Arsip Ijazah (Ingesti, Retrieval, Preview, Koreksi & Ekspor)

- **Titik Masuk:** Menu Sidebar $\rightarrow$ *Ijazah* $\rightarrow$ *Arsip Ijazah* ([`frontend/src/app/(dashboard)/arsip_ijazah/page.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/arsip_ijazah/page.jsx)).
- **Sub-Alur 2.1: Ingesti Dokumen Satuan & Batch:**
  1. Pengguna mengklik ikon upload di [`ToolbarIjazahActions.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/arsip_ijazah/ToolbarIjazahActions.jsx#L33-L60).
  2. Untuk upload satuan, [`UploadSatuanIjazahModal.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/arsip_ijazah/uploadIjazahFormModal.jsx) mengirim `POST /api/ijazah/upload` dengan `multipart/form-data` (file PDF + metadata siswa).
  3. Backend menyimpan berkas ke storage provider aktif dan menyisipkan baris pada tabel `ijazahs`.
  4. Frontend menangkap respons berhasil, menutup modal, dan memancarkan sinyal refresh data tabel via `fetchData()`.
- **Sub-Alur 2.2: Pencarian & Filtering Sisi Klien:**
  1. Pengguna mengetik kata kunci pada kotak pencarian (`searchInput`).
  2. Handler [`handleSearch`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/arsip_ijazah/page.jsx#L131-L135) memicu [`applyFiltersAndSort`](file:///D:/arsip-digital_gemini/frontend/src/utils/filterAndSort.js), memfilter data langsung di memori browser berdasarkan *Nama*, *NISN*, *Kelas*, *TTL*, dan *Nomor Ijazah*.
  3. Paginasi direset ke halaman 1 tanpa melakukan request HTTP baru ke server.
- **Sub-Alur 2.3: Peninjauan Berkas (Preview PDF) & Pengunduhan:**
  1. Pengguna menekan tombol mata (View) pada [`ActionButtons.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/arsip_ijazah/ActionButtons.jsx).
  2. Fungsi [`handleDetail`](file:///D:/arsip-digital_gemini/frontend/src/utils/ijazahActionHandler.js#L9-L63) memanggil proxy `GET /api/ijazah/view/:id/:filename`.
  3. Proxy meneruskan request ke backend Go, backend mengambil file dari storage provider dan mengalirkan binary stream dengan `Content-Type: application/pdf`.
  4. Frontend membaca respons sebagai `blob`, membuat temporary URL via `window.URL.createObjectURL(blob)`, dan membuka PDF di tab baru browser. URL object dibersihkan setelah 30 detik.
  5. Pengguna mengklik tombol download ZIP massal: frontend mengirim array ID terpilih ke `POST /api/ijazah/download/batch-zip`, lalu menerima file arsip ZIP hasil kompresi server.
- **Sub-Alur 2.4: Pengeditan Metadata & Re-upload:**
  1. Pengguna memilih satu baris dan mengklik tombol Edit, membuka [`EditModal.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/arsip_ijazah/EditModal.jsx).
  2. Jika user mengubah metadata atau mengganti file PDF, request dikirim ke `PUT /api/ijazah/update/:id` melalui [`handleUpdateSingleIjazah`](file:///D:/arsip-digital_gemini/frontend/src/utils/ijazahActionHandler.js#L154-L211).
  3. Backend memvalidasi konfirmasi perubahan NISN jika terjadi perubahan nomor identitas siswa.
- **Temuan Kritis Alur 2 (TERKONFIRMASI):**
  - **Bypass Ekspor Excel:** Tombol *Export Excel* mengeksekusi fungsi SheetJS [`exportIjazahToExcel`](file:///D:/arsip-digital_gemini/frontend/src/utils/exportExcel.js) langsung di memori browser. Rute proxy backend `frontend/src/app/api/ijazah/download/excel/route.js` tidak pernah dipanggil.
  - **Bypass Batch Delete Backend:** Tombol *Delete Selected* memicu [`handleBulkDelete`](file:///D:/arsip-digital_gemini/frontend/src/utils/ijazahActionHandler.js#L214-L226) yang melakukan *looping sequential* pemanggilan `DELETE /api/ijazah/delete/:id` per-item dari browser, alih-alih memanfaatkan endpoint atomik `POST /api/ijazah/delete/batch`.

---

### Alur 3: Ingesti Batch SKL, Background Worker & Pipeline OCR

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin / TU
    participant Page as /upload_skl
    participant Form as UploadBatchSKLForm
    participant BFF as /api/skl/upload_batch
    participant Gin as Go UploadBatchSKL
    participant Worker as Goroutine Worker (processBatchSKLAsync)
    participant PyOCR as Python Subprocess (ScanOCR)
    participant Redis as Redis Cache (batch_progress)
    participant UploadCtx as UploadContext (Polling Loop)
    participant ArchiveUI as /arsip_skl (List SKL)

    Admin->>Page: Buka halaman Upload SKL
    Page->>Form: Tampilkan form data siswa (Excel) & Berkas SKL (ZIP)
    Admin->>Form: Pilih file.xlsx & file.zip -> Submit
    Form->>BFF: POST /api/skl/upload_batch (multipart)
    BFF->>Gin: Forward multipart payload
    Gin->>Gin: Validasi ZIP, Ekstrak ke /tmp/batch_skl/<batch_id>, Parse Excel
    Gin->>Worker: go processBatchSKLAsync(batchID, userID, tempDir, files, ...)
    Gin-->>BFF: HTTP 200 OK { batch_id, status: "processing" }
    BFF-->>Form: HTTP 200 OK
    Form->>UploadCtx: startMonitoring(batch_id, "skl")
    UploadCtx->>UploadCtx: Munculkan FloatingProgressBar di UI
    
    loop Polling Setiap 2000 ms
        UploadCtx->>BFF: GET /api/skl/batch_status/:batch_id
        BFF->>Gin: GET /api/skl/batch_status/:batch_id
        Gin->>Redis: GET batch_progress:<batch_id>
        Redis-->>Gin: Return JSON { percentage, files_sukses, files_gagal, status }
        Gin-->>BFF: HTTP 200 OK
        BFF-->>UploadCtx: Update progress bar percentage & stats
    end

    par Pemrosesan Latar Belakang Go
        Worker->>Redis: Set status: "processing", progress: 0
        loop Untuk Setiap File PDF dalam ZIP
            Worker->>PyOCR: Exec Python OCR (Tesseract / PyMuPDF)
            PyOCR-->>Worker: Return Struct OCRResult (NISN, Nama, Nilai, Jenjang)
            alt File Terdeteksi Sebagai Ijazah
                Worker->>Worker: Tolak & Catat ke LogUploadFileSKL ("File terdeteksi sebagai IJAZAH")
            else File Valid SKL
                Worker->>Worker: Cocokkan Data OCR dengan Data Siswa Excel
                Worker->>Worker: Upload PDF ke Cloud Storage (Dropbox/Drive/IDCloud)
                Worker->>Worker: Simpan record ke tabel MySQL `skls`
                Worker->>Redis: Update persentase & hitungan sukses/gagal
            end
        end
        Worker->>Worker: Hapus direktori sementara /tmp/batch_skl/<batch_id>
        Worker->>Redis: Set status: "completed", percentage: 100
    end

    UploadCtx->>UploadCtx: Deteksi status == "completed" -> Hentikan Polling
    UploadCtx->>ArchiveUI: window.dispatchEvent("reloadArsipSKL")
    ArchiveUI->>BFF: GET /api/skl/list (Auto Refresh Tabel)
    UploadCtx-->>Admin: Tampilkan Result Modal (Sukses: X, Gagal: Y)
```

- **Pre-conditions:** Pengguna berstatus Admin/Superuser; Redis server beroperasi normal; File ZIP berisi berkas PDF dengan batas maksimal 50 file.
- **Trigger:** Submit form pada [`UploadBatchSKLForm.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/arsip_skl/UploadBatchSKLForm.jsx#L24-L67).
- **Interaksi & Mutasi State:**
  1. Backend [`uploadBatchSKLController.go:26`](file:///D:/arsip-digital_gemini/backend/controllers/arsip_skls/uploadBatchSKLController.go#L26) memvalidasi ekstensi dan batasan jumlah file (`MaxFilesPerBatch = 50`).
  2. Backend mengekstrak berkas ke folder temporer disk, lalu meluncurkan *unbounded goroutine* `processBatchSKLAsync`.
  3. Respons HTTP 200 instan dikembalikan ke pengguna dalam hitungan detik.
  4. Global context [`UploadContext.jsx`](file:///D:/arsip-digital_gemini/frontend/src/context/UploadContext.jsx#L39-L88) menampilkan widget [`FloatingProgressBar`](file:///D:/arsip-digital_gemini/frontend/src/components/ui/FloatingProgressBar.jsx) dan memulai *polling* status setiap 2 detik ke rute proxy `/api/skl/batch_status/:batch_id`.
  5. Controller backend [`statusBatchController.go:15`](file:///D:/arsip-digital_gemini/backend/controllers/statusBatchController.go#L15) membaca key Redis `batch_progress:<batchID>`.
  6. Setelah worker menyelesaikan seluruh berkas dan status Redis berubah menjadi `completed`, context memancarkan event `reloadArsipSKL`.
  7. Halaman [`arsip_skl/page.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/arsip_skl/page.jsx) menangkap event tersebut dan merefresh data tabel secara otomatis tanpa reload browser.
- **Failure Modes & Defisiensi Terkonfirmasi:**
  - **Kegagalan Polling Jika Redis Mati (TERKONFIRMASI):** Jika service Redis mati atau client Redis bernilai `nil`, endpoint `batch_status` langsung mengembalikan HTTP 500 ([`statusBatchController.go:20`](file:///D:/arsip-digital_gemini/backend/controllers/statusBatchController.go#L20)).
  - **Permanen Delete SKL Broken (TERKONFIRMASI):** Tombol hapus permanen di tabel SKL gagal dengan HTTP 404 karena proxy Next.js memanggil `/api/skl/delete/permanent/:id`, sedangkan backend Gin meregistrasikan `/api/skl/permanent/delete/:id`.

---

### Alur 4: Pengelolaan Berkas Siswa Aktif (Multi-File Ingestion & Status Badge)

- **Titik Masuk:** Menu Sidebar $\rightarrow$ *Berkas Siswa* ([`frontend/src/app/(dashboard)/berkas_siswa/page.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/berkas_siswa/page.jsx)).
- **Urutan Langkah Interaksi:**
  1. Halaman indeks menyajikan 5 navigasi kartu: *Kelas 7*, *Kelas 8*, *Kelas 9*, *Trash Berkas Siswa*, dan *Arsip Berkas Siswa*.
  2. Pengguna memilih tingkat (misalnya Kelas 7 $\rightarrow$ `/berkas_siswa/kelas_7`).
  3. Server Component [`[tingkat]/page.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/berkas_siswa/%5Btingkat%5D/page.jsx) mengambil data awal dari backend `GET /api/berkas_siswa/list` dan merender [`BerkasSiswaClientPage.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/berkas_siswa/BerkasSiswaClientPage.jsx).
  4. Halaman menyusun tab-tab dinamis berdasarkan kelas yang ada (contoh: 7A, 7B, 7C).
  5. Tabel menampilkan baris siswa beserta kolom status berkas:
     - **Ijazah Depan:** Dot hijau (ada) / dot merah (belum ada) / abu-abu (buram).
     - **Transkrip (Belakang):** Dot status kelengkapan.
     - **Kartu Keluarga (KK):** Dot status kelengkapan.
  6. **Aksi Peninjauan Berkas:** Mengklik ikon mata pada [`ActionButtonsBerkasSiswa.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/berkas_siswa/ActionButtonsBerkasSiswa.jsx#L76-L84) memicu popup dropdown untuk memilih berkas spesifik (*Lihat Ijazah Depan*, *Lihat Transkrip*, atau *Lihat KK*). Frontend memanggil endpoint view terpisah dan membukanya di tab baru.
  7. **Aksi Download Arsip Siswa:** Mengklik ikon download memicu [`handleSingleDownloadMultipleFiles`](file:///D:/arsip-digital_gemini/frontend/src/utils/berkasSiswaActionHandler.js), mengunduh bundel seluruh berkas siswa dalam satu arsip zip.
- **Failure Modes & Defisiensi Terkonfirmasi:**
  - **Penghapusan File Satuan Dikomentari (TERKONFIRMASI):** Submenu dropdown untuk menghapus hanya satu berkas spesifik (misal hanya menghapus KK) telah dinonaktifkan di kode JSX [`ActionButtonsBerkasSiswa.jsx:218-264`](file:///D:/arsip-digital_gemini/frontend/src/components/berkas_siswa/ActionButtonsBerkasSiswa.jsx#L218-L264) dan endpoint backend-nya juga dikomentari di [`backend/routes/authRoutes.go:275-276`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L275-L276).

---

### Alur 5: Siklus Akademik Berkas Siswa (Pengarsipan Kelas 9 & Rollover Kenaikan Kelas)

```mermaid
flowchart TD
    Start([Pengguna di Halaman Berkas Siswa]) --> CheckRole{Peran Superuser / Admin?}
    CheckRole -- Tidak --> ReadOnlyMode[Tampilkan Mode Read-Only / Sembunyikan Tombol Mutasi]
    CheckRole -- Ya --> CheckTab{Pilihan Tab Kelas Aktif}
    
    %% Alur Pengarsipan Kelas 9
    CheckTab -- Tab Kelas 9 Aktif --> BtnArsip[Tombol 'Arsipkan Kelas 9' Aktif di Toolbar]
    BtnArsip --> ClickArsip[Admin Klik Arsipkan Kelas]
    ClickArsip --> ValData{Validasi Client: Seluruh Siswa Punya No Induk & NISN?}
    ValData -- Ada yang Kosong --> ErrorValArsip[Tampilkan Modal Error: Lengkapi No Induk & NISN]
    ValData -- Lengkap --> ConfirmArsip[Modal Konfirmasi: Yakin arsipkan kelas 9?]
    ConfirmArsip --> CallArsipAPI[POST /api/berkas_siswa/arsipkan-kelas-9]
    CallArsipAPI --> SvcArsip[Backend Service: Salin berkas_siswas -> berkas_siswa_arsips & Hapus dari tabel aktif]
    SvcArsip --> ArsipSuccess[Kelas 9 Sukses Diarsipkan -> Data pindah ke /berkas_siswa/arsip/[tahun]]

    %% Alur Kenaikan Kelas 8 -> 9
    CheckTab -- Tab Kelas 8 Aktif --> BtnNaik8[Tombol 'Naikkan Kelas 8 ke 9' Aktif di Toolbar]
    BtnNaik8 --> ClickNaik8[Admin Klik Naikkan Kelas 8 -> 9]
    ClickNaik8 --> ValK9{Apakah Kelas 9 Tahun Ini Masih Ada di Data Aktif?}
    ValK9 -- Masih Ada --> ErrorK9[Tolak: Kelas 9 harus diarsipkan terlebih dahulu!]
    ValK9 -- Sudah Kosong --> ConfirmNaik8[Modal Konfirmasi: Naikkan Kelas 8 -> 9 ke TA Baru]
    ConfirmNaik8 --> CallRollover8[POST /api/berkas_siswa/rollover-tahun-ajaran step: 8_to_9]
    CallRollover8 --> Rollover8Success[Siswa Kelas 8 Berhasil Bermutasi Menjadi Kelas 9]

    %% Alur Kenaikan Kelas 7 -> 8
    CheckTab -- Tab Kelas 7 Aktif --> BtnNaik7[Tombol 'Naikkan Kelas 7 ke 8' Aktif di Toolbar]
    BtnNaik7 --> ClickNaik7[Admin Klik Naikkan Kelas 7 -> 8]
    ClickNaik7 --> ValK8{Apakah Kelas 8 Masih Ada di Data Aktif?}
    ValK8 -- Masih Ada --> ErrorK8[Tolak: Kelas 8 harus dinaikkan terlebih dahulu!]
    ValK8 -- Sudah Kosong --> ConfirmNaik7[Modal Konfirmasi: Naikkan Kelas 7 -> 8 ke TA Baru]
    ConfirmNaik7 --> CallRollover7[POST /api/berkas_siswa/rollover-tahun-ajaran step: 7_to_8]
    CallRollover7 --> Rollover7Success[Siswa Kelas 7 Berhasil Bermutasi Menjadi Kelas 8]
```

- **Pre-conditions:** Admin berada pada tahun ajaran berjalan; Seluruh kelulusan kelas 9 telah selesai diverifikasi.
- **Trigger:** Tombol mutasi kelas pada [`ToolbarBerkasSiswaAction.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/berkas_siswa/ToolbarBerkasSiswaAction.jsx#L104-L293).
- **Aturan Bisnis & Urutan Eksekusi (TERKONFIRMASI):**
  1. **Aturan 1 (Syarat Arsip):** Pengarsipan kelas 9 mewajibkan seluruh siswa memiliki kelengkapan atribut `induk` dan `nisn`. Jika ada siswa yang belum lengkap, modal menampilkan daftar sampel nama siswa yang belum lengkap dan membatalkan proses ([`ToolbarBerkasSiswaAction.jsx:134-156`](file:///D:/arsip-digital_gemini/frontend/src/components/berkas_siswa/ToolbarBerkasSiswaAction.jsx#L134-L156)).
  2. **Aturan 2 (Sekuensial Rollover):** Pengguna **tidak dapat** menaikkan Kelas 8 menjadi Kelas 9 jika data Kelas 9 aktif pada tahun ajaran berjalan masih ada di database. Sistem memaksa arsip kelas 9 terlebih dahulu ([`ToolbarBerkasSiswaAction.jsx:217-226`](file:///D:/arsip-digital_gemini/frontend/src/components/berkas_siswa/ToolbarBerkasSiswaAction.jsx#L217-L226)).
  3. **Aturan 3 (Kenaikan Kelas 7):** Kelas 7 tidak dapat dinaikkan ke Kelas 8 sebelum Kelas 8 dinaikkan ke Kelas 9.
  4. Data yang telah diarsipkan berpindah secara fisik ke tabel `berkas_siswa_arsips` dan hanya dapat diakses melalui menu read-only [`/berkas_siswa/arsip`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/berkas_siswa/arsip/page.jsx).

---

### Alur 6: Daur Hidup Sampah (Soft Delete $\rightarrow$ Trash $\rightarrow$ Restore vs Hapus Permanen)

```mermaid
stateDiagram-v2
    [*] --> ActiveDocument: Dokumen Diunggah (Ijazah / Berkas Siswa)
    ActiveDocument --> SoftDeleted: User Klik 'Hapus' di Arsip Aktif (DELETE /api/.../delete/:id)
    note right of SoftDeleted: Record diberi DeletedAt timestamp (Ijazah) atau dipindahkan ke tabel trash
    SoftDeleted --> TrashView: Tampil di Halaman /trash_ijazah atau /berkas_siswa/trash
    
    state TrashActions <<choice>>
    TrashView --> TrashActions: Pilihan Aksi Pengguna
    
    TrashActions --> Restored: User Klik 'Pulihkan' (PUT /api/.../restore/:id)
    Restored --> ActiveDocument: Record Kembali ke Tabel Arsip Aktif
    
    TrashActions --> PermanentPurged: User Klik 'Hapus Permanen' (DELETE /api/.../permanent...)
    PermanentPurged --> DeletedFromStorage: Hapus File Fisik dari Cloud Storage
    DeletedFromStorage --> [*]: Hapus Baris Database Selamanya
```

- **Titik Masuk:** Halaman `/trash_ijazah` ([`frontend/src/app/(dashboard)/trash_ijazah/page.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/trash_ijazah/page.jsx)) dan `/berkas_siswa/trash_berkas_siswa` ([`frontend/src/app/(dashboard)/berkas_siswa/trash_berkas_siswa/page.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/berkas_siswa/trash_berkas_siswa/page.jsx)).
- **Interaksi & Mutasi State:**
  1. Halaman trash memuat daftar berkas dengan memanggil endpoint `GET /api/ijazah/trash` atau `GET /api/berkas_siswa/trash`.
  2. Pengguna dapat memilih aksi satuan atau mencentang banyak baris untuk aksi massal via toolbar:
     - **Pemulihan (Restore):** Memanggil `PUT /api/ijazah/restore/:id` atau batch `PUT /api/ijazah/restore/batch`. Backend mereset timestamp deleted atau memindahkan record kembali ke tabel aktif.
     - **Pemusnahan (Permanent Delete):** Memanggil `DELETE /api/ijazah/delete/permanent/:id` atau batch `DELETE /api/ijazah/delete/permanent/batch`. Backend mengeksekusi penghapusan file pada cloud storage (Dropbox API delete, GDrive API delete, dsb.) dan menghapus baris MySQL secara permanen.
- **Temuan Kritis Alur 6 (TERKONFIRMASI):**
  - **Ketiadaan Modul Trash SKL:** Berbeda dengan Ijazah dan Berkas Siswa, modul SKL **tidak memiliki rute halaman trash** di frontend dan tidak memiliki endpoint restore di backend. Kode pemanggilan restore di `ActionButtonsSKL.jsx` berstatus kode yatim (*orphaned*).

---

### Alur 7: Monitoring Log Upload & Resolusi Kegagalan Ingesti

- **Titik Masuk:** Menu Sidebar $\rightarrow$ Submenu *Log Upload Ijazah*, *Log Batch Ijazah*, *Log Upload SKL*, *Log Batch SKL*.
- **Urutan Langkah:**
  1. Pengguna membuka halaman log (misalnya [`frontend/src/app/(dashboard)/log_upload_skl/page.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/log_upload_skl/page.jsx)).
  2. Frontend memanggil `GET /api/log_uploaded/log_skls/list`.
  3. Komponen [`FilterLog.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/logs/FilterLog.jsx) memungkinkan penyaringan berdasarkan Tahun, Bulan, Tanggal, dan Alasan Kegagalan (*Duplicate NISN*, *File Buram*, *Ukuran Berlebih*).
  4. Pengguna dapat mengekspor log ke file spreadsheet via tombol *Export* (dieksekusi di browser melalui [`exportLogExcel.js`](file:///D:/arsip-digital_gemini/frontend/src/utils/exportLogExcel.js)).
  5. Pengguna membersihkan log setelah error diperbaiki:
     - Hapus satuan: memanggil `DELETE /api/log_uploaded/log_skls/delete/:id`.
     - Hapus massal terpilih: memanggil `POST /api/log_uploaded/log_skls/delete/batch` dengan daftar ID terpilih.

---

### Alur 8: Administrasi Sistem, Master Data & Alur Buntu (*Broken Journeys*)

- **Sub-Alur 8.1: Pendaftaran Akun Pengguna Baru (Berjalan Parsial):**
  1. Pengguna (Admin/Superuser) mengklik tombol *Register* di Sidebar $\rightarrow$ membuka [`RegisterModal.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/RegisterModal.jsx).
  2. Memilih role (*Admin*, *Guru*, atau *Siswa*). Form menyesuaikan input field secara dinamis:
     - **Guru:** Menampilkan form NIP/NIY, Nomor HP, Tempat/Tgl Lahir, dan Checkbox Multi-Jabatan (Kepala Sekolah, Waka Kurikulum, Guru Mapel, dsb.).
     - **Siswa:** Menampilkan Nomor Induk, NISN, Nama Lengkap, Tempat/Tgl Lahir, dan Jenis Kelamin.
  3. Form mengirim `POST /api/register` ke proxy BFF.
  4. **Kesenjangan Integrasi (TERKONFIRMASI):** Proxy BFF Next.js memanggil backend URL `http://localhost:8084/api/register`, namun backend Gin meregistrasikan rute di dalam grup admin bertingkat yang menghasilkan URL sebenarnya: `http://localhost:8084/api/api/register` ([`authRoutes.go:88-90`](file:///D:/arsip-digital_gemini/backend/routes/authRoutes.go#L88-L90)).
- **Sub-Alur 8.2: Konfigurasi Storage Provider (Buntu Total — HTTP 404):**
  1. Menu Sidebar *Setting* memiliki tautan mati `href="#"` ([`Sidebar.jsx:978`](file:///D:/arsip-digital_gemini/frontend/src/components/Sidebar.jsx#L978)).
  2. Jika pengguna mengakses URL `/settings` secara manual di browser, halaman [`settings/page.jsx`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/settings/page.jsx) terbuka.
  3. Halaman mencoba memuat data konfigurasi dengan memanggil `GET /api/settings/` ([`settings/page.jsx:48`](file:///D:/arsip-digital_gemini/frontend/src/app/%28dashboard%29/settings/page.jsx#L48)).
  4. Request gagal total dengan **HTTP 404 Not Found** karena file proxy `frontend/src/app/api/settings` **tidak ada** (*TIDAK DITEMUKAN*). Pengguna tidak dapat memilih atau mengubah active cloud storage (Dropbox / Google Drive / IDCloudHost).
- **Sub-Alur 8.3: Pemeliharaan Master Kelas (Buntu Total — HTTP 404):**
  1. Komponen [`MasterKelas.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/MasterKelas.jsx) tertanam di dalam halaman `/settings`.
  2. Komponen memanggil `api("/master/kelas")`.
  3. Seluruh operasi CRUD kelas gagal total dengan **HTTP 404 Not Found** karena proxy `frontend/src/app/api/master/kelas` **tidak ada** (*TIDAK DITEMUKAN*).
- **Sub-Alur 8.4: Pemeliharaan Master Tahun Ajaran (Buntu Parsial — HTTP 405/404):**
  1. Komponen [`MasterTahun.jsx`](file:///D:/arsip-digital_gemini/frontend/src/components/MasterTahun.jsx) tertanam di `/settings`.
  2. Pembacaan data awal `GET /api/master/tahun` berhasil.
  3. Saat pengguna menambah tahun baru, request `POST /api/master/tahun` gagal dengan **HTTP 405 Method Not Allowed** karena proxy `api/master/tahun/route.js` hanya mengekspor method `GET`.
  4. Operasi edit (`PUT`) dan hapus (`DELETE`) gagal dengan **HTTP 404 Not Found** karena folder rute dinamis `api/master/tahun/[id]` tidak dibuat.
- **Sub-Alur 8.5: Backup & Restore Database (Buntu Total — Next.js 404):**
  1. Menu Sidebar menyediakan tombol *Backup & Restore* yang mengarah ke `/backup_restore` ([`Sidebar.jsx:1011`](file:///D:/arsip-digital_gemini/frontend/src/components/Sidebar.jsx#L1011)).
  2. Mengklik tautan tersebut langsung menghasilkan halaman **404 Not Found standar Next.js** karena direktori dan berkas `frontend/src/app/(dashboard)/backup_restore/page.jsx` sama sekali tidak ada di repositori (*TIDAK DITEMUKAN*).

---

## 3. User Experience Friction & Broken Journey Register

| Kode Alur | Titik Hambatan Pengguna | Penyebab Teknis Berdasarkan Kode | Dampak pada Pengguna | Kategori Bukti |
|---|---|---|---|---|
| **UF-ERR-01** | Navigasi menu Sidebar *Backup & Restore* | File `frontend/src/app/(dashboard)/backup_restore/page.jsx` tidak ada. | Halaman 404 Not Found di browser pengguna. | **TERKONFIRMASI** |
| **UF-ERR-02** | Klik menu Sidebar *Setting* | Tag tautan di Sidebar menggunakan `href="#"` dengan class `isActive("/setting")`. | Pengguna tidak berpindah halaman saat mengklik tombol Setting di Sidebar. | **TERKONFIRMASI** |
| **UF-ERR-03** | Mengubah konfigurasi cloud storage di `/settings` | Proxy Next.js `frontend/src/app/api/settings/route.js` tidak ada. | Alert error "Gagal fetch settings", dropdown storage kosong, penyimpanan gagal (HTTP 404). | **TERKONFIRMASI** |
| **UF-ERR-04** | Mengelola Master Data Kelas di `/settings` | Proxy Next.js `frontend/src/app/api/master/kelas/route.js` tidak ada. | Tabel master kelas kosong, penambahan/penghapusan kelas gagal total (HTTP 404). | **TERKONFIRMASI** |
| **UF-ERR-05** | Menambah Tahun Ajaran Baru di `/settings` | Proxy `api/master/tahun/route.js` hanya mengimplementasikan handler GET. | Muncul modal error saat submit tahun ajaran baru (HTTP 405 Method Not Allowed). | **TERKONFIRMASI** |
| **UF-ERR-06** | Mengedit / Menghapus Tahun Ajaran di `/settings` | Rute dinamis `api/master/tahun/[id]/route.js` tidak ada. | Tombol edit dan hapus pada tabel master tahun menghasilkan HTTP 404. | **TERKONFIRMASI** |
| **UF-ERR-07** | Hapus Permanen Dokumen SKL di `/arsip_skl` | Proxy memanggil `/api/skl/delete/permanent/:id`, backend mendaftarkan `/api/skl/permanent/delete/:id`. | File SKL tidak dapat dimusnahkan secara permanen via UI (HTTP 404). | **TERKONFIRMASI** |
| **UF-ERR-08** | Menghapus Berkas Tertentu (KK/Ijazah) pada Berkas Siswa | Tombol di-comment out di UI dan endpoint di-comment out di `authRoutes.go:275-276`. | Pengguna tidak dapat menghapus file KK yang salah unggah tanpa menghapus seluruh record siswa. | **TERKONFIRMASI** |
| **UF-ERR-09** | Kartu Metrik Statistik di Dashboard `/home` | Controller `GetUserProfile` di Go backend tidak menyertakan data properti `stats`. | Area ringkasan statistik kosong / tidak tampil, hanya teks statis sambutan. | **TERKONFIRMASI** |
| **UF-ERR-10** | Tautan Menu Raport, Surat Menyurat, dan Buku Induk | Menu navigasi Sidebar menggunakan `href="#"` sebagai placeholder mockup. | Pengguna mengklik menu tanpa respons sistem apa pun. | **TERKONFIRMASI** |

---

## 4. Rekomendasi Audit & Rencana Perbaikan (Future Work)

> [!NOTE]
> Bagian ini disusun secara eksklusif sebagai catatan rekomendasi audit arsitektur untuk tim pengembang pada masa mendatang. **Sesuai aturan audit STRICT READ-ONLY, tidak ada implementasi kode yang dilakukan pada repositori ini.**

1. **Penyediaan BFF Proxy Handlers yang Hilang:**
   - Mengimplementasikan `frontend/src/app/api/settings/route.js` (method `GET` dan `POST`) untuk menjembatani komunikasi ke `SettingsController` di backend.
   - Mengimplementasikan `frontend/src/app/api/master/kelas/route.js` dan `frontend/src/app/api/master/kelas/[id]/route.js` (method `GET`, `POST`, `PUT`, `DELETE`).
   - Melengkapi handler `POST` pada `frontend/src/app/api/master/tahun/route.js` serta menambahkan rute dinamis `[id]/route.js` untuk method `PUT` dan `DELETE`.
2. **Standardisasi Penamaan Segmen URL Backend & Frontend:**
   - Memperbaiki URL target pada `frontend/src/app/api/skl/delete/permanent/[id]/route.js` agar konsisten dengan Gin route `/api/skl/permanent/delete/:id`.
   - Menghapus double prefix `/api` pada registrasi route admin di `backend/routes/authRoutes.go:89` (`adminZone.POST("/register", ...)`).
3. **Pembersihan Antarmuka & Resolusi Tautan Mati:**
   - Mengubah `href="#"` pada menu Setting di `Sidebar.jsx` menjadi `href="/settings"`.
   - Mengimplementasikan halaman `frontend/src/app/(dashboard)/backup_restore/page.jsx` yang memanfaatkan endpoint `GET /dashboard/backup/download` dan `POST /dashboard/backup/restore`, atau menyembunyikan menu tersebut dari Sidebar jika belum siap rilis.
   - Memberikan label visual "Segera Hadir" (*Coming Soon*) atau menonaktifkan menu mockup (*Surat Menyurat*, *Raport*, *Buku Induk*) agar tidak menimbulkan kebingungan pengguna akhir.
4. **Optimasi Beban Batch Sisi Klien:**
   - Mengganti perulangan pemanggilan individual `DELETE` di browser pada toolbar Ijazah dan Berkas Siswa dengan memanfaatkan endpoint pemrosesan batch atomik di backend.
