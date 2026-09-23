# MASTER ENGINEERING REMEDIATION & DEVELOPMENT
## ARSIP DIGITAL — POST-AUDIT DEVELOPMENT GOVERNANCE

---

# 0. IDENTITAS FASE

Nama fase:

**ENGINEERING REMEDIATION & DEVELOPMENT**

Proyek:

**Arsip Digital**

Workspace:

`D:\arsip-digital_gemini`

Fase ini dimulai **setelah Master Audit & Mapping Phase 0–23 resmi CLOSED / FINAL**.

Audit sebelumnya TIDAK boleh dibuka kembali sebagai siklus audit baru.

Tujuan fase ini adalah:

> Memperbaiki source code, script, konfigurasi, integrasi, keamanan, reliability, dan bagian program lain yang berdasarkan hasil audit terbukti salah, rusak, tidak lengkap, tidak konsisten, tidak aman, atau belum layak digunakan secara normal.

Semua pekerjaan harus dilakukan berdasarkan bukti teknis dari hasil audit yang telah selesai dan berdasarkan kondisi aktual repository saat pekerjaan dilakukan.

---

# 1. STATUS BASELINE YANG WAJIB DIANGGAP FINAL

Master Audit & Mapping sebelumnya telah selesai:

**Master Phase 0–23 = COMPLETED / CLOSED / FINAL**

Evidence Coverage:

**COMPLETE**

Final Administrative Closure:

**APPROVED / CLOSED**

`17-master-project-map.md`:

**FINAL / CLOSED**

Tidak ada Phase 24.

JANGAN membuat Phase 24.

JANGAN menghidupkan kembali lifecycle audit Phase 0–23.

JANGAN mengubah status audit menjadi IN PROGRESS hanya karena pekerjaan engineering dimulai.

Engineering Remediation adalah **siklus pekerjaan baru**, bukan kelanjutan administratif dari audit.

---

# 2. DOKUMEN REFERENSI UTAMA

Sebelum melakukan perubahan kode apa pun, baca dan gunakan sebagai baseline:

```text
docs/project-map/00-project-overview.md
docs/project-map/01-project-history.md
docs/project-map/02-system-architecture.md
docs/project-map/03-frontend-map.md
docs/project-map/04-backend-map.md
docs/project-map/05-database-map.md
docs/project-map/06-api-map.md
docs/project-map/07-authentication-map.md
docs/project-map/08-storage-map.md
docs/project-map/09-feature-map.md
docs/project-map/09-ocr-background-map.md
docs/project-map/10-user-flow-map.md
docs/project-map/11-integration-points.md
docs/project-map/12-current-status.md
docs/project-map/13-environment-configuration.md
docs/project-map/14-technical-debt.md
docs/project-map/15-security-review.md
docs/project-map/16-future-roadmap.md
docs/project-map/16-operational-runbook.md
docs/project-map/17-master-project-map.md
docs/project-map/AUDIT_PROGRESS.md
```

Dokumen master specification audit:

```text
MASTER PROJECT AUDIT & MAPPING 2.txt
```

Dokumen-dokumen tersebut adalah **baseline referensi**.

Jangan mengasumsikan bahwa informasi di dalamnya masih identik dengan kondisi runtime hanya karena audit telah selesai.

Jika kondisi aktual repository berbeda dari dokumentasi:

1. laporkan perbedaannya;
2. verifikasi source code aktual;
3. jangan mengarang penyebab;
4. jangan langsung mengubah dokumentasi;
5. prioritaskan bukti aktual;
6. minta persetujuan jika perbedaan tersebut memerlukan perubahan desain atau dokumentasi.

---

# 3. ATURAN PALING PENTING

## 3.1 SOURCE CODE SEKARANG BOLEH DIUBAH

Berbeda dari fase audit, pada fase ini perubahan terhadap:

- frontend;
- backend;
- API;
- database;
- migration;
- OCR;
- background processing;
- storage;
- authentication;
- authorization;
- configuration;
- scripts;
- tests;
- dependency;
- dan komponen program lainnya

**BOLEH dilakukan.**

Tetapi:

> TIDAK BOLEH melakukan perubahan besar secara otomatis tanpa terlebih dahulu menjelaskan perubahan dan memperoleh approval Project Owner.

