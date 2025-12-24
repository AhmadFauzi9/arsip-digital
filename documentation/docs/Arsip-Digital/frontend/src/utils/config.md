---
sidebar_position: 24
title: Konfigurasi URL Aplikasi
sidebar_label: config.js
Slug: Arsip-Digital/frontend/src/utils/config
---

## 🧭 Konfigurasi URL Aplikasi (Shared)

<Highlight>**File Path:** `frontend/src/utils/config.js`</Highlight>

File `config.js` adalah **pusat konfigurasi URL** yang dipakai bersama oleh seluruh lapisan Next.js: **Client Component**, **Server Component**, dan **API Route**. Ia menyediakan dua hal utama:

1. **Konstanta base URL** untuk Next.js dan backend eksternal.
2. **Helper pembentuk URL** agar pemanggilan endpoint konsisten dan bebas duplikasi string.

Dokumen ini menjelaskan _mengapa_ file ini harus “steril” (tanpa akses browser), dan _bagaimana_ ia menjadi fondasi untuk alur upload ijazah:  
**Frontend ➜ Next.js API Route (`/api/...`) ➜ Backend eksternal (`BACKEND_API_BASE/api/...`)**

---

## ✨ Fitur Utama

1. **Aman untuk semua runtime**
   - File ini **boleh di-import di Server Component, API Route, dan Client Component**.
2. **Anti-akses browser**
   - Tidak ada `window`, `document`, atau `localStorage`, sehingga tidak memicu error saat dieksekusi di server.
3. **Single Source of Truth untuk URL**
   - Base URL tidak disebar di banyak file; cukup dari environment variables.
4. **Helper URL internal Next.js**
   - `api(path)` membentuk URL internal: `NEXT_API_BASE + /api + path`.
5. **Helper URL backend eksternal**
   - `backendApi(path)` membentuk URL backend: `BACKEND_API_BASE + /api + path`.

---

## 🧭 Posisi File Ini dalam Alur “Upload Ijazah”

Dalam alur upload ijazah, file ini dipakai di dua titik penting:

1. **Client-side (Form Upload)**
   - Frontend memanggil `api("/ijazah/upload")` agar request masuk ke **Next.js API Route**, bukan langsung ke backend.
2. **Server-side (API Route)**
   - API Route memanggil `backendApi("/ijazah/upload")` untuk meneruskan upload ke backend eksternal.

Dengan kata lain, `config.js` adalah “peta alamat” yang memastikan semua komponen menulis alamat dengan format yang sama.

---

## 👀 Visual vs Logika

### Visual (yang pengguna lihat)

- Tidak ada UI langsung. File ini murni “infrastruktur”.

### Logika (yang terjadi di balik layar)

- Menentukan base URL aplikasi dari environment variables.
- Menyediakan fungsi pembentuk URL agar endpoint stabil dan tidak rawan typo.

---

## 🧠 Analogi Dunia Nyata

Bayangkan proyek ini seperti **perusahaan logistik**:

- `NEXT_API_BASE` = alamat kantor cabang (aplikasi Next.js)
- `BACKEND_API_BASE` = alamat gudang pusat (backend eksternal)
- `api(path)` = cara menuliskan alamat “cabang + loket layanan” (selalu lewat `/api`)
- `backendApi(path)` = cara menuliskan alamat “gudang pusat + pintu masuk” (selalu lewat `/api`)

Tanpa standar alamat seperti ini, tiap orang bisa menulis alamat berbeda-beda, dan paket (request) mudah tersasar.

---

## 🧩 Konfigurasi Environment yang Dipakai

File ini membaca environment variables berikut:

- `NEXT_PUBLIC_APP_URL`
  - Base URL untuk aplikasi Next.js.
- `NEXT_PUBLIC_BACKEND_URL`
  - Base URL untuk backend eksternal.

Jika env tidak diisi, ada fallback:

- Next.js: `http://localhost:3000`
- Backend: `http://localhost:8084`

Catatan: prefix `NEXT_PUBLIC_` berarti variabel ini boleh terbaca di sisi client. Ini **wajar** untuk base URL, tetapi pastikan tidak ada rahasia (secret) yang dimasukkan ke env dengan prefix ini.

---

## 🧱 Bedah Fungsi `api(path)`

Tujuan fungsi ini: membentuk URL internal Next.js dengan pola:

- `NEXT_API_BASE + "/api" + path`

Contoh:

- `api("/ijazah/upload")`
  ➜ `http://localhost:3000/api/ijazah/upload`

Mengapa tidak langsung `"/api/..."` saja?

- Karena di beberapa kondisi (deploy, reverse proxy, multi-domain), `NEXT_API_BASE` membantu menghasilkan URL absolut yang konsisten.

---

## 🧱 Bedah Fungsi `backendApi(path)`

Tujuan fungsi ini: membentuk URL backend eksternal dengan pola:

- `BACKEND_API_BASE + "/api" + path`

Contoh:

- `backendApi("/ijazah/upload")`
  ➜ `http://localhost:8084/api/ijazah/upload`

Mengapa selalu menambahkan `"/api"`?

- Agar struktur endpoint backend punya “gerbang” yang konsisten (misal: semua endpoint backend berada di bawah `/api/...`).

---

## 🔁 Diagram Alur Pemakaian `api()` dan `backendApi()`

```mermaid
flowchart LR
  U[User] --> F[Frontend Form]
  F -->|api('/ijazah/upload')| NX[Next.js API Route<br/>/api/ijazah/upload]
  NX -->|backendApi('/ijazah/upload')| BE[Backend Eksternal<br/>/api/ijazah/upload]
```

````

---

## ✅ Checklist Kepatuhan “Shared Config”

- [x] Tidak mengakses `window/document/localStorage` (aman di server).
- [x] Menggunakan env variables untuk base URL.
- [x] Menyediakan helper URL agar pemanggilan endpoint konsisten.

---

## 🧾 Catatan Perawatan (Maintenance Notes)

Jika suatu hari path gateway berubah (misalnya backend tidak lagi memakai prefix `/api`), maka perubahan cukup dilakukan di **satu tempat**: `backendApi()`.

---

## ✅ Full Code (Sumber Utuh)

```js
// src/utils/config.js

/**
 * =====================================================================================
 * KONFIGURASI URL (SHARED)
 * =====================================================================================
 * File ini AMAN untuk di-import di Server Component, API Route, maupun Client Component.
 * Tidak boleh ada kode yang mengakses 'window', 'document', atau 'localStorage' di sini.
 */

// URL untuk aplikasi Next.js Anda
export const NEXT_API_BASE =
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

// URL untuk backend eksternal Anda
export const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";

/**
 * Helper untuk URL Internal Next.js
 */
export function api(path) {
  return `${NEXT_API_BASE}/api${path}`;
}

/**
 * Helper untuk URL Backend Eksternal
 */
export function backendApi(path) {
  return `${BACKEND_API_BASE}/api${path}`;
}
```

---
````
