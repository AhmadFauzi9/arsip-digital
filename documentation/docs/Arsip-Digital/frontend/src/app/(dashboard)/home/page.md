---
sidebar_position: 18
title: "Halaman Dashboard: Tampilan Utama Setelah Login"
sidebar_label: page.jsx
slug: /Arsip-Digital/frontend/home
---

# 🏠 Halaman Dashboard: Tampilan Utama Setelah Login

<Highlight>**File Path:** `frontend/src/app/(dashboard)/home/page.jsx`</Highlight>

Jika `usersController.go` adalah petugas loket yang memberikan data, maka file `page.jsx` ini adalah **layar monitor** di loket tersebut yang menampilkan informasi itu kepada pengguna. Ini adalah halaman pertama yang dilihat pengguna setelah berhasil masuk ke dalam sistem.

Halaman ini bertanggung jawab untuk mengambil data profil pengguna dari backend, lalu menampilkannya dengan cara yang ramah dan informatif. Ia juga menangani berbagai kondisi, seperti saat data masih dalam proses pengambilan (_loading_) atau jika terjadi kesalahan.

## ✨ Fitur Utama

- **Pengambilan Data Otomatis:** Secara otomatis memanggil API backend untuk mengambil data profil pengguna saat halaman pertama kali dimuat.
- **Penanganan Status _Loading_:** Menampilkan indikator "Memuat data..." untuk memberi tahu pengguna bahwa sistem sedang bekerja, meningkatkan pengalaman pengguna (UX).
- **Penanganan Error yang Elegan:** Jika gagal mengambil data, halaman tidak akan _crash_, tetapi akan menampilkan pesan "Tidak ada data dashboard." yang informatif.
- **Rendering Dinamis:** Menampilkan konten yang berbeda berdasarkan kondisi: pesan _loading_, data profil pengguna, atau pesan error.

---

## 🔄 Alur Data: Menampilkan Profil di Dashboard

Mari kita ikuti perjalanan data mulai dari pengguna membuka halaman hingga profilnya muncul di layar. Diagram ini menunjukkan interaksi penuh antara _frontend_ dan _backend_.

```mermaid
sequenceDiagram
    participant Browser as Browser Pengguna
    participant HomePage as Halaman Home (React)
    participant API as API Request (makeAuthenticatedRequest)
    participant Backend as Backend Server (usersController)

    Browser->>HomePage: Pengguna navigasi ke /home
    activate HomePage
    Note over HomePage: Komponen dirender (mount)
    HomePage->>HomePage: useEffect() dijalankan
    HomePage->>HomePage: setLoading(true)
    HomePage->>API: makeAuthenticatedRequest("/api/dashboard")
    Note over API: Menambahkan Token JWT (dari cookie) ke header
    API->>Backend: GET /api/dashboard/ (dengan Token)
    activate Backend
    Backend->>Backend: authMiddleware memvalidasi Token
    Backend->>Backend: usersController.GetUserProfile() dijalankan
    Backend-->>API: Response JSON (id, username, email, role)
    deactivate Backend
    API-->>HomePage: Mengembalikan data JSON
    HomePage->>HomePage: setData(result)
    HomePage->>HomePage: setLoading(false)
    Note over HomePage: State berubah, React re-render
    HomePage->>Browser: Menampilkan UI dengan data profil
    deactivate HomePage
```

---

## 🔍 Bedah Kode & Analisis Fungsi

Mari kita bedah kode ini untuk memahami cara kerjanya secara mendalam.

### 1. Direktif dan Import

```jsx
"use client";

import { useEffect, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
```

- `"use client";`: Ini adalah instruksi khusus untuk Next.js. Ini memberitahu Next.js bahwa komponen ini adalah **Client Component**, artinya ia akan di-render di browser dan dapat menggunakan fitur interaktif React seperti _hooks_ (`useState`, `useEffect`).
- `import { useEffect, useState } from "react";`: Mengimpor dua _hooks_ paling fundamental dari React.
  - `useState`: Digunakan untuk membuat dan mengelola _state_ (data yang bisa berubah dan memicu render ulang) di dalam komponen.
  - `useEffect`: Digunakan untuk menjalankan "efek samping" (side effects), seperti mengambil data dari API, berlangganan event, atau memanipulasi DOM.
- `import { makeAuthenticatedRequest } from "@/utils/auth";`: Mengimpor fungsi utilitas buatan kita sendiri. Sesuai namanya, fungsi ini bertugas untuk membuat _request_ ke API yang sudah otomatis menyertakan kredensial autentikasi (seperti JWT Token), sehingga kita tidak perlu menambahkannya secara manual di setiap _request_.
- `import { api } from "@/utils/config";`: Mengimpor fungsi untuk mendapatkan URL dasar dari API kita. Ini membuat kode lebih bersih dan mudah dipelihara.

---

### 2. Inisialisasi State dengan `useState`

```jsx
export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
```

- `const [data, setData] = useState(null);`: Membuat sebuah _state_ bernama `data`. `data` akan menampung informasi profil pengguna yang didapat dari API. Nilai awalnya adalah `null` karena sebelum data diambil, kita belum memilikinya.
- `const [loading, setLoading] = useState(true);`: Membuat _state_ bernama `loading` untuk melacak status pengambilan data. Nilai awalnya `true` karena proses pengambilan data akan dimulai segera setelah komponen dimuat.

---

### 3. Logika Pengambilan Data dengan `useEffect`