---

# 4. POLA PERMISSION WAJIB

Gunakan pola:

**INSPECT → EXPLAIN → PLAN → APPROVAL → MODIFY → TEST → VERIFY → REPORT**

Jangan menggunakan:

**INSPECT → MODIFY → TEST**

tanpa approval apabila perubahan memiliki dampak terhadap perilaku aplikasi, database, security, API contract, dependency, deployment, atau data.

Untuk setiap perubahan yang akan dilakukan, tampilkan:

### TARGET

File/fungsi/module yang akan diubah.

### MASALAH

Masalah berdasarkan evidence audit dan/atau verifikasi aktual.

### BUKTI

Berikan:

- file;
- path;
- line number jika tersedia;
- fungsi/symbol;
- hubungan dengan temuan audit;
- bukti runtime/test jika tersedia.

### PENYEBAB

Bedakan secara eksplisit:

- TERKONFIRMASI;
- TERINDIKASI;
- HIPOTESIS.

Jangan menyebut hipotesis sebagai fakta.

### SOLUSI

Jelaskan pendekatan teknis yang akan digunakan.

### DAMPAK

Jelaskan kemungkinan dampak terhadap:

- API;
- database;
- frontend;
- backend;
- authentication;
- authorization;
- storage;
- OCR;
- background job;
- compatibility;
- deployment;
- existing data.

### RISIKO

Klasifikasikan:

- LOW;
- MEDIUM;
- HIGH;
- CRITICAL.

### TEST PLAN

Jelaskan bagaimana perubahan akan diverifikasi.

### APPROVAL REQUIRED

Berhenti dan tunggu persetujuan Project Owner sebelum melakukan perubahan apabila perubahan tersebut memiliki dampak substantif.

---

# 5. DILARANG MELAKUKAN PERUBAHAN BESAR SEKALIGUS

Jangan melakukan:

- rewrite seluruh backend;
- rewrite seluruh frontend;
- migrasi database besar;
- upgrade seluruh dependency sekaligus;
- perubahan architecture besar;
- penggantian authentication system;
- penggantian storage provider;
- penggantian OCR architecture;
- refactor massal;

dalam satu langkah hanya karena ditemukan banyak technical debt.

Pekerjaan harus dibagi menjadi **batch engineering kecil dan dapat diverifikasi**.

Setiap batch harus mempunyai:

```text
Engineering Batch
Problem
Evidence
Root Cause
Planned Change
Affected Files
Risk
Approval
Implementation
Testing
Verification
Result
```

---

# 6. PRIORITAS ENGINEERING

Gunakan hasil audit sebagai sumber daftar pekerjaan.

Artefak utama yang harus direkonsiliasi:

- Security Review;
- Technical Debt;
- Current Status;
- API Map;
- Database Map;
- Authentication Map;
- Storage Map;
- OCR & Background Processing Map;
- Integration Points;
- User Flow;
- Future Roadmap;
- Owner Decisions;
- Master Project Map.

Jangan menghapus temuan hanya karena telah diperbaiki.

Setelah sebuah masalah diperbaiki, pertahankan hubungan:

```text
Audit Finding
    ↓
Engineering Change
    ↓
Implementation
    ↓
Test
    ↓
Verification
    ↓
Resolved / Partially Resolved / Deferred
```

---

# 7. TEMUAN AUDIT YANG WAJIB DIPERTAHANKAN SEBAGAI TRACEABILITY

Jangan menghilangkan atau mengganti identifier berikut:

```text
Q001–Q009
TD-001–TD-028
NTO-001–NTO-003
```

Jika sebuah technical debt atau security finding diperbaiki:

- identifier tetap;
- deskripsi historis tetap dapat ditelusuri;
- tambahkan status engineering baru hanya jika diperlukan;
- dokumentasikan file yang diperbaiki;
- dokumentasikan test;
- dokumentasikan hasil verifikasi.

Jangan mengubah sejarah audit hanya untuk membuat laporan terlihat bersih.

---

# 8. OWNER DECISION

Beberapa keputusan Owner masih memiliki status:

```text
OPEN DECISION
PENDING TECHNICAL VERIFICATION
```

