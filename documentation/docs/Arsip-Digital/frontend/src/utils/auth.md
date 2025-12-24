---
sidebar_position: 25
title: Manajemen Autentikasi Client-Side
sidebar_label: auth.js
Slug: Arsip-Digital/frontend/src/utils/auth
---

## 🛡️ Manajemen Autentikasi Client-Side

<Highlight>**File Path:** `frontend/src/utils/auth.js`</Highlight>

File `auth.js` adalah “toolbox” autentikasi yang **khusus client-side**. Di dalamnya ada mekanisme membaca token dari **cookie** dan **localStorage**, lalu membungkus `fetch()` agar:

- otomatis menambahkan header `Authorization: Bearer <token>`
- otomatis menangani response error, termasuk `401 Unauthorized`
- bisa mengirim JSON maupun `FormData` tanpa salah header

Dalam alur upload ijazah, komponen form memanggil:

- `makeAuthenticatedRequest(api("/ijazah/upload"), { method: "POST", body: formData })`

Artinya, file ini menjadi “penjaga gerbang” sebelum request meninggalkan browser.

---

## ✨ Fitur Utama

1. **Ambil token dari dua sumber**
   - `localStorage` (melalui `getAuth()`)
   - `cookie` (melalui `getTokenFromCookie()`)
2. **Request wrapper dengan Auto-Auth**
   - `makeAuthenticatedRequest()` menambahkan header Authorization jika token tersedia.
3. **Deteksi payload FormData**
   - Jika body adalah `FormData`, wrapper **tidak** memaksa `Content-Type: application/json`.
4. **Auto-redirect saat sesi habis**
   - Jika backend balas `401`, user diberi informasi lalu diarahkan ke `/login`.
5. **Error object diperkaya**
   - Error yang dilempar memiliki `error.status` dan `error.response` agar UI bisa membedakan (misal 409 vs error lain).
6. **Logout terpusat**
   - `logout()` memanggil API logout, membersihkan sesi lokal, lalu mengarahkan user ke login.

---

## 🧭 Posisi File Ini dalam Alur “Upload Ijazah”

Urutan logika yang ideal:

1. User mengisi form upload (frontend)
2. Frontend membangun `FormData`
3. Frontend memanggil `makeAuthenticatedRequest(...)`
4. Wrapper menambahkan `Authorization` dan mengirim request
5. Jika token invalid/expired, wrapper menangkap `401` dan mengarahkan ulang ke login

Dengan kata lain, `auth.js` adalah “lapisan keselamatan” yang memastikan request _benar-benar_ membawa identitas user.

---

## 👀 Visual vs Logika

### Visual (yang pengguna lihat)

- Secara tidak langsung, pengguna bisa melihat:
  - modal info saat sesi habis
  - redirect ke halaman login

### Logika (yang terjadi di balik layar)

- Membaca token dari cookie/localStorage.
- Mengatur header request dengan benar (JSON vs FormData).
- Parsing response (teks → JSON jika memungkinkan).
- Melempar error yang “informatif” agar UI bisa menampilkan pesan yang tepat.

---

## 🧠 Analogi Dunia Nyata

Anggap aplikasi ini seperti gedung perkantoran:

- **Token** = kartu akses karyawan
- **Cookie** = kartu akses yang selalu dibawa di dompet (otomatis ikut)
- **makeAuthenticatedRequest** = satpam yang:
  1. memeriksa kartu akses,
  2. menempelkan stiker izin masuk ke surat (header Authorization),
  3. kalau kartu sudah kedaluwarsa, satpam langsung mengarahkan ke pos pendaftaran ulang (login).

---

## 🧩 Bedah Fungsi-Fungsi Utama

### 1) `getAuth()` dan `getAuthToken()`

`getAuth()` membaca `token` dan `role` dari `localStorage`. Ia defensif:

- jika dijalankan di server (`window` undefined), return `null`
- jika error akses storage, return `null`

`getAuthToken()` hanya “jalan pintas” untuk mengambil token saja.

**Kapan ini berguna?**

- Untuk kondisi UI yang tidak butuh request, misalnya menampilkan role user di sidebar.
- Tetapi untuk request, file ini lebih mengandalkan token cookie (lihat fungsi berikutnya).

---

### 2) `getTokenFromCookie()`

Fungsi ini membaca cookie `token=` dari `document.cookie`.

Mengapa cookie diprioritaskan untuk request?

- Cookie bisa ikut “secara otomatis” pada request (dengan `credentials: "include"`).
- Pola ini umum ketika backend/Next route menulis token ke cookie sebagai sesi.

---

### 3) `makeAuthenticatedRequest(url, options)`

Ini inti file: wrapper `fetch()`.

#### a) Deteksi FormData vs JSON

Jika body adalah `FormData`:

- wrapper **tidak** memasang `Content-Type: application/json`

Alasannya:

- Untuk `multipart/form-data`, browser yang harus menentukan boundary.
- Memaksa Content-Type manual sering membuat upload gagal.

#### b) Menambahkan Authorization

Jika token tersedia:

- menambahkan `Authorization: Bearer <token>`

#### c) `credentials: "include"`

Ini memerintahkan fetch agar cookie ikut terkirim. Berguna untuk:

- sesi berbasis cookie
- backend yang memvalidasi session cookie

#### d) Penanganan `401 Unauthorized`

Jika response status 401:

- menampilkan modal info
- redirect ke `/login`
- melempar Error agar pemanggil juga tahu request gagal

#### e) Parsing respons

Wrapper membaca `response.text()`, lalu:

- mencoba parse JSON
- jika gagal, data dianggap string (raw text)

#### f) Melempar error “berkonteks”

Jika `!response.ok`, wrapper membangun error:

- pesan: dari `data.message` atau `data.error`, atau fallback ke status text
- properti tambahan: `error.status` dan `error.response`

Ini penting agar UI bisa membuat keputusan, misalnya:

- `409` = tampilkan peringatan “data sudah ada”
- `500` = tampilkan error umum

---

### 4) `clearAuth()` dan `logout(router)`

- `clearAuth()` membersihkan:

  - `localStorage.token`
  - `localStorage.role`
  - cookie `token` (di-expire)

- `logout(router)`:
  1. mencoba hit API logout: `POST api("/auth/logout")`
  2. apa pun hasilnya, tetap melakukan `clearAuth()`
  3. mengarahkan ke `/login` (via Next router atau `window.location`)

---

## 🔁 Diagram Alur Request Wrapper

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant UI as Komponen Frontend
  participant A as makeAuthenticatedRequest()
  participant S as Server/Backend

  U->>UI: Klik aksi yang butuh data (misal Upload)
  UI->>A: makeAuthenticatedRequest(url, options)
  A->>A: Ambil token dari cookie
  A->>A: Susun headers (JSON vs FormData)
  A->>S: fetch(url) + Authorization + credentials:include
  alt Response 200-299
    S-->>A: OK + body
    A-->>UI: return data
  else Response 401
    S-->>A: 401 Unauthorized
    A-->>UI: throw Error + redirect /login
  else Response error lain
    S-->>A: 4xx/5xx
    A-->>UI: throw Error(status, response)
  end
```

---

## ✅ Checklist Praktik Aman

- [x] Tidak memaksa `Content-Type` saat body adalah FormData.
- [x] Menangani error jaringan (try/catch fetch).
- [x] Menyediakan `status` di error agar UI bisa branching.
- [x] Memastikan redirect saat sesi habis.

---

## 🧾 Catatan Perapian Kode

- `safeCloseModal` di-import tetapi tidak digunakan. Ini tidak merusak runtime, namun bisa dibersihkan agar linting lebih rapi.

---

## ✅ Full Code (Sumber Utuh)

```js
"use client";

import { api } from "./config";
import { safeOpenModal, safeCloseModal } from "@/components/Modal";

/**
 * =====================================================================================
 * MANAJEMEN AUTHENTICATION (CLIENT-SIDE ONLY)
 * =====================================================================================
 * Berisi logika yang membutuhkan akses ke browser (cookie, localStorage, window).
 */

export function getAuth() {
  if (typeof window === "undefined") return null;
  try {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    if (!token) return null;
    return { token, role };
  } catch {
    return null;
  }
}

export function getAuthToken() {
  const auth = getAuth();
  return auth?.token || null;
}

/**
 * Mengambil token dari cookie browser.
 */
export function getTokenFromCookie() {
  if (typeof document === "undefined") return null;

  const name = "token=";
  const decodedCookie = decodeURIComponent(document.cookie);
  const ca = decodedCookie.split(";");

  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === " ") c = c.substring(1);
    if (c.indexOf(name) === 0) return c.substring(name.length, c.length);
  }
  return null;
}

/**
 * Request Wrapper dengan Auto-Auth
 */
export async function makeAuthenticatedRequest(url, options = {}) {
  const token = getTokenFromCookie();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch (error) {
    const networkError = new Error(
      `Network error: ${error.message || "Tidak dapat terhubung ke server."}`
    );
    networkError.cause = error;
    throw networkError;
  }

  if (response.status === 401) {
    console.error(`[AUTH ERROR] 401 Unauthorized detected from URL: ${url}`); // <-- Tambahkan Log ini
    console.error("Session expired. Redirecting...");

    if (typeof window !== "undefined") {
      // Opsional: Beri delay sedikit agar log terbaca
      // window.location.href = "/login";
      // Ganti redirect langsung dengan event atau alert sementara untuk debugging
      safeOpenModal(
        "info",
        `Sesi habis saat akses: ${url}. Silakan login ulang.`
      );
      window.location.href = "/login";
    }
    throw new Error("Sesi berakhir. Silakan login ulang.");
  }

  let responseText = "";
  try {
    responseText = await response.text();
  } catch {
    /* Ignore */
  }

  let data = null;
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = responseText;
    }
  }

  if (!response.ok) {
    const errorMessage =
      (data && (data.message || data.error)) ||
      `Server error: ${response.status} ${response.statusText}`;
    const error = new Error(errorMessage);
    error.status = response.status;
    error.response = data;
    throw error;
  }

  return data;
}

/**
 * Membersihkan sesi lokal
 */
export function clearAuth() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    document.cookie = "token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
  }
}

/**
 * Logout
 */
export async function logout(router) {
  try {
    // Panggil API route logout (gunakan helper api() dari config)
    await fetch(api("/auth/logout"), { method: "POST" });
  } catch (error) {
    console.error("Logout API failed:", error);
  } finally {
    clearAuth();
    if (router?.push) {
      router.push("/login");
      router.refresh();
    } else if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  }
}
```

---
