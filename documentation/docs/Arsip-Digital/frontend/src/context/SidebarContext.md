---
sidebar_position: 56
title: Context Sidebar (Cookie-based)
sidebar_label: SidebarContext.jsx
slug: Arsip-Digital/frontend/src/context/SidebarContext
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/context/SidebarContext.jsx`</Highlight>

`SidebarContext.jsx` adalah **state global** untuk mengatur apakah sidebar UI dalam kondisi:

- **collapsed** (tertutup) atau
- **expanded** (terbuka)

Preferensi sidebar disimpan dalam **cookie** (`sidebarCollapsed`) sehingga tetap konsisten saat refresh/tab baru (selama cookie masih ada).
Implementasi juga mendukung **SSR** dengan menerima `initialCollapsed` dari layout server.

---

## 🧩 API yang Disediakan Context

Provider menyuplai:

- `isCollapsed`: status sidebar
- `toggleSidebar()`: toggle status + simpan cookie
- `hydrated`: penanda client sudah hydrate (mengurangi mismatch SSR/CSR)
- `resetSidebarPreference()`: hapus cookie + set sidebar expanded

Hook:

- `useSidebar()`

---

## 🍪 Strategi Cookie

- Nama cookie: `sidebarCollapsed`
- Masa berlaku: 1 tahun (`Max-Age = 60*60*24*365`)
- Nilai:
  - `"1"` / `"true"` = collapsed
  - `"0"` = expanded

Helper internal:

- `readCookie(name)`
- `writeCookie(name, value)`
- `clearCookie(name)`

---

## 🧠 SSR-Friendly Initialization

Prioritas nilai awal `isCollapsed`:

1. `initialCollapsed` dari server (jika ada)
2. SSR tanpa initial value → default `false`
3. client-side → baca cookie

---

## ⚠️ Catatan Teknis: `toggleSidebar` sengaja pakai `isCollapsed` dari render saat ini

`toggleSidebar` memakai dependency `[isCollapsed]` (bukan functional updater) untuk menjaga perilaku toggle yang konsisten (terutama jika dipanggil dari `setTimeout`).

---

## ✅ Full Code (Sumber Utuh)

```jsx
"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";

const SidebarContext = createContext();

const SIDEBAR_COOKIE = "sidebarCollapsed";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 tahun

function readCookie(name) {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp("(?:^|; )" + name + "=([^;]*)")
  );
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name, value) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(
    value
  )}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax`;
}

function clearCookie(name) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * SidebarProvider (Cookie-based)
 *
 * ✅ SSR-friendly via `initialCollapsed` dari layout server (cookies()).
 * ✅ Tidak mengubah perilaku toggle yang sudah ada (tetap berdasarkan state `isCollapsed`
 *    di render saat ini — penting karena toggleSidebar Anda dipanggil juga dari setTimeout).
 */
export function SidebarProvider({ children, initialCollapsed }) {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    // Jika layout server mengirim initialCollapsed, pakai itu.
    if (typeof initialCollapsed === "boolean") return initialCollapsed;

    // Server render tanpa initial value → default expanded
    if (typeof window === "undefined") return false;

    // Fallback client-only: baca cookie
    const v = readCookie(SIDEBAR_COOKIE);
    return v === "1" || v === "true";
  });

  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  // ⚠️ Sengaja memakai `isCollapsed` dari render saat ini
  // untuk menjaga perilaku yang sama dengan versi localStorage sebelumnya.
  const toggleSidebar = useCallback(() => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    writeCookie(SIDEBAR_COOKIE, next ? "1" : "0");
  }, [isCollapsed]);

  const resetSidebarPreference = useCallback(() => {
    clearCookie(SIDEBAR_COOKIE);
    setIsCollapsed(false);
  }, []);

  return (
    <SidebarContext.Provider
      value={{ isCollapsed, toggleSidebar, hydrated, resetSidebarPreference }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export const useSidebar = () => useContext(SidebarContext);
```