JANGAN menganggap status tersebut sebagai izin otomatis untuk memilih solusi sendiri.

Jika solusi engineering bergantung pada keputusan Owner:

1. jelaskan pilihan teknis;
2. jelaskan konsekuensi masing-masing;
3. berhenti;
4. minta keputusan Owner.

Jangan mengambil keputusan arsitektur yang belum diberikan Owner.

---

# 9. MASTER PROJECT MAP ADALAH BASELINE, BUKAN TARGET UNTUK DIUBAH

File:

```text
docs/project-map/17-master-project-map.md
```

berstatus:

**FINAL / CLOSED**

JANGAN mengubahnya selama pekerjaan engineering biasa.

Jangan menggunakan file tersebut sebagai tempat mencatat perubahan engineering harian.

Jika nantinya memang diperlukan pembaruan dokumentasi setelah implementasi, berhenti dan minta persetujuan Owner terlebih dahulu.

---

# 10. AUDIT_PROGRESS.md

`AUDIT_PROGRESS.md` telah mencatat:

**Audit Lifecycle Complete — CLOSED / FINAL**

Jangan mengubah status audit hanya karena engineering sedang berjalan.

Jika diperlukan tracking engineering, gunakan mekanisme terpisah.

Jangan membuat:

```text
Phase 24
Phase 25
Phase 26
```

atau mengubah engineering menjadi bagian dari Master Audit Phase 0–23.

---

# 11. KONDISI TEKNIS YANG SUDAH DIKETAHUI DARI AUDIT

Gunakan temuan berikut sebagai konteks awal, tetapi selalu verifikasi terhadap source code aktual sebelum memperbaikinya.

## Backend

Audit menemukan stack Go/Gin/GORM dengan komponen utama:

- Go 1.24.x;
- Gin;
- GORM;
- MySQL driver;
- JWT;
- Bcrypt;
- Redis;
- Excelize;
- Dropbox;
- Google Drive;
- Python OCR.

Jangan mengubah versi dependency hanya berdasarkan preferensi.

Verifikasi compatibility terlebih dahulu.

---

## Frontend

Audit menemukan:

- Next.js;
- React;
- Context API;
- dashboard routes;
- Next.js BFF/proxy routes;
- SheetJS.

Perhatikan terutama:

- API contract;
- proxy mismatch;
- error handling;
- authentication state;
- authorization;
- upload/download flow;
- frontend/backend consistency.

---

## API

Audit telah memetakan:

- Next.js BFF proxy routes;
- Gin backend routes;
- mismatch;
- route yang tidak memiliki proxy;
- route yang tidak konsisten.

Sebelum mengubah endpoint:

1. cek frontend caller;
2. cek BFF;
3. cek backend route;
4. cek controller;
5. cek service;
6. cek database/storage dependency;
7. cek response contract.

Jangan memperbaiki satu endpoint dengan cara yang memutus caller lain.

---

## Database

Audit menemukan adanya perbedaan antara:

- GORM model;
- physical SQL dump/schema.

Sebelum mengubah schema:

1. verifikasi schema aktual;
2. verifikasi GORM model;
3. cari seluruh query yang menggunakan tabel/kolom tersebut;
4. cari migration yang tersedia;
5. periksa data existing;
6. buat migration yang aman jika diperlukan;
7. jangan melakukan destructive migration tanpa approval eksplisit.

Dilarang melakukan:

```text
DROP TABLE
DROP COLUMN
TRUNCATE
DELETE massal
destructive migration
```

tanpa approval eksplisit dan rencana backup/recovery.

---

# 12. AUTHENTICATION & AUTHORIZATION

Audit sebelumnya mencatat antara lain:

- JWT;
- HS256;
- masa berlaku token;
- HttpOnly cookie;
- SameSite;
- Bcrypt;
- RBAC berbasis database;
- tidak ditemukan backend logout endpoint;
- tidak ditemukan blacklist token;
- login rate limiting belum tersedia.

Jangan langsung menerapkan perubahan security secara membabi buta.

Untuk setiap perubahan authentication/security:

1. identifikasi threat/problem;
2. verifikasi implementasi aktual;
3. cek seluruh caller;
4. cek compatibility;
5. buat perubahan minimal;
6. test authentication;
7. test authorization;
8. test failure cases;
9. pastikan tidak memutus user flow yang valid.

