---
sidebar_position: 62
title: Middleware Auth Routing (Next.js)
sidebar_label: middleware.js
slug: Arsip-Digital/frontend/middleware
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `middleware.js`</Highlight>

`middleware.js` adalah middleware Next.js untuk:

1. **Membatasi akses** ke route tertentu jika user belum login (tanpa cookie `token`)
2. **Mencegah user yang sudah login** membuka halaman `/login` (auto redirect ke `/home`)
3. Mengatur matcher agar middleware hanya jalan di halaman tertentu (bukan static assets)

---

## 🧭 Konsep Route

### Protected Routes

Jika route cocok dengan `protectedRoutes` dan **token tidak ada**, maka:

- redirect ke `/login?redirect=<pathname>`

### Public Only Routes

Jika user **sudah punya token** dan mengakses `/login`:

- redirect ke `/home`

---

## ✅ Bypass Khusus Upload API

Ada bypass eksplisit:

- jika pathname diawali `/api/berkas_siswa/upload` → `NextResponse.next()`

Tujuannya memastikan request upload tidak terganggu middleware.

---

## 🧩 Matcher

```js
matcher: ["/((?!api|_next/static|_next/image|favicon.ico|public).*)"];
```

Artinya middleware akan berjalan untuk semua path, **kecuali**:

- `/api/*`
- `/_next/static/*`
- `/_next/image/*`
- `/favicon.ico`
- `/public/*`

---

## ⚠️ Catatan Konsistensi Project

Di modul Arsip Ijazah, banyak endpoint ada di `/api/ijazah/...`.
Karena matcher mengecualikan `/api`, middleware tidak akan mengamankan API route tersebut.
Keamanan API tetap mengandalkan:

- pengecekan cookie/token di API Route (`route.js`)
- pengecekan token di backend.

---

## ✅ Full Code (Sumber Utuh)

```js
// middleware.js
import { NextResponse } from "next/server";
import { match } from "path-to-regexp";

const protectedRoutes = [
  "/home",
  "/profile",
  "/settings",
  "/admin",
  "/api/user",
  "/berkas_siswa",
  "/register",
];

const publicOnlyRoutes = ["/login"];

export function middleware(request) {
  const { pathname } = request.nextUrl;

  // --- 1. BYPASS WAJIB UNTUK ROUTE API ---
  // Tambahkan ini agar middleware 100% mengabaikan request ke API upload
  if (pathname.startsWith("/api/berkas_siswa/upload")) {
    return NextResponse.next();
  }

  const token = request.cookies.get("token")?.value;

  // --- Cek Rute yang Dilindungi ---
  const isProtectedRoute = protectedRoutes.some((route) => {
    // Pastikan regex hanya mencocokkan halaman frontend, bukan API jika nama mirip
    const regex = match(route, { decode: decodeURIComponent });
    return !!regex(pathname);
  });

  if (isProtectedRoute && !token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // --- Cek Rute Publik Saja ---
  if (publicOnlyRoutes.includes(pathname) && token) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Pastikan matcher ini benar
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|public).*)"],
};
```
