---
sidebar_position: 17
title: "Komponen Navigasi Sidebar: Pusat Kendali Aplikasi"
sidebar_label: Sidebar.jsx
---

# 🧭 Komponen Navigasi Sidebar: Pusat Kendali Aplikasi

<Highlight>**File Path:** `frontend/src/components/Sidebar.jsx`</Highlight>

Jika halaman `home/page.jsx` adalah "layar monitor" yang menampilkan informasi, maka komponen `Sidebar.jsx` ini adalah **remote control** dari seluruh aplikasi. Ini adalah panel navigasi utama yang memungkinkan pengguna untuk berpindah dari satu fitur ke fitur lain dengan mudah.

Komponen ini tidak hanya sekadar daftar tautan, tetapi juga memiliki logika yang cukup kompleks untuk meningkatkan pengalaman pengguna (UX), seperti kemampuan untuk dikecilkan (_collapsed_), menampilkan menu dropdown, memberikan indikator visual halaman mana yang sedang aktif, dan menampilkan informasi profil pengguna secara dinamis.

## ✨ Fitur Utama

- **Navigasi Dinamis:** Secara otomatis menandai menu yang sedang aktif berdasarkan URL halaman yang sedang dibuka, memberikan umpan balik visual yang jelas kepada pengguna.
- **Menu Dropdown Terstruktur:** Mengelompokkan beberapa fitur terkait ke dalam menu dropdown (misalnya, menu "Ijazah" berisi "Upload", "Arsip", "Sampah", dll.), membuat navigasi tetap rapi dan terorganisir.
- **Mode Collapse dengan Tooltip:** Sidebar dapat dikecilkan untuk memberikan lebih banyak ruang pada area konten. Saat dalam mode collapse, _tooltip_ akan muncul saat pengguna mengarahkan kursor ke ikon menu.
- **Integrasi Profil & Autentikasi Real-time:** Menampilkan avatar dan nama pengguna secara dinamis yang diambil dari `UserContext`. Sembunyikan atau tampilkan menu secara spesifik berdasarkan peran (`role`) pengguna yang sedang login.
- **Penanganan Aksi Kritis:** Menyediakan dialog konfirmasi untuk aksi penting seperti logout dan menambahkan akun pengguna baru, mencegah kesalahan operasional.
- **Animasi yang Halus:** Menggunakan transisi CSS dan logika JavaScript untuk menciptakan animasi pembukaan/penutupan sidebar dan dropdown yang terasa halus dan profesional.

---

## 🔄 Alur Interaksi: Membuka Menu Dropdown

Salah satu logika terpenting di dalam sidebar adalah bagaimana ia menangani interaksi dropdown, terutama saat dalam mode _collapse_. Diagram berikut menjelaskan langkah-langkah yang terjadi saat pengguna mengklik menu "Ijazah".

```mermaid
flowchart TD
    A[Pengguna Klik Menu Dropdown<br/>misalnya 'Ijazah'] --> B{Apakah Sidebar Dalam Mode Collapsed?};
    B -- Ya --> C[Semua Dropdown Lain Ditutup];
    C --> D[Hitung Posisi Menu 'Ijazah'];
    D --> E[Tampilkan Submenu Sebagai Popout<br/>di Samping Sidebar];
    E --> F[Set `openMenu` menjadi 'ijazah'];
    F --> G[Selesai];

    B -- Tidak --> H[Tutup Dropdown Lain yang Terbuka];
    H --> I[Tampilkan Submenu 'Ijazah' di Bawahnya];
    I --> J[Set `openMenu` menjadi 'ijazah'];
    J --> G;
```

---

## 🔍 Bedah Kode & Analisis Fungsi

Mari kita bedah kode ini untuk memahami cara kerjanya secara mendalam.

### 1. Direktif, Import, dan Inisialisasi State

```jsx
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { useSidebar } from "@/context/SidebarContext";
import { useUser } from "@/context/UserContext"; // Import baru
import Modal from "@/components/Modal";
import RegisterModal from "@/components/RegisterModal";
// ...
```