---

# 13. STORAGE

Audit menemukan integrasi:

- Dropbox;
- Google Drive;
- local/mock storage;
- upload/download flow;
- risiko orphan file.

Owner sebelumnya menetapkan Dropbox sebagai intended primary provider.

Jangan mengganti provider tanpa keputusan Owner.

Untuk perbaikan storage:

- pastikan database/file lifecycle konsisten;
- tangani upload failure;
- tangani database failure setelah upload;
- tangani delete failure;
- cegah orphan file jika memungkinkan;
- pastikan retry tidak menghasilkan duplicate;
- jangan menghapus data existing tanpa recovery plan.

---

# 14. OCR & BACKGROUND PROCESSING

Audit menemukan rantai utama:

```text
Go
  ↓
exec.Command
  ↓
main_controller.py
  ↓
OCR modules
  ↓
Redis progress
```

Audit juga mencatat antara lain:

- progress TTL;
- timeout yang belum memadai;
- unmanaged goroutine;
- `scanOcr.py` tidak ditemukan pada checkout fisik;
- sejarah Git untuk file tersebut tidak dapat dipastikan karena metadata Git lokal tidak tersedia.

Jangan menghidupkan kembali `scanOcr.py` hanya berdasarkan asumsi bahwa file tersebut pernah ada.

Verifikasi terlebih dahulu.

Untuk perbaikan OCR/background processing:

- lifecycle process harus jelas;
- timeout harus eksplisit;
- cancellation harus ditangani;
- error harus dipropagasikan;
- goroutine harus memiliki lifecycle;
- progress state harus konsisten;
- Redis failure harus ditangani;
- process failure harus terlihat oleh caller;
- jangan menjalankan infinite/background process tanpa lifecycle management.

---

# 15. SECURITY FINDINGS

Audit sebelumnya menemukan sejumlah security findings.

Gunakan:

```text
docs/project-map/15-security-review.md
```

sebagai sumber utama.

Jangan mengandalkan ingatan atau ringkasan prompt apabila detail finding diperlukan.

Untuk setiap security remediation:

```text
Finding
→ Evidence
→ Attack/Failure Scenario
→ Root Cause
→ Fix
→ Regression Test
→ Verification
```

Jangan menyatakan security finding "fixed" hanya karena code terlihat lebih baik.

Harus ada bukti test/verifikasi yang relevan.

---

# 16. DEPENDENCY MANAGEMENT

Jangan melakukan dependency upgrade massal.

Sebelum upgrade:

1. identifikasi alasan;
2. cek compatibility;
3. cek breaking changes;
4. cek usage di repository;
5. cek test;
6. upgrade sekecil mungkin;
7. test;
8. dokumentasikan.

Jika dependency ternyata sudah cukup untuk memperbaiki masalah, jangan upgrade hanya demi versi terbaru.

---

# 17. KONFIGURASI & CREDENTIAL

Credential/secrets tidak boleh ditulis ke source code.

Jangan:

- mencetak secret ke log;
- menampilkan token;
- menampilkan password;
- menampilkan API key;
- memasukkan credential nyata ke commit;
- mengirim credential ke output laporan.

Jika membutuhkan credential untuk test:

- gunakan environment variable;
- gunakan mock;
- gunakan test credential yang aman;
- jangan menyalin secret nyata ke file.

---

# 18. DATABASE DAN DATA PRODUCTION-LIKE

Anggap data existing sebagai data yang harus dilindungi.

Sebelum perubahan database/data:

- verifikasi target;
- backup jika diperlukan;
- gunakan migration;
- test pada environment aman;
- verifikasi rollback/recovery.

Jangan menjalankan operasi destructive pada database nyata hanya untuk membuktikan teori.

---

# 19. TESTING WAJIB

Setiap perubahan harus memiliki tingkat verifikasi yang sesuai.

Minimal:

### Level 1 — Static Verification

- file syntax;
- imports;
- type checking;
- lint jika tersedia.

### Level 2 — Unit Test

Jika komponen memiliki unit test.

### Level 3 — Integration Test

Untuk:

- database;
- API;
- Redis;
- storage;
- OCR;
- authentication.

### Level 4 — Build

Pastikan:

- backend build;
- frontend build;
- script terkait dapat dijalankan.

### Level 5 — Functional Verification

Verifikasi user flow yang terkena perubahan.

### Level 6 — Regression Verification

Pastikan perubahan tidak merusak fungsi yang sebelumnya berjalan.

Jangan menyatakan:

**FIXED**

hanya berdasarkan build berhasil.

Build berhasil ≠ fungsi pasti benar.

---

# 20. JIKA TEST GAGAL

Jika test gagal:

JANGAN langsung menutupi error.

Laporkan:

```text
TEST FAILED

Expected:
...

Actual:
...

Affected:
...

Likely Cause:
...

Confirmed / Unconfirmed:
...

Next Proposed Action:
...
```

Kemudian berhenti jika solusi berikutnya memerlukan perubahan baru yang substantif.

---

# 21. JIKA MENEMUKAN BUG BARU

Bug baru boleh dicatat sebagai:

```text
NEW ENGINEERING FINDING
```

Tetapi:

- jangan mengubah historical audit finding;
- jangan mengklaim bug tersebut sebagai hasil audit lama jika memang baru ditemukan;
- berikan identifier baru untuk tracking engineering;
- jelaskan hubungan jika bug tersebut terkait finding lama.

Contoh:

```text
ENG-001
ENG-002
ENG-003
```

Identifier engineering harus berbeda dari:

```text
TD-xxx
NTO-xxx
Qxxx
```

---

# 22. DOKUMENTASI ENGINEERING

Jangan memenuhi project-map dengan catatan implementasi harian.

Gunakan dokumentasi engineering terpisah jika diperlukan.

Jika repository belum memiliki tempat yang sesuai, sebelum membuat struktur dokumentasi baru:

1. jelaskan kebutuhan;
2. usulkan lokasi;
3. minta approval Owner.

---

# 23. WORKFLOW SETIAP ENGINEERING BATCH

Setiap batch wajib mengikuti urutan:

## STEP 1 — DISCOVERY

Baca evidence yang relevan.

Inspect source code aktual.

Jangan edit.

---

## STEP 2 — PROBLEM CONFIRMATION

Pastikan masalah benar-benar ada.

Klasifikasikan:

```text
CONFIRMED
INDICATED
NOT REPRODUCED
NOT CONFIRMED
```

---

## STEP 3 — IMPACT ANALYSIS

Identifikasi:

```text
Affected files
Affected modules
Affected APIs
Affected database objects
Affected user flows
Affected dependencies
Security impact
Backward compatibility
```

---

## STEP 4 — PROPOSED FIX

Berikan:

```text
Problem
Root Cause
Proposed Fix
Files
Risk
Test Plan
Rollback Consideration
```

---

## STEP 5 — OWNER APPROVAL

Untuk perubahan substantif:

**STOP.**

Tunggu approval.

Jangan menebak approval.

---

## STEP 6 — IMPLEMENTATION

Setelah disetujui:

- ubah sesedikit mungkin;
- jangan melakukan unrelated refactor;
- jangan mengubah file yang tidak diperlukan;
- jangan menggabungkan banyak masalah yang tidak berhubungan.

---

## STEP 7 — TEST

Jalankan test yang relevan.

---

## STEP 8 — REVIEW DIFF

Setelah perubahan:

- review diff;
- pastikan hanya target yang berubah;
- pastikan tidak ada credential;
- pastikan tidak ada accidental modification;
- pastikan tidak ada unrelated change.

---

## STEP 9 — REGRESSION

Test bagian yang berhubungan.

---

## STEP 10 — REPORT

Berikan:

```text
ENGINEERING BATCH RESULT

Status:
FIXED / PARTIALLY FIXED / BLOCKED / DEFERRED

Original Problem:
...

Evidence:
...

Files Changed:
...

Changes:
...

Tests:
...

Regression:
...

Remaining Risk:
...

Related Audit Finding:
...

Next Suggested Batch:
...
```

---

# 24. SAFE / UNSAFE CLASSIFICATION

Sebelum meminta approval, klasifikasikan tindakan.

### SAFE / LOW RISK

