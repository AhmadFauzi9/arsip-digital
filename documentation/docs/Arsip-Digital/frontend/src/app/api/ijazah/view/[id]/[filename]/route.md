---
sidebar_position: 63
title: Proxy View PDF Ijazah (Inline)
sidebar_label: "[id]/[filename]/route.js"
slug: Arsip-Digital/frontend/src/app/api/ijazah/view/[id]/[filename]/route
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/api/ijazah/view/[id]/[filename]/route.js`</Highlight>

Route ini mem-proxy request **lihat (inline)** PDF ijazah dari browser ke backend. Ia mengambil `token` dari cookie server-side, lalu melakukan fetch ke backend dan mengembalikan `application/pdf` dengan `Content-Disposition: inline`.

---

## 🧾 Kontrak Endpoint

| Item           | Nilai                                            |
| -------------- | ------------------------------------------------ |
| Method         | `GET`                                            |
| Path           | `/api/ijazah/view/:id/:filename`                 |
| Auth           | cookie `token` → `Authorization: Bearer <token>` |
| Backend target | `GET <BACKEND>/api/ijazah/view/:id/:filename`    |
| Output         | PDF stream (`application/pdf`, inline)           |

---

## 🧠 Catatan Penting

- File name **tidak di-encode** di sini; pastikan caller sudah `encodeURIComponent(filename)`.
- Jika backend mengembalikan non-OK, route ini mengembalikan JSON `{error, details}` dengan status backend.
- Menggunakan `arrayBuffer()` lalu `new NextResponse(blob)` untuk streaming PDF ke browser.

---

## ✅ Full Code (Sumber Utuh)

```js
// src/app/api/ijazah/view/[id]/[filename]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET(request, { params }) {
  try {
    // Tangani params untuk Next.js 15 / 14
    const resolvedParams = await params;
    const { id, filename } = resolvedParams;

    console.log("========================================");
    console.log(`🔍 [NEXT.JS] Request Masuk!`);
    console.log(`👉 ID: ${id}`);
    console.log(`👉 Filename: ${filename}`);

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      console.log("❌ Token tidak ada");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Cek URL Backend yang ditembak
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/ijazah/view/${id}/${filename}`;

    console.log(`📡 Tembak Backend: ${backendUrl}`);

    const backendResponse = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    console.log(
      `📥 Status Backend: ${backendResponse.status} ${backendResponse.statusText}`
    );

    if (!backendResponse.ok) {
      // Jika Backend 404, kita log response-nya
      const errorText = await backendResponse.text();
      console.log("❌ Pesan Error Backend:", errorText);
      console.log("========================================");

      return NextResponse.json(
        { error: "Backend Error", details: errorText },
        { status: backendResponse.status }
      );
    }

    console.log("✅ Sukses! Streaming PDF ke browser...");
    console.log("========================================");

    const blob = await backendResponse.arrayBuffer();
    const headers = new Headers();
    headers.set("Content-Type", "application/pdf");
    headers.set("Content-Disposition", `inline; filename="${filename}"`);

    return new NextResponse(blob, { status: 200, headers });
  } catch (error) {
    console.error("🔥 CRITICAL ERROR:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
```
