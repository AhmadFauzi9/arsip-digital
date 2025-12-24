---
sidebar_position: 47
title: Proxy List Arsip Ijazah via Next.js API Route
sidebar_label: route.js
Slug: Arsip-Digital/frontend/src/app/api/ijazah/list/route
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/api/ijazah/list/route.js`</Highlight>

API Route ini adalah **proxy** untuk mengambil daftar arsip ijazah.

Kenapa proxy?

- frontend cukup memanggil domain Next.js (`/api/ijazah/list`)
- token diambil dari **cookie server-side**
- request ke backend eksternal jadi terkontrol dan bebas masalah CORS

---

## 🧾 Spesifikasi Endpoint

| Item       | Nilai                                        |
| ---------- | -------------------------------------------- |
| Endpoint   | `GET /api/ijazah/list`                       |
| Auth       | cookie `token` (server-side)                 |
| Forward To | `GET <BACKEND>/api/ijazah/list`              |
| Output     | JSON dari backend (umumnya `{"data":[...]}`) |

---

## 🧩 Alur Implementasi

1. Ambil cookie `token` via `cookies()`
2. Jika token kosong ➜ `401 Unauthorized`
3. Bentuk `backendUrl` dari:

- `process.env.NEXT_PUBLIC_BACKEND_URL` atau fallback `http://localhost:8084`

4. Fetch ke backend dengan header `Authorization: Bearer <token>`
5. Jika backend error ➜ forward status + error generic
6. Jika sukses ➜ forward JSON backend apa adanya

> Catatan: file ini tidak memakai helper `backendApi()` (berbeda dari beberapa route lain). Secara fungsi tidak masalah, tapi untuk konsistensi sebaiknya memakai helper yang sama.

---

## 🔁 Diagram Alur

```mermaid
sequenceDiagram
  autonumber
  participant FE as Frontend Page
  participant NX as Next.js API Route
  participant BE as Backend Go

  FE->>NX: GET /api/ijazah/list
  NX->>NX: read cookie token
  alt token kosong
    NX-->>FE: 401
  else token ada
    NX->>BE: GET /api/ijazah/list + Authorization
    BE-->>NX: 200 JSON
    NX-->>FE: 200 JSON
  end
```

---

## ✅ Full Code (Sumber Utuh)

```js
// src/app/api/ijazah/upload/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

// Izinkan durasi eksekusi lebih lama di Vercel/Next.js (jika deploy serverless)
export const maxDuration = 300; // 5 menit
export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    console.log(`🚀 [Next.js] Mulai Upload Ijazah ke Backend...`);

    // Setup Timeout Manual (misal 10 menit / 600 detik)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600000);

    try {
      const backendResponse = await fetch(backendApi(`/ijazah/upload`), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: formData,
        cache: "no-store",
        // PENTING UNTUK FILE UPLOAD:
        duplex: "half",
        signal: controller.signal,
      });

      clearTimeout(timeoutId); // Hapus timer jika selesai sebelum timeout

      const responseText = await backendResponse.text();
      let data;

      try {
        data = JSON.parse(responseText);
      } catch (e) {
        console.error("❌ Backend Raw Response:", responseText);
        return NextResponse.json(
          { error: "Respon backend tidak valid", details: responseText },
          { status: backendResponse.status || 500 }
        );
      }

      if (!backendResponse.ok) {
        console.error("❌ Backend Error:", data);
        return NextResponse.json(data, { status: backendResponse.status });
      }

      console.log("✅ [Next.js] Upload Berhasil");
      return NextResponse.json(data, { status: 200 });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      if (fetchError.name === "AbortError") {
        return NextResponse.json(
          {
            error: "Request Timeout: Backend terlalu lama merespon (>10 menit)",
          },
          { status: 504 }
        );
      }
      throw fetchError;
    }
  } catch (error) {
    console.error("🔥 API Route Upload Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
```