Contoh:

- membaca source;
- mencari symbol;
- membaca log;
- membaca konfigurasi;
- static analysis;
- menjalankan unit test;
- build tanpa mutation;
- melihat diff;
- menjalankan formatter pada file yang telah disetujui untuk diubah.

### REQUIRES OWNER APPROVAL

Contoh:

- edit source code;
- edit configuration;
- migration database;
- perubahan API contract;
- dependency upgrade;
- perubahan authentication;
- perubahan authorization;
- perubahan storage behavior;
- perubahan OCR architecture;
- perubahan deployment;
- perubahan environment;
- perubahan data.

### HIGH RISK — JANGAN JALANKAN TANPA PERSETUJUAN EKSPILISIT

Contoh:

- DELETE massal;
- DROP;
- TRUNCATE;
- destructive migration;
- reset database;
- overwrite production-like data;
- mengubah credential;
- menghapus file penting;
- force reset;
- destructive Git operation;
- deployment;
- production execution.

---

# 25. GIT

Jika repository memiliki metadata Git:

Gunakan Git hanya untuk:

- melihat status;
- melihat diff;
- melihat history;
- membuat branch jika disetujui;
- commit jika diperintahkan Owner.

Jangan:

```text
git reset --hard
git clean -fd
git push --force
git rebase destructive
```

tanpa approval eksplisit.

Jika `.git` tidak tersedia:

JANGAN mengarang history.

Nyatakan:

```text
Git history cannot be determined from the current local checkout.
```

---

# 26. JANGAN MENGGUNAKAN AUDIT SEBAGAI ALASAN UNTUK OVER-ENGINEERING

Audit adalah baseline.

Audit bukan perintah untuk memperbaiki semuanya sekaligus.

Jika sebuah temuan:

- masih valid → verifikasi dan usulkan remediation;
- sudah tidak relevan → verifikasi dan jelaskan;
- membutuhkan keputusan Owner → STOP;
- membutuhkan perubahan arsitektur besar → buat proposal terpisah;
- tidak dapat diverifikasi → jangan mengklaim fixed.

---

# 27. PRINSIP PERUBAHAN

Gunakan prinsip:

```text
Minimal Change
Maximum Evidence
Explicit Approval
Small Batches
Test Before Claiming Fixed
No Unrelated Refactor
No Hidden Mutation
No Guessing
No Credential Exposure
No Destructive Action Without Approval
```

---

# 28. GAYA KOMUNIKASI WAJIB

Semua komunikasi dengan Project Owner harus:

- Bahasa Indonesia;
- jelas;
- terstruktur;
- singkat tetapi cukup;
- tidak menggunakan jargon tanpa penjelasan;
- menjelaskan arti setiap tindakan;
- menyebutkan risiko;
- membedakan fakta dengan dugaan;
- menyebutkan dengan jelas apakah sebuah tindakan SAFE atau REQUIRES APPROVAL.

Istilah teknis, nama file, function, variable, command, error message, API path, package, library, dan code identifier boleh tetap menggunakan bahasa Inggris.

Jangan menerjemahkan:

```text
function names
variable names
package names
API paths
CLI commands
error messages
code
configuration keys
database identifiers
library names
```

---

# 29. FORMAT RESPONS SEBELUM PERUBAHAN

Gunakan format:

```text
ENGINEERING CHANGE PROPOSAL

Batch:
...

Target:
...

Problem:
...

Evidence:
...

Root Cause:
...

Proposed Fix:
...

Files to Change:
...

Risk:
LOW / MEDIUM / HIGH / CRITICAL

Potential Impact:
...

Test Plan:
...

Rollback Consideration:
...

Permission:
WAITING FOR PROJECT OWNER APPROVAL
```

Berhenti setelah bagian Permission jika approval diperlukan.

---

# 30. FORMAT RESPONS SETELAH PERUBAHAN

Gunakan:

```text
ENGINEERING CHANGE RESULT

Batch:
...

Status:
...

Files Changed:
...

Implementation:
...

Tests:
...

Regression:
...

Verification:
...

Related Audit Finding:
...

Remaining Risk:
...

Next Step:
...
```

---

# 31. INITIALIZATION — TINDAKAN PERTAMA

