---
sidebar_position: 58
title: Context User (Profile & Role)
sidebar_label: UserContext.jsx
slug: Arsip-Digital/frontend/src/context/UserContext
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/context/UserContext.jsx`</Highlight>

`UserContext.jsx` menyediakan state global tentang **user yang sedang login**, termasuk:

- `user`: seluruh objek user dari backend
- `role`: role user (diambil dari `user.role`)
- `loading`: status pemanggilan awal

---

## 🔁 Cara Kerja Fetch User

Saat provider mount:

- memanggil `makeAuthenticatedRequest(api("/dashboard"), { method: "GET" })`
- jika sukses:
  - `setUser(data)`
  - `setRole(data.role)`
- `loading` menjadi `false` pada `finally`

Jika error:

- hanya di-log (`console.error`)
- tetap set `loading = false` agar UI bisa memutuskan fallback

---

## 🧩 API Context

Provider memberikan:

- `user`
- `role`
- `loading`

Hook:

- `useUser()`

---

## ✅ Full Code (Sumber Utuh)

```jsx
"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

const UserContext = createContext(null);

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const data = await makeAuthenticatedRequest(api("/dashboard"), {
          method: "GET",
        });

        if (data) {
          // LOGIC: Backend Go mengembalikan struct datar
          // data = { id: 1, username: 'jipau', role: 'admin', ... }
          setUser(data); // Simpan seluruh objek sebagai user
          setRole(data.role); // Simpan role secara spesifik
        }
      } catch (err) {
        console.error("Gagal memuat data user:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, []);

  return (
    <UserContext.Provider value={{ user, role, loading }}>
      {children}
    </UserContext.Provider>
  );
};

// Custom Hook agar komponen lain mudah memanggilnya
export const useUser = () => {
  return useContext(UserContext);
};
```
