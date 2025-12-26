---
sidebar_position: 65
title: Proxy Soft Delete Ijazah (Move to Trash)
sidebar_label: "[id]/route.js"
slug: Arsip-Digital/frontend/src/app/api/ijazah/delete/[id]/route
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/api/ijazah/delete/[id]/route.js`</Highlight>

Route ini meneruskan operasi **soft delete** (pindah ke trash) untuk 1 record ijazah.

---

## 🧾 Kontrak Endpoint

| Item           | Nilai                                    |
| -------------- | ---------------------------------------- |
| Method         | `DELETE`                                 |
| Path           | `/api/ijazah/delete/:id`                 |
| Auth           | cookie `token`                           |
| Backend target | `DELETE <BACKEND>/api/ijazah/delete/:id` |
| Output         | JSON message                             |

---

## 🧠 Catatan Penting

- Jika backend mengembalikan error, response di-forward sebagai `{ error: <text> }`.
- Sukses mengembalikan `{ message: 'Berhasil dihapus (soft)' }`.
- Handler UI yang memakai ini: `handleTrash()` / `handleBulkDelete()`.

---

## ✅ Full Code (Sumber Utuh)

```js
// src/app/api/ijazah/delete/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Backend: DELETE /api/ijazah/delete/:id
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/ijazah/delete/${id}`;

    const res = await fetch(backendUrl, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      const txt = await res.text();
      return NextResponse.json({ error: txt }, { status: res.status });
    }

    return NextResponse.json(
      { message: "Berhasil dihapus (soft)" },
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
