---
sidebar_position: 17
title: Sidebar Navigation (UI + Role Gate + Popout)
sidebar_label: Sidebar.jsx
slug: Arsip-Digital/frontend/src/components/Sidebar
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/components/Sidebar.jsx`</Highlight>

`Sidebar.jsx` adalah **komponen navigasi utama** aplikasi Arsip Digital (Next.js App Router) yang menangani:

- Layout sidebar **expanded / collapsed** (terintegrasi dengan `SidebarContext`)
- Dropdown menu (normal saat expanded, **popout** saat collapsed)
- Tooltip global saat sidebar collapsed
- Akses menu berbasis **role** (mis. menu Ijazah hanya admin/superuser)
- UX tambahan: animasi transisi, close-on-outside-click, dan modal logout

File ini adalah _client component_ (`"use client"`), jadi seluruh interaksi/animasi terjadi di sisi browser.

---

## 🔗 Ketergantungan & Integrasi

### Hooks / Next.js

- `useRouter()` untuk redirect (logout)
- `usePathname()` untuk menandai menu yang aktif

### Context

- `useSidebar()` dari `SidebarContext`
  - `isCollapsed`, `toggleSidebar`, `hydrated`, `resetSidebarPreference`
- `useUser()` dari `UserContext`
  - `user`, `role`, `loading`

### Komponen UI

- `RegisterModal` (Tambah Akun)
- `Modal` (konfirmasi logout)
- `Icon` (ikon SVG)
- `next/link`, `next/image`

### CSS

- `@/styles/layout/sidebar.css`

---

## 🧠 State & Ref yang Dipakai

### Refs

- `sidebarRef` → root sidebar DOM (untuk query submenu, bounding rect)
- `toggleBtnRef` → tombol toggle (untuk class animasi & posisi)

### State utama

- `openMenu` → menu parent yang sedang terbuka (`"berkas"`, `"raport"`, `"ijazah"`, `"skl"`, `"settings"`, dll)
- `isRegisterOpen` → membuka/menutup `RegisterModal`
- `modal` → state `Modal` (confirm logout)
- `isMobile` → hasil deteksi `window.innerWidth <= 768`
- `initialized` → delay 120ms agar animasi tidak “kejar-kejaran” saat mount
- `transitionsReady` → true setelah `hydrated` dan `requestAnimationFrame`

### Derived

- `isReady = initialized && hydrated && transitionsReady`
  - saat `false`, sidebar diberi class `no-transition` untuk mencegah flicker/mismatch SSR.

---

## ✅ Penandaan Menu Aktif

Helper yang dipakai:

- `isActive(path)` → `pathname === path`
- `isParentActive(keyword)` → `pathname.includes(keyword)`

Dipakai untuk:

- highlight item dashboard/child menu
- highlight parent menu ketika halaman anak sedang aktif

---

## 🧩 Dropdown Menu: Expanded vs Collapsed (Popout)

### Saat Expanded

- submenu tampil normal di bawah parent (class `.submenu.show`)

### Saat Collapsed

- submenu menjadi **popout** (class `.fixed-popout`)
- posisi popout ditentukan oleh CSS variables:
  - `--popout-top` berdasarkan `anchor.getBoundingClientRect().top`
  - `--popout-left` berdasarkan `sidebarRect.right + 8`

Fungsi kunci:

- `toggleDropdown(menu, e)`
- `resetSubmenuStyle(parentEl)`
- `cleanupAfterPopoutClose(submenu, delay)`

---

## 🏷️ Tooltip Global (Mode Collapsed)

Saat `hydrated && isCollapsed`:

1. Komponen membuat elemen tooltip global `.global-tooltip` dan append ke `document.body`
2. Menambahkan listener `mouseenter/mouseleave` untuk semua elemen `#sidebar [data-tooltip]`
3. Tooltip tidak muncul jika parent dropdown sedang `.open`

Tooltip diposisikan via CSS variables:

- `--tooltip-left`
- `--tooltip-top`

---

## 📱 Mobile Behavior

- `isMobile` diupdate melalui event `resize`
- Saat mobile, tombol toggle **tidak dipaksa** class `js-left-expanded/js-left-collapsed` agar tidak bentrok dengan positioning mobile CSS.

---

## 🚪 Logout Flow

Klik logout memunculkan confirm modal.

