---
sidebar_position: 69
title: Proxy Restore Ijazah dari Trash
sidebar_label: "[id]/route.js"
slug: Arsip-Digital/frontend/src/app/api/ijazah/restore/[id]/route
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/api/ijazah/restore/[id]/route.js`</Highlight>

Route ini mem-proxy operasi **restore** (memulihkan) ijazah dari trash/soft delete.

---

## 🧾 Kontrak Endpoint

| Item           | Nilai                                  |
| -------------- | -------------------------------------- |
| Method         | `PUT`                                  |
| Path           | `/api/ijazah/restore/:id`              |
| Auth           | cookie `token`                         |
| Backend target | `PUT <BACKEND>/api/ijazah/restore/:id` |
| Output         | JSON message                           |

---

## 🧠 Catatan Penting

- Jika backend error, response body dibaca sebagai text dan dibungkus `{ error: <text> }`.
- Sukses mengembalikan `{ message: 'Berhasil dipulihkan' }`.
- Dipakai oleh `ActionButtons.jsx` ketika context = 'trash'.

---

## ✅ Full Code (Sumber Utuh)

```js
// src/app/api/ijazah/restore/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const res = await fetch(backendApi(`/ijazah/restore/${id}`), {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      const txt = await res.text();
      return NextResponse.json({ error: txt }, { status: res.status });
    }

    return NextResponse.json(
      { message: "Berhasil dipulihkan" },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
```