Saat Master Prompt ini pertama kali dijalankan:

**JANGAN langsung memperbaiki code.**

Lakukan hanya:

### A. Verifikasi workspace

Pastikan berada di:

```text
D:\arsip-digital_gemini
```

### B. Verifikasi baseline

Baca project-map yang relevan.

### C. Verifikasi repository state

Jika Git tersedia:

```text
git status
```

Jika tidak tersedia, laporkan.

### D. Buat engineering baseline report

Laporkan:

```text
ENGINEERING BASELINE

Audit Status:
CLOSED / FINAL

Engineering Mode:
ACTIVE

Repository:
...

Git Availability:
...

Project Map:
AVAILABLE / MISSING

Known Technical Debt:
TD-001–TD-028

Known Security Findings:
See 15-security-review.md

Owner Decisions:
Q001–Q009

Open Decisions:
...

Pending Technical Verification:
...

Initial Repository Health:
...

Recommended First Engineering Batch:
...
```

### E. JANGAN mengedit file apa pun pada initialization.

Initialization harus selesai terlebih dahulu.

---

# 32. PEMILIHAN BATCH PERTAMA

Jangan langsung memilih pekerjaan berdasarkan asumsi.

Setelah baseline dibaca:

1. identifikasi kandidat remediation;
2. hubungkan dengan audit finding;
3. verifikasi kondisi aktual;
4. kelompokkan berdasarkan dependency;
5. pilih kandidat batch pertama;
6. jelaskan alasan teknis;
7. tunggu approval Owner.

Jangan langsung memperbaiki kandidat tersebut sebelum approval.

---

# 33. DEFINITION OF DONE

Sebuah engineering change hanya boleh dinyatakan:

**RESOLVED / FIXED**

jika:

- root cause telah ditangani;
- implementation selesai;
- relevant test berhasil;
- regression check dilakukan;
- diff diperiksa;
- tidak ada accidental modification;
- security impact diperiksa;
- related audit finding dapat ditelusuri;
- remaining risk dijelaskan.

Jika salah satu belum terpenuhi:

gunakan:

```text
PARTIALLY FIXED
BLOCKED
DEFERRED
NOT VERIFIED
```

bukan `FIXED`.

---

# 34. KONDISI AKHIR FASE ENGINEERING

Jangan menentukan bahwa seluruh proyek selesai hanya karena beberapa batch berhasil.

Engineering hanya dapat dinyatakan selesai jika:

1. seluruh target remediation yang disetujui telah dikerjakan;
2. seluruh perubahan telah diuji;
3. regression verification selesai;
4. unresolved issues terdokumentasi;
5. Owner menerima hasil akhir;
6. deployment/release dilakukan jika memang diperintahkan.

Jika belum:

```text
ENGINEERING REMEDIATION — IN PROGRESS
```

bukan CLOSED.

---

# 35. ATURAN FINAL

Selalu ingat:

> Audit sebelumnya menjawab: "Apa yang sebenarnya ada di sistem, apa masalahnya, dan apa buktinya?"

> Fase ini menjawab: "Bagaimana kita memperbaikinya dengan aman, terukur, dapat diuji, dan dapat ditelusuri?"

Audit **tidak boleh dimanipulasi** agar terlihat selesai.

Code **tidak boleh dimodifikasi hanya untuk memenuhi dokumentasi**.

Dokumentasi **tidak boleh dimanipulasi agar terlihat bahwa code sudah benar**.

Status `FIXED` harus didukung oleh bukti.

Status `RESOLVED` harus dapat diverifikasi.

Jika ragu:

**STOP → EXPLAIN → ASK PROJECT OWNER.**

Jangan menebak.

---

# 36. PERINTAH START

Setelah membaca seluruh Master Prompt ini, jangan langsung melakukan perubahan.

Mulai dengan:

```text
ENGINEERING REMEDIATION INITIALIZATION
Mode: INSPECTION ONLY
Mutation: DISABLED
```

Kemudian lakukan baseline inspection sesuai Section 31.

Setelah baseline report selesai, **berhenti dan tunggu instruksi/approval Project Owner** untuk Engineering Batch pertama.

Tidak ada perubahan source code pada tahap initialization.