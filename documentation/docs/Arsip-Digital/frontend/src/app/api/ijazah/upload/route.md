---
sidebar_position: 26
title: Proxy Upload Ijazah via Next.js API Route
sidebar_label: route.js
Slug: Arsip-Digital/frontend/src/app/api/ijazah/upload/route
---

## 🛰️ Proxy Upload Ijazah (Next.js API Route)

<Highlight>**File Path:** `frontend/src/app/api/ijazah/upload/route.js`</Highlight>

File ini adalah **API Route Next.js** yang bertugas sebagai **proxy**: menerima upload `multipart/form-data` dari frontend, lalu meneruskannya ke backend eksternal.

Peran utamanya:

- Membaca token dari **cookie** server-side (`next/headers`)
- Meneruskan `FormData` apa adanya (termasuk file PDF)
- Menambahkan header `Authorization` saat memanggil backend
- Mengatasi kasus timeout upload yang panjang

Dokumen ini membedah alur request secara kronologis:  
**Frontend ➜ Next.js API Route ➜ Backend eksternal**

---

## ✨ Fitur Utama

1. **Autentikasi server-side berbasis cookie**
   - Token diambil dari cookie `token` menggunakan `cookies()`.
2. **Proxy FormData tanpa re-encode**
   - `request.formData()` diteruskan langsung sebagai `body` ke backend.
3. **Timeout manual dengan AbortController**
   - Memutus request jika backend terlalu lama merespons (10 menit).
4. **Mode dinamis**
   - `dynamic = "force-dynamic"` agar route tidak “ke-cache” dan cocok untuk request yang sensitif terhadap cookie/token.
5. **Dukungan upload besar/streaming**
   - Mengaktifkan `duplex: "half"` pada fetch (penting untuk upload file pada runtime Node tertentu).
6. **Error handling yang eksplisit**
   - 401 jika token tidak ada
   - 504 jika timeout
   - 500 jika error internal
   - Jika backend mengirim respons bukan JSON, route mengembalikan pesan error yang informatif.

---

## 🧾 Spesifikasi API (Untuk Dokumentasi Tim)

| Komponen           | Nilai                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------- |
| Endpoint (Next.js) | `/api/ijazah/upload`                                                                        |
| Method             | `POST`                                                                                      |
| Content-Type       | `multipart/form-data` (FormData)                                                            |
| Auth               | Cookie `token` (server-side), diteruskan sebagai `Authorization: Bearer <token>` ke backend |
| Forward to Backend | `BACKEND_API_BASE/api/ijazah/upload`                                                        |
| Response sukses    | JSON dari backend, status `200`                                                             |
| Response gagal     | JSON error + status sesuai (401/504/5xx/4xx)                                                |

---

## 🧭 Posisi File Ini dalam Alur “Upload Ijazah”

### Mengapa perlu proxy API Route?

Pada banyak arsitektur, frontend tidak langsung menembak backend karena:

- masalah CORS
- ingin menyatukan domain akses (frontend selalu ke domain Next.js)
- ingin memusatkan logika token/cookie di server-side
- ingin menambah pengamanan atau observabilitas (logging, rate limit, dsb.)

Maka alurnya menjadi:

1. Frontend mengirim upload ke `/api/ijazah/upload`
2. Next.js API Route memeriksa cookie token
3. Next.js meneruskan `FormData` ke backend eksternal
4. Next.js mengembalikan respons backend ke frontend

---

## 👀 Visual vs Logika

### Visual (yang pengguna lihat)

- Tidak ada UI langsung, tetapi dampaknya terlihat:
  - upload bisa sukses/gagal
  - jika token hilang, frontend akan menerima `401` dan biasanya diarahkan login (melalui wrapper di client)

### Logika (yang terjadi di balik layar)

- Membaca cookie token di server
- Meneruskan FormData ke backend dengan header Authorization
- Menerapkan timeout manual
- Mengembalikan JSON yang rapi ke frontend

---

## 🧠 Analogi Dunia Nyata

Bayangkan ini seperti **loket layanan di kantor cabang**:

- Frontend = pelanggan yang membawa berkas (FormData + file)
- Next.js API Route = petugas loket cabang
- Backend eksternal = kantor pusat

Petugas loket:

1. memastikan pelanggan punya kartu akses (token)
2. meneruskan berkas ke kantor pusat
3. menunggu balasan, tetapi kalau terlalu lama, petugas menghentikan proses dan memberi informasi “timeout”

---

## 🧩 Bedah Komponen Teknis Penting

### 1) `maxDuration` dan `dynamic`

- `maxDuration = 300` memberi hint bahwa route ini boleh berjalan lebih lama (terutama berguna di deployment serverless tertentu).
- `dynamic = "force-dynamic"` memastikan route dievaluasi dinamis karena bergantung pada cookie/token (bukan konten statis).

---

### 2) Mengambil Token dari Cookie (Server-Side)

```js
const cookieStore = await cookies();
const token = cookieStore.get("token")?.value;

if (!token) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
```

Kunci penting:

- Ini terjadi di server, bukan di browser.
- Token wajib ada sebelum proxy meneruskan request ke backend.

---

### 3) Mengambil FormData dari Request

```js
const formData = await request.formData();
```

Kenapa bukan `request.json()`?

- Karena ada file PDF.
- Upload file umumnya menggunakan `multipart/form-data`.

---

### 4) Timeout Manual dengan AbortController

```js
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), 600000);
```

- Jika backend diam > 10 menit, request diputus.
- Setelah fetch selesai, timer dibersihkan dengan `clearTimeout(timeoutId)`.

Dampak UX:

- Daripada “menggantung” tanpa kepastian, frontend akan mendapat respons `504`.

---

### 5) Meneruskan Request ke Backend

```js
const backendResponse = await fetch(backendApi(`/ijazah/upload`), {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  },
  body: formData,
  cache: "no-store",
  duplex: "half",
  signal: controller.signal,
});
```

Catatan penting:

- `Authorization` dipasang di sini, karena backend perlu token.
- `cache: "no-store"` cocok untuk operasi mutasi (upload).
- `duplex: "half"` membantu runtime Node untuk request body streaming (penting untuk upload file).

---

### 6) Normalisasi Respons Backend (Text ➜ JSON)

Route ini membaca respons sebagai teks dulu:

```js
const responseText = await backendResponse.text();
```

Lalu mencoba parse JSON:

- Jika parse gagal, route mengembalikan error “Respon backend tidak valid” beserta raw response.

Ini penting karena:

- kadang backend bisa mengirim HTML error page / plain text
- frontend butuh format respons yang konsisten (JSON)

---

### 7) Error Handling Timeout

Jika fetch di-abort:

- route balas `504` dengan pesan jelas bahwa backend terlalu lama merespons (>10 menit)

Ini adalah “kontrak” yang bagus agar frontend bisa menampilkan pesan yang tepat.

---

## 🔁 Diagram Alur Upload via Proxy

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend (Form)
  participant NX as Next.js API Route<br/>/api/ijazah/upload
  participant BE as Backend Eksternal<br/>/api/ijazah/upload

  U->>FE: Pilih file + klik Upload
  FE->>NX: POST FormData
  NX->>NX: Ambil token dari cookie
  alt Token tidak ada
    NX-->>FE: 401 Unauthorized
  else Token ada
    NX->>BE: POST FormData + Authorization Bearer
    alt Backend OK
      BE-->>NX: 200 + JSON
      NX-->>FE: 200 + JSON
    else Backend lambat
      NX-->>FE: 504 Timeout (Abort)
    else Backend error
      BE-->>NX: 4xx/5xx + JSON
      NX-->>FE: status sama + JSON
    end
  end
```

---

## ✅ Checklist yang Perlu Dijaga

- [x] Token cookie wajib sebelum forward ke backend.
- [x] Body tetap FormData (jangan diubah ke JSON).
- [x] Timeout harus selalu `clearTimeout` agar tidak bocor timer.
- [x] Error backend tidak boleh “hilang”; harus diteruskan dengan statusnya.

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

---
