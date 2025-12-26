---
sidebar_position: 70
title: Proxy Permanent Delete Ijazah
sidebar_label: "[id]/route.js"
slug: Arsip-Digital/frontend/src/app/api/ijazah/delete/permanent/[id]/route
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/app/api/ijazah/delete/permanent/[id]/route.js`</Highlight>

Route ini mem-proxy operasi **hapus permanen** ijazah (hard delete) dari trash.

---

## 🧾 Kontrak Endpoint

| Item           | Nilai                                              |
| -------------- | -------------------------------------------------- |
| Method         | `DELETE`                                           |
| Path           | `/api/ijazah/delete/permanent/:id`                 |
| Auth           | cookie `token`                                     |
| Backend target | `DELETE <BACKEND>/api/ijazah/delete/permanent/:id` |
| Output         | JSON backend (forward)                             |

---

## 🧠 Catatan Penting

- Route ini menggunakan helper `backendApi()` (beda dari beberapa route lain yang membentuk URL manual).
- Jika backend gagal, route mengembalikan `{ error, details }` dengan status backend.
- Dipakai oleh `ActionButtons.jsx` ketika context = 'trash'.

---

## ✅ Full Code (Sumber Utuh)

```js
// FILE: src/app/api/ijazah/delete/permanent/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function DELETE(request, { params }) {
  try {
    const { id } = await params; // Hanya ID saja

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.log(`🗑️ Menghapus DATA SISWA (Trash) ID ${id} ke: ${backendApi}`);

    const backendResponse = await fetch(
      backendApi(`/ijazah/delete/permanent/${id}`),
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      return NextResponse.json(
        { error: "Gagal menghapus data", details: errorText },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("Error Delete Ijazah:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
```