- **`useUser` Context:** Pembaruan penting ada pada penggunaan `useUser`. Sebelumnya, data pengguna (seperti `role`) diambil langsung dari `localStorage`. Sekarang, dengan `useUser`, komponen menjadi lebih reaktif. Jika data pengguna berubah di tempat lain (misalnya setelah update profil), sidebar akan otomatis diperbarui tanpa perlu me-reload halaman.
- **Inisialisasi State:**
  - `const { user, role, loading } = useUser();`: Mengambil data `user`, `role`, dan status `loading` dari context global. Ini menggantikan `localStorage.getItem("role")`.
  - `const [isReady, setIsReady] = useState(false);`: State baru untuk memastikan semua animasi dan transisi hanya berjalan setelah komponen benar-benar siap, mencegah "glitch" saat halaman dimuat.

---

### 2. Logika Navigasi Aktif

```jsx
const pathname = usePathname();
const isActive = (path) => pathname === path;
const isParentActive = (keyword) => pathname.includes(keyword);
```

Logika ini tetap sama dan menjadi fondasi untuk memberikan umpan balik visual yang tepat kepada pengguna.

- `isActive(path)`: Mengembalikan `true` jika URL saat ini sama persis dengan `path`.
- `isParentActive(keyword)`: Mengembalikan `true` jika URL saat ini mengandung `keyword`. Ini membuat menu induk (parent) tetap terlihat aktif saat salah satu sub-menunya dibuka.

---

### 3. Handler `toggleDropdown`

Fungsi ini adalah otak dari logika dropdown.

```jsx
const toggleDropdown = useCallback(
  (menu, e) => {
    e?.preventDefault();
    // ... logika penutupan menu sebelumnya
    const isCurrentlyOpen = openMenu === menu;
    // ... logika pembukaan menu baru (normal atau popout)
    setOpenMenu(newOpenMenu);
  },
  [openMenu, isCollapsed, resetSubmenuStyle, cleanupAfterPopoutClose]
);
```

**Logika:**

1.  Mencegah aksi default link (`e.preventDefault()`).
2.  Menutup menu dropdown lain yang mungkin sedang terbuka.
3.  Memeriksa apakah menu yang diklik sudah terbuka. Jika ya, maka tutup. Jika tidak, buka.
4.  Jika sidebar dalam mode _collapse_, ia akan menghitung posisi dan menampilkan submenu sebagai _popout_ di luar sidebar.
5.  Memperbarui state `openMenu` dengan menu yang baru saja dibuka (atau `null` jika ditutup).

**Penambahan:** Terdapat `useEffect` baru yang menangani penutupan popout menu saat pengguna mengklik di luar area sidebar, meningkatkan UX.

---

### 4. Rendering JSX Kondisional & Profil Pengguna

#### A. Menampilkan Profil Pengguna

Komponen kini menampilkan bagian profil di header sidebar.

```jsx
<div className="profile-section">
  <Image
    src={`https://ui-avatars.com/api/?name=${
      user?.username || "User"
    }&background=0D8ABC&color=fff&size=128`}
    alt="Profile"
    // ...
  />
  <div className="profile-name">
    Hi, {(user?.username || user?.name || "Guest").toUpperCase()}
  </div>
</div>
```

**Logika:**

- Avatar dihasilkan secara dinamis dari `user?.username` menggunakan layanan pihak ketiga (UI Avatars).
- Nama pengguna yang ditampilkan diambil dari objek `user` yang berasal dari `useUser` context, dengan fallback ke "Guest" jika data belum tersedia.

#### B. Menyembunyikan Menu Berdasarkan Role

Logika otorisasi menjadi lebih bersih dan reaktif.

```jsx
{
  (role === "superuser" || role === "admin") && (
    <div /* ... Menu Ijazah ... */>{/* ... sub-menu Ijazah ... */}</div>
  );
}
```

**Logika:**

- Menu "Ijazah" dan sub-menu di dalamnya (seperti "Log Upload SKL") hanya akan dirender jika `role` pengguna adalah `"superuser"` atau `"admin"`.
- Karena `role` diambil dari `useUser` context, perubahan peran pengguna akan langsung tercermin di tampilan sidebar tanpa perlu refresh.

---

## 📄 Kode Lengkap (Full Code)

Berikut adalah kode sumber lengkap dari file `frontend/src/components/Sidebar.jsx`.

