---
sidebar_position: 42
title: Proxy Upload Batch Ijazah via Next.js API Route
sidebar_label: route.js
Slug: Arsip-Digital/frontend/src/app/api/ijazah/upload_batch/route
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/api/ijazah/upload_batch/route.js`</Highlight>

API Route ini berfungsi sebagai **proxy** upload batch:

- menerima `FormData` dari frontend (Excel + ZIP)
- membaca cookie `token` di server-side
- meneruskan request ke backend eksternal `backendApi("/ijazah/upload_batch")`
- menormalkan respons agar frontend selalu menerima JSON

---

## 🧾 Spesifikasi Endpoint

| Item       | Nilai                                                 |
| ---------- | ----------------------------------------------------- |
| Endpoint   | `POST /api/ijazah/upload_batch`                       |
| Input      | `multipart/form-data` (key: `data_excel`, `zip_file`) |
| Auth       | cookie `token` ➜ header `Authorization: Bearer ...`   |
| Forward To | `POST BACKEND/api/ijazah/upload_batch`                |
| Output     | JSON backend (biasanya `{batch_id}`)                  |

---

## 🔁 Diagram Alur

```mermaid
sequenceDiagram
  autonumber
  participant FE as Frontend
  participant NX as Next.js API Route
  participant BE as Backend

  FE->>NX: POST FormData
  NX->>NX: cek cookie token
  alt token kosong
    NX-->>FE: 401
  else token ada
    NX->>BE: POST FormData + Authorization
    BE-->>NX: JSON
    NX-->>FE: JSON
  end
```

---

## ✅ Full Code (Sumber Utuh)

```js
// src/app/api/ijazah/upload_batch/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function POST(request) {
  try {
    // 1. Cek Token
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Ambil FormData dari Frontend
    const formData = await request.formData();

    console.log(`📦 Upload Batch ke: ${backendApi}`);

    // 4. Re-pack FormData
    const backendFormData = new FormData();
    // Frontend mengirim 'data_excel' dan 'zip_file'
    for (const [key, value] of formData.entries()) {
      backendFormData.append(key, value);
    }

    // 5. Forward ke Backend
    const backendResponse = await fetch(backendApi(`/ijazah/upload_batch`), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: backendFormData,
      cache: "no-store",
    });

    // 6. Handle Response
    const responseText = await backendResponse.text();
    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      console.error("❌ Backend Non-JSON Response:", responseText);
      return NextResponse.json(
        { error: "Respon server tidak valid", details: responseText },
        { status: backendResponse.status || 500 }
      );
    }

    if (!backendResponse.ok) {
      console.error("⚠️ Backend Error:", data);
      return NextResponse.json(data, { status: backendResponse.status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 API Route Batch Upload Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
```