Jika user konfirmasi:

- `localStorage.clear()`
- `resetSidebarPreference()` (hapus cookie preferensi sidebar, optional)
- redirect ke `/login`

---

## 🧱 Struktur Render

1. Header:

   - Link "Arsip Digital"
   - Profile section:
     - Avatar dari `ui-avatars.com` (dinamis, `unoptimized`)
     - Greeting: `Hi, USERNAME`

2. Menu utama:

   - Dashboard
   - Surat Menyurat (placeholder `href="#"`)
   - Dropdown: Berkas Siswa
   - Dropdown: Raport
   - Dropdown: Ijazah (**hanya admin/superuser**)
   - Dropdown: SKL
   - Dropdown: Buku Induk Siswa

3. Menu bawah:

   - Dropdown Settings (ada submenu backup & restore)
   - Tambah Akun (**hanya admin/superuser**)
   - Logout
   - Button toggle collapse/expand

4. Modal:
   - `Modal` (confirm logout)
   - `RegisterModal` (tambah akun)

---

## ⚠️ Catatan Teknis & Potensi Bug

1. **Class active untuk Buku Induk & Settings** terlihat salah tulis:

Saat ini pola yang terlihat:

- `isParentActive("induk_siswa" ? "active" : "")`
- `isParentActive("settings" ? "active" : "")`

Karena string `"induk_siswa"`/`"settings"` selalu truthy, ekspresi tersebut akan menjadi `isParentActive("active")`,
sehingga menu parent bisa **tidak pernah active** sesuai pathname.

Rekomendasi:

```jsx
className={`dropdown-toggle ${isParentActive("induk_siswa") ? "active" : ""}`}
```

dan

```jsx
className={`dropdown-toggle ${isParentActive("settings") ? "active" : ""}`}
```

2. **handleToggleSidebar()** pada cabang `isCollapsed` terlihat memanggil `toggleSidebar()` lebih dari sekali (via beberapa `setTimeout`),
   berpotensi membuat state akhir tidak konsisten. Jika memang ada kebutuhan timing khusus, sebaiknya dirapikan agar toggle hanya terjadi **sekali** per klik.

3. Beberapa menu masih `href="#"` (placeholder). Jika sudah siap, sebaiknya diganti ke route valid agar:

- active state bekerja konsisten
- aksesibilitas (keyboard navigation) lebih baik

---

## ✅ Full Code (Sumber Utuh)