```jsx
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSidebar } from "@/context/SidebarContext";
import Link from "next/link";
import Image from "next/image";
import Modal from "@/components/Modal";
import RegisterModal from "@/components/RegisterModal";
import { useUser } from "@/context/UserContext";

import "@/styles/layout/sidebar.css";

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const sidebarRef = useRef(null);
  const toggleBtnRef = useRef(null);

  const { isCollapsed, toggleSidebar, hydrated } = useSidebar();
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);

  const [openMenu, setOpenMenu] = useState(null);

  // State untuk data user dari context
  const { user, role, loading } = useUser();

  const [isMobile, setIsMobile] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // --- HELPER UNTUK ACTIVE STATE ---
  const isActive = (path) => pathname === path;
  const isParentActive = (keyword) => pathname.includes(keyword);

  // HANYA mengurus UI (Resize & Timer)
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();

    window.addEventListener("resize", checkMobile);

    // Timer animasi/loading UI
    const timer = setTimeout(() => {
      setInitialized(true);
    }, 120);

    return () => {
      window.removeEventListener("resize", checkMobile);
      clearTimeout(timer);
    };
  }, []);

  // Effect Popout Menu - Tetap sama
  useEffect(() => {
    if (isCollapsed) {
      if (openMenu && sidebarRef.current) {
        const prevParent = sidebarRef.current.querySelector(
          `.parent-dropdown[data-menu="${openMenu}"]`
        );
        const submenu = prevParent?.querySelector(".submenu");
        if (submenu) {
          submenu.classList.remove("show");
          submenu.classList.add("fade-out");
          setTimeout(() => {
            if (submenu) {
              submenu.classList.remove("fixed-popout", "fade-out");
              submenu.style.cssText = "";
            }
          }, 250);
        }
      }
      setOpenMenu(null);
    }
  }, [pathname, isCollapsed]);

  // Effect Tooltip - Tetap sama
  useEffect(() => {
    if (!hydrated || !isCollapsed) return;
    const existingTooltip = document.querySelector(".global-tooltip");
    if (existingTooltip) existingTooltip.remove();
    const tooltipEl = document.createElement("div");
    tooltipEl.className = "global-tooltip";
    document.body.appendChild(tooltipEl);

    const handleMouseEnter = (e) => {
      const el = e.currentTarget;
      const text = el.getAttribute("data-tooltip");
      if (!text) return;
      const parent = el.closest(".parent-dropdown");
      const isOpen = parent && parent.classList.contains("open");
      if (isOpen) return;
      const rect = el.getBoundingClientRect();
      tooltipEl.textContent = text;
      tooltipEl.style.position = "fixed";
      tooltipEl.style.zIndex = "4000";
      tooltipEl.style.left = `${rect.right + 12}px`;
      tooltipEl.style.top = `${rect.top + rect.height / 2}px`;
      tooltipEl.style.transform = "translateY(-50%)";
      setTimeout(() => {
        tooltipEl.classList.add("show");
      }, 50);
    };

    const handleMouseLeave = () => {
      tooltipEl.classList.remove("show");
    };

    const tooltipLinks = document.querySelectorAll("#sidebar [data-tooltip]");
    tooltipLinks.forEach((el) => {
      el.addEventListener("mouseenter", handleMouseEnter);
      el.addEventListener("mouseleave", handleMouseLeave);
    });

    return () => {
      tooltipLinks.forEach((el) => {
        el.removeEventListener("mouseenter", handleMouseEnter);
        el.removeEventListener("mouseleave", handleMouseLeave);
      });
      if (tooltipEl) tooltipEl.remove();
    };
  }, [hydrated, isCollapsed]);

  const resetSubmenuStyle = useCallback((parentEl) => {
    if (!parentEl) return;
    const submenu = parentEl.querySelector(".submenu");
    if (!submenu) return;
    submenu.classList.remove("fixed-popout", "show");
    submenu.style.cssText = "";
    submenu.ontransitionend = null;
  }, []);

  const cleanupAfterPopoutClose = useCallback((submenu, delay = 320) => {
    if (!submenu) return;
    const tidy = () => {
      submenu.classList.remove("fixed-popout");
      submenu.style.cssText = "";
      submenu.ontransitionend = null;
    };
    submenu.ontransitionend = () => tidy();
    setTimeout(() => {
      if (submenu && submenu.classList.contains("fixed-popout")) tidy();
    }, delay + 50);
  }, []);

  const toggleDropdown = useCallback(
    (menu, e) => {
      e?.preventDefault();
      if (openMenu && openMenu !== menu) {
        const prev = sidebarRef.current.querySelector(
          `.parent-dropdown[data-menu="${openMenu}"]`
        );
        resetSubmenuStyle(prev);
      }
      const isCurrentlyOpen = openMenu === menu;
      const newOpenMenu = isCurrentlyOpen ? null : menu;

      if (isCurrentlyOpen) {
        const prev = sidebarRef.current.querySelector(
          `.parent-dropdown[data-menu="${menu}"]`
        );
        if (isCollapsed && prev) {
          const submenu = prev.querySelector(".submenu");
          if (submenu) {
            submenu.classList.remove("show");
            cleanupAfterPopoutClose(submenu);
          }
        } else {
          resetSubmenuStyle(prev);
        }
      }

      if (!isCurrentlyOpen && isCollapsed && e && sidebarRef.current) {
        const anchor = e.currentTarget;
        const parentDropdown = anchor.closest(".parent-dropdown");
        const submenu = parentDropdown?.querySelector(".submenu");
        if (submenu) {
          const rect = anchor.getBoundingClientRect();
          const sidebarRect = sidebarRef.current.getBoundingClientRect();
          submenu.style.position = "fixed";
          submenu.style.top = `${rect.top}px`;
          submenu.style.left = `${sidebarRect.right + 8}px`;
          submenu.style.width = "max-content";
          submenu.style.zIndex = "3000";
          submenu.classList.add("fixed-popout");
          requestAnimationFrame(() => {
            submenu.classList.add("show");
          });
        }
      }
      setOpenMenu(newOpenMenu);
    },
    [openMenu, isCollapsed, resetSubmenuStyle, cleanupAfterPopoutClose]
  );

  const handleLogout = (e) => {
    e.preventDefault();
    setModal({
      isOpen: true,
      type: "confirm",
      title: "Konfirmasi Logout",
      message: "Apakah Anda yakin ingin keluar dari aplikasi?",
      onConfirm: () => {
        // Hapus local storage & cookie (cookie dihapus oleh server/utils auth biasanya)
        localStorage.clear();
        router.push("/login");
        setModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const handleToggleSidebar = () => {
    const sidebarEl = sidebarRef.current;
    const toggleBtnEl = toggleBtnRef.current;
    if (!sidebarEl) {
      toggleSidebar();
      return;
    }
    const TRANSITION_MS = 340;
    const SUBMENU_FADE_DELAY = 3;

    if (isCollapsed) {
      sidebarEl.classList.add("animating", "animating-expand");
      document.querySelector(".wrapper")?.classList.add("animating-expand");
    } else {
      sidebarEl.classList.add("animating", "animating-collapse");
      document.querySelector(".wrapper")?.classList.add("animating-collapse");
    }
    if (toggleBtnEl) toggleBtnEl.classList.add("animating");

    if (isCollapsed) {
      const popouts = document.querySelectorAll(
        ".submenu.fixed-popout, .submenu.show"
      );
      popouts.forEach((submenu) => {
        submenu.classList.remove("show");
        submenu.classList.add("fade-out");
        submenu.style.pointerEvents = "none";
      });
      if (openMenu) setOpenMenu(null);
      setTimeout(() => {
        popouts.forEach((submenu) => {
          submenu.classList.remove("fixed-popout", "fade-out");
          submenu.style.cssText = "";
        });
        if (toggleBtnEl) {
          toggleBtnEl.style.transition =
            "left 0.38s cubic-bezier(0.3, 0.9, 0.3, 1)";
          toggleBtnEl.style.left = "250px";
        }
        if (isCollapsed) {
          setTimeout(() => toggleSidebar(), 70);
        } else {
          toggleSidebar();
        }
        setTimeout(() => {
          toggleSidebar();
          if (toggleBtnEl) {
            toggleBtnEl.style.transform = "scale(1.05)";
            setTimeout(() => {
              toggleBtnEl.style.transform = "scale(1)";
            }, 300);
          }
        }, 60);
        setTimeout(() => {
          sidebarEl.classList.remove(
            "animating",
            "animating-expand",
            "animating-collapse"
          );
          document
            .querySelector(".wrapper")
            ?.classList.remove("animating-expand", "animating-collapse");
          if (toggleBtnEl)
            toggleBtnEl.classList.remove(
              "animating",
              "animating-expand",
              "animating-collapse"
            );
          if (toggleBtnEl) toggleBtnEl.style.transition = "";
        }, TRANSITION_MS + 100);
      }, SUBMENU_FADE_DELAY);
      return;
    }

    if (openMenu) {
      const prevParent = sidebarEl.querySelector(
        `.parent-dropdown[data-menu="${openMenu}"]`
      );
      if (prevParent) {
        const submenu = prevParent.querySelector(".submenu");
        if (submenu) submenu.classList.remove("show");
      }
      setOpenMenu(null);
    }
    if (toggleBtnEl) {
      toggleBtnEl.style.transition = "left 0.38s ease-in-out";
      toggleBtnEl.style.left = "80px";
    }
    toggleSidebar();
    if (toggleBtnEl) {
      toggleBtnEl.style.transform = "scale(1.05)";
      setTimeout(() => {
        toggleBtnEl.style.transform = "scale(1)";
      }, 300);
    }
    setTimeout(() => {
      sidebarEl.classList.remove(
        "animating",
        "animating-expand",
        "animating-collapse"
      );
      document
        .querySelector(".wrapper")
        ?.classList.remove("animating-expand", "animating-collapse");
      if (toggleBtnEl)
        toggleBtnEl.classList.remove(
          "animating",
          "animating-expand",
          "animating-collapse"
        );
      if (toggleBtnEl) toggleBtnEl.style.transition = "";
    }, TRANSITION_MS + 100);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!isCollapsed) return;
      if (
        openMenu &&
        sidebarRef.current &&
        !sidebarRef.current.contains(e.target)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [openMenu, isCollapsed]);

  const isReady = initialized && hydrated;

  return (
    <div
      ref={sidebarRef}
      id="sidebar"
      className={`sidebar ${isCollapsed ? "collapsed" : ""} ${
        !isReady ? "no-transition" : ""
      }`}
      suppressHydrationWarning={true}
    >
      <div className="header">
        <div className="list-item">
          <Link href="/home" aria-label="Arsip Digital">
            <Image
              src="/icons/app-folder-white.svg"
              alt="Arsip Digital"
              width={34}
              height={34}
            />
            <span className="description-header">Arsip Digital</span>
          </Link>
        </div>

        {/* --- PROFILE SECTION (STYLE DIPINDAH KE CSS) --- */}
        <div className="profile-section">
          <Image
            src={`https://ui-avatars.com/api/?name=${
              user?.username || "User"
            }&background=0D8ABC&color=fff&size=128`}
            alt="Profile"
            width={90}
            height={90}
            className="profile-avatar"
            priority
            unoptimized // Bypass next/image config untuk URL eksternal dinamis ini
          />
          <div className="profile-name">
            Hi, {(user?.username || user?.name || "Guest").toUpperCase()}
          </div>
        </div>
      </div>

      <div className="line" />

      <div className="main-header">
        {/* Dashboard */}
        <div className="list-item">
          <Link
            href="/home"
            data-tooltip="Dashboard"
            className={isActive("/home") ? "active" : ""}
          >
            <Image
              src="/icons/dashboard-white.svg"
              alt="Dashboard"
              width={24}
              height={24}
              className="icon"
            />
            <span className="description">Dashboard</span>
          </Link>
        </div>

        {/* SURAT MENYURAT */}
        <div className="list-item">
          <Link
            href="#"
            data-tooltip="Surat Menyurat"
            className={isActive("/surat_menyurat") ? "active" : ""}
          >
            <Image
              src="/icons/letter-2-opened-white.svg"
              alt="Backup"
              width={24}
              height={24}
              className="icon"
            />
            <span className="description">Surat Menyurat</span>
          </Link>
        </div>

        {/* BERKAS SISWA (Parent Dropdown) */}
        <div
          className={`list-item parent-dropdown ${
            openMenu === "berkas" ? "open" : ""
          }`}
          data-menu="berkas"
        >
          <a
            href="#"
            className={`dropdown-toggle ${
              isParentActive("berkas_siswa") ? "active" : ""
            }`}
            onClick={(e) => toggleDropdown("berkas", e)}
            data-tooltip="Berkas Siswa"
          >
            <Image
              src="/icons/list-check-2-white.svg"
              alt="Berkas"
              width={24}
              height={24}
              className="icon"
            />
            <>
              <span className="description">Berkas Siswa</span>
              <span className="dropdown-arrow">»</span>
            </>
          </a>
          <ul
            className={`submenu ${openMenu === "berkas" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
          >
            <li>
              <Link
                href="/berkas_siswa/kelas_7"
                className={isActive("/berkas_siswa/kelas_7") ? "active" : ""}
                data-tooltip="Kelas 7"
              >
                <Image
                  src="/icons/number-seven-white.svg"
                  alt="7"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Kelas 7</span>
              </Link>
            </li>
            <li>
              <Link
                href="/berkas_siswa/kelas_8"
                className={isActive("/berkas_siswa/kelas_8") ? "active" : ""}
                data-tooltip="Kelas 8"
              >
                <Image
                  src="/icons/number-eight-white.svg"
                  alt="8"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Kelas 8</span>
              </Link>
            </li>
            <li>
              <Link
                href="/berkas_siswa/kelas_9"
                className={isActive("/berkas_siswa/kelas_9") ? "active" : ""}
                data-tooltip="Kelas 9"
              >
                <Image
                  src="/icons/number-nine-white.svg"
                  alt="9"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Kelas 9</span>
              </Link>
            </li>
            <li>
              <Link
                href="/berkas_siswa/arsip"
                className={isActive("/berkas_siswa/arsip") ? "active" : ""}
                data-tooltip="Arsip"
              >
                <Image
                  src="/icons/white-archive-bookfile.svg"
                  alt="Arsip"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Arsip</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* RAPORT SISWA */}
        <div
          className={`list-item parent-dropdown ${
            openMenu === "raport" ? "open" : ""
          }`}
          data-menu="raport"
        >
          <a
            href="#"
            className={`dropdown-toggle ${
              isParentActive("raport_siswa") ? "active" : ""
            }`}
            onClick={(e) => toggleDropdown("raport", e)}
            data-tooltip="Raport Siswa"
          >
            <Image
              src="/icons/certificates-white.svg"
              alt="Raport"
              width={24}
              height={24}
              className="icon"
            />
            <>
              <span className="description">Raport</span>
              <span className="dropdown-arrow">»</span>
            </>
          </a>
          <ul
            className={`submenu ${openMenu === "raport" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
          >
            <li>
              <Link
                href="#"
                className={isActive("/raport_siswa/kelas_7") ? "active" : ""}
                data-tooltip="Raport Kelas 7"
              >
                <Image
                  src="/icons/number-seven-white.svg"
                  alt="7"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Raport Kelas 7</span>
              </Link>
            </li>
            <li>
              <Link
                href="#"
                className={isActive("/raport_siswa/kelas_8") ? "active" : ""}
                data-tooltip="Raport Kelas 8"
              >
                <Image
                  src="/icons/number-eight-white.svg"
                  alt="8"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Raport Kelas 8</span>
              </Link>
            </li>
            <li>
              <Link
                href="#"
                className={isActive("/raport_siswa/kelas_9") ? "active" : ""}
                data-tooltip="Raport Kelas 9"
              >
                <Image
                  src="/icons/number-nine-white.svg"
                  alt="9"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Raport Kelas 9</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* IJAZAH */}
        {(role === "superuser" || role === "admin") && (
          <div
            className={`list-item parent-dropdown ${
              openMenu === "ijazah" ? "open" : ""
            }`}
            data-menu="ijazah"
          >
            <a
              href="#"
              className={`dropdown-toggle ${
                isParentActive("ijazah") ? "active" : ""
              }`}
              onClick={(e) => toggleDropdown("ijazah", e)}
              data-tooltip="Ijazah"
            >
              <Image
                src="/icons/certificate-3-white.svg"
                alt="Ijazah"
                width={24}
                height={24}
                className="icon"
              />
              <>
                <span className="description">Ijazah</span>
                <span className="dropdown-arrow">»</span>
              </>
            </a>
            <ul
              className={`submenu ${openMenu === "ijazah" ? "show" : ""} ${
                initialized ? "" : "no-transition"
              }`}
            >
              <li>
                <Link
                  href="/upload_ijazah"
                  className={isActive("/upload_ijazah") ? "active" : ""}
                  data-tooltip="Upload Ijazah"
                >
                  <Image
                    src="/icons/upload-white.svg"
                    alt="Upload"
                    width={20}
                    height={20}
                    className="icon"
                  />
                  <span className="description">Upload Ijazah</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/arsip_ijazah"
                  className={isActive("/arsip_ijazah") ? "active" : ""}
                  data-tooltip="Arsip Ijazah"
                >
                  <Image
                    src="/icons/file-certificate-white.svg"
                    alt="Arsip"
                    width={20}
                    height={20}
                    className="icon"
                  />
                  <span className="description">Arsip Ijazah</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/trash_ijazah"
                  className={isActive("/trash_ijazah") ? "active" : ""}
                  data-tooltip="Sampah"
                >
                  <Image
                    src="/icons/trash-white.svg"
                    alt="Sampah"
                    width={20}
                    height={20}
                    className="icon"
                  />
                  <span className="description">Sampah</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/riwayat_ijazah"
                  className={isActive("/riwayat_ijazah") ? "active" : ""}
                  data-tooltip="Riwayat Ijazah"
                >
                  <Image
                    src="/icons/layout-4-white.svg"
                    alt="Riwayat"
                    width={20}
                    height={20}
                    className="icon"
                  />
                  <span className="description">Riwayat Ijazah</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/log_upload_ijazah"
                  className={isActive("/log_upload_ijazah") ? "active" : ""}
                  data-tooltip="Log Upload Ijazah"
                >
                  <Image
                    src="/icons/double-document-white.svg"
                    alt="Log"
                    width={20}
                    height={20}
                    className="icon"
                  />
                  <span className="description">Log Upload Ijazah</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/log_batch_ijazah"
                  className={isActive("/log_batch_ijazah") ? "active" : ""}
                  data-tooltip="Log Batch Ijazah"
                >
                  <Image
                    src="/icons/upload-batch-white.svg"
                    alt="Batch"
                    width={20}
                    height={20}
                    className="icon"
                  />
                  <span className="description">Log Batch Ijazah</span>
                </Link>
              </li>
            </ul>
          </div>
        )}

        {/* SKL */}
        <div
          className={`list-item parent-dropdown ${
            openMenu === "skl" ? "open" : ""
          }`}
          data-menu="skl"
        >
          <a
            href="#"
            className={`dropdown-toggle ${
              isParentActive("skl") ? "active" : ""
            }`}
            onClick={(e) => toggleDropdown("skl", e)}
            data-tooltip="SKL"
          >
            <Image
              src="/icons/file-certificate-white.svg"
              alt="SKL"
              width={24}
              height={24}
              className="icon"
            />
            <>
              <span className="description">SKL</span>
              <span className="dropdown-arrow">»</span>
            </>
          </a>
          <ul
            className={`submenu ${openMenu === "skl" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
          >
            <li>
              <Link
                href="/upload_skl"
                className={isActive("/upload_skl") ? "active" : ""}
                data-tooltip="Upload SKL"
              >
                <Image
                  src="/icons/upload-white.svg"
                  alt="Upload"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Upload SKL</span>
              </Link>
            </li>
            <li>
              <Link
                href="/arsip_skl"
                className={isActive("/arsip_skl") ? "active" : ""}
                data-tooltip="List SKL"
              >
                <Image
                  src="/icons/certificate-2-white.svg"
                  alt="List"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">List SKL</span>
              </Link>
            </li>
            {(role === "superuser" || role === "admin") && (
              <>
                <li>
                  <Link
                    href="/log_upload_skl"
                    className={isActive("/log_upload_skl") ? "active" : ""}
                    data-tooltip="Log Upload SKL"
                  >
                    <Image
                      src="/icons/copy-document-white.svg"
                      alt="Log"
                      width={20}
                      height={20}
                      className="icon"
                    />
                    <span className="description">Log Upload SKL</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/log_batch_skl"
                    className={isActive("/log_batch_skl") ? "active" : ""}
                    data-tooltip="Log Batch SKL"
                  >
                    <Image
                      src="/icons/upload-white.svg"
                      alt="Batch"
                      width={20}
                      height={20}
                      className="icon"
                    />
                    <span className="description">Log Batch SKL</span>
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>

        {/* BUKU INDUK */}
        {(role === "superuser" || role === "admin") && (
          <div
            className={`list-item parent-dropdown ${
              openMenu === "induk siswa" ? "open" : ""
            }`}
            data-menu="induk siswa"
          >
            <a
              href="#"
              className={`dropdown-toggle ${isParentActive(
                "induk_siswa" ? "active" : ""
              )}`}
              onClick={(e) => toggleDropdown("induk siswa", e)}
              data-tooltip="Buku Induk Siswa"
            >
              <Image
                src="/icons/book-white.svg"
                alt="Buku Induk"
                width={24}
                height={24}
                className="icon"
              />
              <>
                <span className="description">Buku Induk Siswa</span>
                <span className="dropdown-arrow">»</span>
              </>
            </a>
            <ul
              className={`submenu ${openMenu === "induk siswa" ? "show" : ""} ${
                initialized ? "" : "no-transition"
              }`}
            >
              <li>
                <Link
                  href="#"
                  className={isActive("/buku_induk") ? "active" : ""}
                  data-tooltip="Buku Induk"
                >
                  <Image
                    src="/icons/number-seven-white.svg"
                    alt="7"
                    width={20}
                    height={20}
                    className="icon"
                  />
                  <span className="description">Buku Induk</span>
                </Link>
              </li>
              <li>
                <Link
                  href="#"
                  className={isActive("/buku_kleper") ? "active" : ""}
                  data-tooltip="Kleper"
                >
                  <Image
                    src="/icons/number-eight-white.svg"
                    alt="8"
                    width={20}
                    height={20}
                    className="icon"
                  />
                  <span className="description">Kleper</span>
                </Link>
              </li>
              <li>
                <Link
                  href="#"
                  className={isActive("/buku_leger") ? "active" : ""}
                  data-tooltip="Leger"
                >
                  <Image
                    src="/icons/number-nine-white.svg"
                    alt="9"
                    width={20}
                    height={20}
                    className="icon"
                  />
                  <span className="description">Leger</span>
                </Link>
              </li>
            </ul>
          </div>
        )}

        {/* MENU BAWAH */}
        <div style={{ marginTop: "auto", paddingTop: "20px" }}>
          <div className="line" />

          {(role === "admin" || role === "superuser") && (
            <>
              {/* Backup & Restore */}
              <div className="list-item">
                <Link
                  href="/backup_restore"
                  className={isActive("/backup_restore") ? "active" : ""}
                  data-tooltip="Backup & Restore"
                >
                  <Image
                    src="/icons/archive-white.svg"
                    alt="Backup"
                    width={24}
                    height={24}
                    className="icon"
                  />
                  <span className="description">Backup & Restore</span>
                </Link>
              </div>
              {/* Settings */}
              <div className="list-item">
                <Link
                  href="/settings"
                  className={isActive("/settings") ? "active" : ""}
                  data-tooltip="Pengaturan"
                >
                  <Image
                    src="/icons/settings-white.svg"
                    alt="Settings"
                    width={24}
                    height={24}
                    className="icon"
                  />
                  <span className="description">Pengaturan</span>
                </Link>
              </div>
              {/* REGISTER */}
              <div className="list-item">
                <a
                  href="#"
                  onClick={() => setIsRegisterOpen(true)}
                  data-tooltip="Tambah Akun"
                >
                  <Image
                    src="/icons/add-profile-white.svg"
                    alt="Tambah Akun"
                    width={24}
                    height={24}
                    className="icon"
                  />
                  <span className="description">Tambah Akun</span>
                </a>
              </div>
            </>
          )}

          {/* Logout */}
          <div className="list-item">
            <a
              href="#"
              onClick={handleLogout}
              data-tooltip="Keluar"
              className="logout-link"
            >
              <Image
                src="/icons/logout-white.svg"
                alt="Logout"
                width={24}
                height={24}
                className="icon"
              />
              <span className="description">Logout</span>
            </a>
          </div>
        </div>

        <button
          ref={toggleBtnRef}
          id="toggleSidebar"
          onClick={handleToggleSidebar}
          className={`toggle-btn ${
            !isMobile && isCollapsed ? "collapsed-position" : ""
          }`}
          suppressHydrationWarning={true}
          aria-label={isCollapsed ? "Buka Sidebar" : "Tutup Sidebar"}
        >
          {isCollapsed ? "☰" : "❮❮"}
        </button>
      </div>

      {modal.isOpen && (
        <Modal
          type={modal.type}
          title={modal.title}
          message={modal.message}
          isOpen={modal.isOpen}
          onClose={() => setModal((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={modal.onConfirm}
        />
      )}

      {/* Komponen Modal */}
      <RegisterModal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        onSuccess={() => {
          // Kode untuk refresh daftar user jika ada
          console.log("User berhasil ditambahkan, refresh list...");
          setIsRegisterOpen(false);
        }}
      />
    </div>
  );
}
```

---
