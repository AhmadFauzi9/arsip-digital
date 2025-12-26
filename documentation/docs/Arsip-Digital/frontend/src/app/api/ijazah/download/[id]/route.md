---
sidebar_position: 64
title: Proxy Download PDF Ijazah (Attachment)
sidebar_label: "[id]/route.js"
slug: Arsip-Digital/frontend/src/app/api/ijazah/download/[id]/route
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/api/ijazah/download/[id]/route.js`</Highlight>

Route ini mem-proxy request **download** PDF ijazah. Ia meneruskan `Content-Type` dan `Content-Disposition` dari backend jika tersedia; jika tidak, memberi default filename `ijazah_<id>.pdf`.

---

## 🧾 Kontrak Endpoint

| Item           | Nilai                                   |
| -------------- | --------------------------------------- |
| Method         | `GET`                                   |
| Path           | `/api/ijazah/download/:id`              |
| Auth           | cookie `token`                          |
| Backend target | `GET <BACKEND>/api/ijazah/download/:id` |
| Output         | PDF stream (attachment)                 |

---

## 🧠 Catatan Penting

- Berbeda dengan view, disposition default adalah `attachment` (download).
- Jika backend gagal, route mengembalikan JSON `{ error: 'Download failed' }`.
- `cache: 'no-store'` memastikan file selalu terbaru.

---

## ✅ Full Code (Sumber Utuh)

```js
// src/app/api/ijazah/download/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Backend: GET /api/ijazah/download/:id
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/ijazah/download/${id}`;

    const res = await fetch(backendUrl, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Download failed" },
        { status: res.status }
      );
    }

    const blob = await res.arrayBuffer();
    const headers = new Headers();

    // Ambil content-type dan disposition dari backend jika ada
    headers.set(
      "Content-Type",
      res.headers.get("Content-Type") || "application/pdf"
    );
    const disposition =
      res.headers.get("Content-Disposition") ||
      `attachment; filename="ijazah_${id}.pdf"`;
    headers.set("Content-Disposition", disposition);

    return new NextResponse(blob, { status: 200, headers });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
```
