---
sidebar_position: 68
title: Proxy Download ZIP Batch (Selected Ijazah)
sidebar_label: route.js
slug: Arsip-Digital/frontend/src/app/api/ijazah/download/batch-zip/route
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/api/ijazah/download/batch-zip/route.js`</Highlight>

Route ini membuat file **ZIP** berisi beberapa ijazah terpilih. Frontend mengirim JSON `{ ids: [...] }`, backend mengembalikan stream ZIP.

---

## 🧾 Kontrak Endpoint

| Item           | Nilai                                          |
| -------------- | ---------------------------------------------- |
| Method         | `POST`                                         |
| Path           | `/api/ijazah/download/batch-zip`               |
| Auth           | cookie `token`                                 |
| Backend target | `POST <BACKEND>/api/ijazah/download/batch-zip` |
| Input          | JSON `{ ids: [...] }`                          |
| Output         | ZIP stream (`application/zip`)                 |

---

## 🧠 Catatan Penting

- Response selalu diset `Content-Disposition: attachment; filename="ijazah_batch.zip"`.
- Jika backend gagal, route mengembalikan JSON `{ error: 'Gagal membuat file ZIP' }`.
- Dipakai oleh toolbar bulk action: `handleDownloadZip(selectedItems)`.

---

## ✅ Full Code (Sumber Utuh)

```js
// src/app/api/ijazah/download/batch-zip/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json(); // { ids: [...] }

    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    // Sesuaikan path backend untuk download zip batch
    const backendUrl = `${BACKEND_API_BASE}/api/ijazah/download/batch-zip`;

    const res = await fetch(backendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Gagal membuat file ZIP" },
        { status: res.status }
      );
    }

    const blob = await res.arrayBuffer();
    const headers = new Headers();
    headers.set("Content-Type", "application/zip");
    headers.set(
      "Content-Disposition",
      'attachment; filename="ijazah_batch.zip"'
    );

    return new NextResponse(blob, { status: 200, headers });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
```