```jsx
useEffect(() => {
  let mounted = true;
  async function fetchData() {
    setLoading(true);
    try {
      const result = await makeAuthenticatedRequest(api("/dashboard"), {
        method: "GET",
      });
      if (!mounted) return;
      setData(result || null);
    } catch (err) {
      console.error("Gagal load dashboard:", err);
      setData(null);
    } finally {
      if (mounted) setLoading(false);
    }
  }
  fetchData();
  return () => {
    mounted = false;
  };
}, []);
```

- `useEffect(() => { ... }, []);`: _Hook_ ini akan menjalankan kode di dalamnya hanya **sekali** saat komponen pertama kali dimuat, karena array dependensinya kosong (`[]`).
- `let mounted = true;`: Ini adalah trik untuk mencegah **memory leak**. Jika pengguna pindah halaman sebelum _request_ API selesai, kita tidak ingin mencoba memperbarui _state_ dari komponen yang sudah tidak ada lagi.
- `async function fetchData()`: Kita membungkus logika pengambilan data dalam fungsi `async` agar bisa menggunakan `await`.
- `try...catch...finally`: Ini adalah struktur penanganan error yang standar dan sangat baik.
  - **`try`**: Blok ini mencoba menjalankan kode yang berpotensi gagal (yaitu _request_ API).
  - **`catch`**: Jika _request_ gagal (misalnya jaringan error atau server error), blok ini akan dijalankan. Kita log error-nya dan set `data` ke `null`.
  - **`finally`**: Blok ini akan **selalu** dijalankan, baik `try` berhasil maupun `catch` terjadi. Ini adalah tempat yang sempurna untuk mengatur `setLoading(false)`, karena proses _loading_ pasti telah berakhir.
- `const result = await makeAuthenticatedRequest(...)`: Ini adalah baris kunci. Fungsi ini memanggil endpoint `/api/dashboard` yang sudah kita dokumentasikan di backend. `await` menunggu hingga _request_ selesai dan responsenya tersedia.
- `setData(result || null);`: Data yang berhasil diambil disimpan ke dalam _state_ `data`, yang akan memicu React untuk merender ulang komponen dengan data terbaru.
- `return () => { mounted = false; };`: Ini adalah _cleanup function_ dari `useEffect`. Ia dijalankan ketika komponen akan "dilepas" (_unmounted_). Di sinilah kita mengubah flag `mounted` menjadi `false`.

---

### 4. Rendering UI secara Dinamis (Conditional Rendering)

```jsx
return (
  <div className="dashboard-body">
    {/* ... */}
    <div className="card" id="dashboardContent">
      {loading ? (
        <p>Memuat data...</p>
      ) : data ? (
        <>
          <h2>
            Selamat Datang,{" "}
            {(data?.user?.name || data?.username || data?.email || "")
              .toString()
              .toUpperCase()}
            !
          </h2>
          {/* ... */}
        </>
      ) : (
        <p>Tidak ada data dashboard.</p>
      )}
    </div>
  </div>
);
```

- **Logika:** Kode ini menggunakan operator ternary bersarang untuk memutuskan apa yang akan ditampilkan kepada pengguna.
- `{loading ? ... : ...}`: Jika `loading` bernilai `true`, tampilkan `<p>Memuat data...</p>`.
- `data ? ... : ...`: Jika `loading` `false` (artinya proses selesai), maka periksa `data`. Jika `data` ada (bukan `null`), tampilkan informasi pengguna. Jika `data` adalah `null` (karena terjadi error), tampilkan `<p>Tidak ada data dashboard.</p>`.
- `(data?.user?.name || ...)`: Ini adalah contoh **Optional Chaining (`?.`)** dan **Nullish Coalescing (`||`)**. Kode ini mencoba mengakses `data.user.name`. Jika `data` atau `user` tidak ada, ia tidak akan menyebabkan error. Jika field `name` kosong, ia akan mencoba `username`, lalu `email`, dan jika semuanya kosong, akan menghasilkan string kosang `""`. Ini membuat kode sangat robust.

---

## 📄 Kode Lengkap (Full Code)

Berikut adalah kode sumber lengkap dari file `frontend/src/app/(dashboard)/home/page.jsx`.

```jsx
// src/app/(dashboard)/home/page.jsx

"use client";

import { useEffect, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function fetchData() {
      setLoading(true);
      try {
        const result = await makeAuthenticatedRequest(api("/dashboard"), {
          method: "GET",
        });
        if (!mounted) return;
        setData(result || null);
      } catch (err) {
        console.error("Gagal load dashboard:", err);
        setData(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchData();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="dashboard-body">
      <div className="container">
        <div className="card-header">
          <img
            src="/icons/dashboard-black.svg"
            alt="Dashboard Icon"
            className="icon"
          />
          <h1>Dashboard</h1>
        </div>

        <div className="card" id="dashboardContent">
          {loading ? (
            <p>Memuat data...</p>
          ) : data ? (
            <>
              <h2>
                Selamat Datang,{" "}
                {(data?.user?.name || data?.username || data?.email || "")
                  .toString()
                  .toUpperCase()}
                !
              </h2>
              {data?.role && <p>Role Anda: {data.role}</p>}
              {data.stats && (
                <div className="dashboard-stats">
                  {Object.entries(data.stats).map(([k, v]) => (
                    <div key={k} className="badge">
                      {k}: {v}
                    </div>
                  ))}
                </div>
              )}
              <p>Ini adalah data dari API dashboard.</p>
            </>
          ) : (
            <p>Tidak ada data dashboard.</p>
          )}
        </div>
      </div>
    </div>
  );
}
```

---
