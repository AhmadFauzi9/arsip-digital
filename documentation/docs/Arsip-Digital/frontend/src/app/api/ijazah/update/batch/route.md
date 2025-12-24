---
sidebar_position: 67
title: Proxy Bulk Update Ijazah (Batch)
sidebar_label: route.js
slug: Arsip-Digital/frontend/src/app/api/ijazah/update/batch/route
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/api/ijazah/update/batch/route.js`</Highlight>

Route ini mem-proxy **bulk update** ijazah (update beberapa record sekaligus) menggunakan payload JSON.

---

## 🧾 Kontrak Endpoint

| Item           | Nilai                                              |
| -------------- | -------------------------------------------------- |
| Method         | `PUT`                                              |
| Path           | `/api/ijazah/update/batch`                         |
| Auth           | cookie `token`                                     |
| Backend target | `PUT <BACKEND>/api/ijazah/update/batch`            |
| Input          | JSON (umumnya berisi `ids` + fields yang diupdate) |
| Output         | JSON backend                                       |

---

## 🧠 Catatan Penting

- Route meneruskan status code backend jika ada error.
- Dipakai oleh handler `handleBulkEdit()` saat simpan perubahan bulk.

---

## ✅ Full Code (Sumber Utuh)

```js
// src/app/api/ijazah/update/batch/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function PUT(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    const res = await fetch(backendApi(`/ijazah/update/batch`), {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(data, { status: res.status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
```