```jsx
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSidebar } from "@/context/SidebarContext";
import RegisterModal from "@/components/RegisterModal";
import { useUser } from "@/context/UserContext";
import Modal from "@/components/Modal";
import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/ui/Icon";

import "@/styles/layout/sidebar.css";

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const sidebarRef = useRef(null);
  const toggleBtnRef = useRef(null);

  const { isCollapsed, toggleSidebar, hydrated, resetSidebarPreference } =
    useSidebar();
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);

  const [openMenu, setOpenMenu] = useState(null);
  const [transitionsReady, setTransitionsReady] = useState(false);

  // State untuk data user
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

  useEffect(() => {
    if (!hydrated) return;
    const raf = requestAnimationFrame(() => {
      setTransitionsReady(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [hydrated]);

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
    tooltipEl.className = "global-tooltip no-x";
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
      tooltipEl.style.setProperty("--tooltip-left", `${rect.right + 12}px`);
      tooltipEl.style.setProperty(
        "--tooltip-top",
        `${rect.top + rect.height / 2}px`
      );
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
    submenu.ontransitionend = null;
  }, []);

  const cleanupAfterPopoutClose = useCallback((submenu, delay = 320) => {
    if (!submenu) return;
    const tidy = () => {
      submenu.classList.remove("fixed-popout");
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
          submenu.style.setProperty("--popout-top", `${rect.top}px`);
          submenu.style.setProperty(
            "--popout-left",
            `${sidebarRect.right + 8}px`
          );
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
        // Hapus local storage & preference sidebar
        localStorage.clear();
        // reset cookie sidebar (opsional, supaya balik default setelah logout)
        try {
          resetSidebarPreference?.();
        } catch (e) {}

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
      });
      if (openMenu) setOpenMenu(null);
      setTimeout(() => {
        popouts.forEach((submenu) => {
          submenu.classList.remove("fixed-popout", "fade-out");
        });
        if (toggleBtnEl) {
          toggleBtnEl.classList.add("js-transition-expand", "js-left-expanded");
          toggleBtnEl.classList.remove(
            "js-transition-collapse",
            "js-left-collapsed"
          );
        }
        if (isCollapsed) {
          setTimeout(() => toggleSidebar(), 65);
        } else {
          toggleSidebar();
        }
        setTimeout(() => {
          toggleSidebar();
          if (toggleBtnEl) {
            toggleBtnEl.classList.add("js-scale-up");
            setTimeout(() => {
              toggleBtnEl.classList.remove("js-scale-up");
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
          if (toggleBtnEl)
            toggleBtnEl.classList.remove(
              "js-transition-expand",
              "js-transition-collapse"
            );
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
      toggleBtnEl.classList.add(
        "animating",
        "js-transition-collapse",
        "js-left-collapsed"
      );
      toggleBtnEl.classList.remove("js-transition-expand", "js-left-expanded");
    }
    toggleSidebar();
    if (toggleBtnEl) {
      toggleBtnEl.classList.add("js-scale-up");
      setTimeout(() => {
        toggleBtnEl.classList.remove("js-scale-up");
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
      if (toggleBtnEl)
        toggleBtnEl.classList.remove(
          "js-transition-expand",
          "js-transition-collapse"
        );
    }, TRANSITION_MS + 100);
  };

  useEffect(() => {
    if (!hydrated) return;
    const toggleBtnEl = toggleBtnRef.current;
    if (!toggleBtnEl) return;

    // jangan ganggu layout mobile (CSS mobile pakai left: 1rem)
    if (isMobile) {
      toggleBtnEl.classList.remove("js-left-expanded", "js-left-collapsed");
      return;
    }

    if (isCollapsed) {
      toggleBtnEl.classList.add("js-left-collapsed");
      toggleBtnEl.classList.remove("js-left-expanded");
    } else {
      toggleBtnEl.classList.add("js-left-expanded");
      toggleBtnEl.classList.remove("js-left-collapsed");
    }
  }, [hydrated, isCollapsed, isMobile]);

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

  const isReady = initialized && hydrated && transitionsReady;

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
          <Link className="a" href="/home" aria-label="Arsip Digital">
            <Icon
              src="/icons/app-folder-white.svg"
              className="app-icon"
              aria-hidden="true"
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
            <Icon
              src="/icons/dashboard-white.svg"
              className="icon"
              aria-hidden="true"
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
            <Icon
              src="/icons/letter-2-opened-white.svg"
              className="icon"
              aria-hidden="true"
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
            <Icon
              src="/icons/list-check-2-white.svg"
              className="icon"
              aria-hidden="true"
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
                <Icon
                  src="/icons/number-seven-white.svg"
                  className="icon"
                  aria-hidden="true"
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
                <Icon
                  src="/icons/number-eight-white.svg"
                  className="icon"
                  aria-hidden="true"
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
                <Icon
                  src="/icons/number-nine-white.svg"
                  className="icon"
                  aria-hidden="true"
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
                <Icon
                  src="/icons/white-archive-bookfile.svg"
                  className="icon"
                  aria-hidden="true"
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
            <Icon
              src="/icons/certificates-white.svg"
              className="icon"
              aria-hidden="true"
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
                <Icon
                  src="/icons/number-seven-white.svg"
                  className="icon"
                  aria-hidden="true"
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
                <Icon
                  src="/icons/number-eight-white.svg"
                  className="icon"
                  aria-hidden="true"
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
                <Icon
                  src="/icons/number-nine-white.svg"
                  className="icon"
                  aria-hidden="true"
                />
                <span className="description">Raport Kelas 9</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* IJAZAH */}
        {(role === "admin" || role === "superuser") && (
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
              <Icon
                src="/icons/certificate-3-white.svg"
                className="icon"
                aria-hidden="true"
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
                  <Icon
                    src="/icons/upload-white.svg"
                    className="icon"
                    aria-hidden="true"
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
                  <Icon
                    src="/icons/file-certificate-white.svg"
                    className="icon"
                    aria-hidden="true"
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
                  <Icon
                    src="/icons/trash-white.svg"
                    className="icon"
                    aria-hidden="true"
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
                  <Icon
                    src="/icons/layout-4-white.svg"
                    className="icon"
                    aria-hidden="true"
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
                  <Icon
                    src="/icons/double-document-white.svg"
                    className="icon"
                    aria-hidden="true"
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
                  <Icon
                    src="/icons/upload-batch-white.svg"
                    className="icon"
                    aria-hidden="true"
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
            <Icon
              src="/icons/file-certificate-white.svg"
              className="icon"
              aria-hidden="true"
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
                <Icon
                  src="/icons/upload-white.svg"
                  className="icon"
                  aria-hidden="true"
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
                <Icon
                  src="/icons/certificate-2-white.svg"
                  className="icon"
                  aria-hidden="true"
                />
                <span className="description">List SKL</span>
              </Link>
            </li>
            <li>
              <Link
                href="/log_upload_skl"
                className={isActive("/log_upload_skl") ? "active" : ""}
                data-tooltip="Log Upload SKL"
              >
                <Icon
                  src="/icons/copy-document-white.svg"
                  className="icon"
                  aria-hidden="true"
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
                <Icon
                  src="/icons/upload-white.svg"
                  className="icon"
                  aria-hidden="true"
                />
                <span className="description">Log Batch SKL</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* BUKU INDUK */}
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
            <Icon
              src="/icons/book-white.svg"
              className="icon"
              aria-hidden="true"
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
                <Icon
                  src="/icons/number-seven-white.svg"
                  className="icon"
                  aria-hidden="true"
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
                <Icon
                  src="/icons/number-eight-white.svg"
                  className="icon"
                  aria-hidden="true"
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
                <Icon
                  src="/icons/number-nine-white.svg"
                  className="icon"
                  aria-hidden="true"
                />
                <span className="description">Leger</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* MENU BAWAH */}
        <div className="line" />

        {/* Settings */}
        <div
          className={`list-item parent-dropdown ${
            openMenu === "settings" ? "open" : ""
          }`}
          data-menu="settings"
        >
          <a
            href="#"
            className={`dropdown-toggle ${isParentActive(
              "settings" ? "active" : ""
            )}`}
            onClick={(e) => toggleDropdown("settings", e)}
            data-tooltip="Settings"
          >
            <Icon
              src="/icons/settings-white.svg"
              className="icon"
              aria-hidden="true"
            />
            <>
              <span className="description">Settings</span>
              <span className="dropdown-arrow">»</span>
            </>
          </a>
          <ul
            className={`submenu ${openMenu === "settings" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
          >
            <li>
              <Link
                href="#"
                className={isActive("/setting") ? "active" : ""}
                data-tooltip="Setting"
              >
                <Icon
                  src="/icons/settings-white.svg"
                  className="icon"
                  aria-hidden="true"
                />
                <span className="description">Setting</span>
              </Link>
            </li>
            {/* Backup & Restore */}
            <li>
              <Link
                href="/backup_restore"
                className={isActive("/backup_restore") ? "active" : ""}
                data-tooltip="Backup & Restore"
              >
                <Icon
                  src="/icons/archive-white.svg"
                  className="icon"
                  aria-hidden="true"
                />
                <span className="description">Backup & Restore</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* Register: HANYA TAMPIL JIKA ADMIN ATAU SUPERUSER */}
        {(role === "admin" || role === "superuser") && (
          <div className="list-item">
            <a
              href="#"
              onClick={() => setIsRegisterOpen(true)}
              data-tooltip="Tambah Akun"
            >
              <Icon
                src="/icons/add-profile-white.svg"
                className="icon"
                aria-hidden="true"
              />
              <span className="description">Tambah Akun</span>
            </a>
          </div>
        )}

        {/* Logout */}
        <div className="list-item">
          <a
            href="#"
            onClick={handleLogout}
            data-tooltip="Keluar"
            className="logout-link"
          >
            <Icon
              src="/icons/logout-white.svg"
              className="icon"
              aria-hidden="true"
            />
            <span className="description">Logout</span>
          </a>
        </div>

        <button
          ref={toggleBtnRef}
          id="toggleSidebar"
          onClick={handleToggleSidebar}
          className={`toggle-btn ${
            !isMobile && isCollapsed ? "collapsed-position" : ""
          } ${!isMobile && !isCollapsed ? "expanded-position" : ""}`}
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
