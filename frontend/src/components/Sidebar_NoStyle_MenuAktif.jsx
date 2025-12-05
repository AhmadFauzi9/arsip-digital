"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { useSidebar } from "@/context/SidebarContext";
import Modal from "@/components/Modal";

import "@/styles/layout/sidebar.css";

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const sidebarRef = useRef(null);
  const toggleBtnRef = useRef(null);

  const { isCollapsed, toggleSidebar, hydrated } = useSidebar();

  const [openMenu, setOpenMenu] = useState(null);
  const [role, setRole] = useState(null);
  const [isMobile, setIsMobile] = useState(false);

  // State agar tidak flicker saat refresh
  const [initialized, setInitialized] = useState(false);

  // State untuk Modal Konfirmasi
  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // Effect Inisialisasi & Anti-Flicker
  useEffect(() => {
    // Ambil role hanya di client
    setRole(localStorage.getItem("role") || null);

    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);

    // Delay sedikit untuk menandakan inisialisasi selesai
    const timer = setTimeout(() => {
      setInitialized(true);
    }, 120);

    return () => {
      window.removeEventListener("resize", checkMobile);
      clearTimeout(timer);
    };
  }, []);

  // Effect Popout Menu (Saat sidebar collapsed)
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

  // Effect Tooltip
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

  // Helper Reset Submenu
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

  // Toggle Dropdown Logic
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
        localStorage.clear();
        router.push("/login");
        setModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // Handle toggle sidebar: sinkronkan animasi dan pastikan popout tertutup rapi
  const handleToggleSidebar = () => {
    const sidebarEl = sidebarRef.current;
    const toggleBtnEl = toggleBtnRef.current;
    const wrapperEl = document.querySelector(".wrapper");
    if (!sidebarEl) {
      toggleSidebar();
      return;
    }

    const TRANSITION_MS = 340; // durasi animasi sidebar
    const SUBMENU_FADE_DELAY = 3; // micro-delay sebelum expand

    // Tambahkan arah animasi
    if (isCollapsed) {
      sidebarEl.classList.add("animating", "animating-expand");
      document.querySelector(".wrapper")?.classList.add("animating-expand");
    } else {
      sidebarEl.classList.add("animating", "animating-collapse");
      document.querySelector(".wrapper")?.classList.add("animating-collapse");
    }

    // Nonaktifkan klik sementara
    if (toggleBtnEl) toggleBtnEl.classList.add("animating");

    // ==============================
    // COLLAPSED → EXPAND
    // ==============================
    if (isCollapsed) {
      // Tutup submenu popout
      const popouts = document.querySelectorAll(
        ".submenu.fixed-popout, .submenu.show"
      );
      popouts.forEach((submenu) => {
        submenu.classList.remove("show");
        submenu.classList.add("fade-out");
        submenu.style.pointerEvents = "none";
      });

      if (openMenu) setOpenMenu(null);

      // Delay kecil untuk sinkronisasi
      setTimeout(() => {
        popouts.forEach((submenu) => {
          submenu.classList.remove("fixed-popout", "fade-out");
          submenu.style.position = "";
          submenu.style.top = "";
          submenu.style.left = "";
          submenu.style.width = "";
          submenu.style.zIndex = "";
          submenu.style.opacity = "";
          submenu.style.pointerEvents = "";
        });

        // Tombol bergerak sedikit lebih dulu
        if (toggleBtnEl) {
          toggleBtnEl.style.transition =
            "left 0.38s cubic-bezier(0.3, 0.9, 0.3, 1)";
          toggleBtnEl.style.left = "250px";
        }

        // Sidebar mulai expand dengan delay kecil agar tombol duluan sedikit
        if (isCollapsed) {
          setTimeout(() => toggleSidebar(), 70);
        } else {
          toggleSidebar();
        }

        // Sidebar expand (sedikit delay agar tombol duluan)
        setTimeout(() => {
          toggleSidebar();

          // 🌟 Bonus animasi scale (tombol bernafas)
          if (toggleBtnEl) {
            toggleBtnEl.style.transform = "scale(1.05)";
            setTimeout(() => {
              toggleBtnEl.style.transform = "scale(1)";
            }, 300);
          }
        }, 60);

        // Bersihkan class setelah animasi selesai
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

    // ==============================
    // EXPAND → COLLAPSE
    // ==============================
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

    // Gerakkan tombol sedikit lebih cepat
    if (toggleBtnEl) {
      toggleBtnEl.style.transition = "left 0.38s ease-in-out";
      toggleBtnEl.style.left = "80px";
    }

    // Sidebar collapse
    toggleSidebar();

    // 🌟 Bonus animasi scale (saat collapse juga)
    if (toggleBtnEl) {
      toggleBtnEl.style.transform = "scale(1.05)";
      setTimeout(() => {
        toggleBtnEl.style.transform = "scale(1)";
      }, 300);
    }

    // Bersihkan class setelah animasi selesai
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

  // Tutup submenu klik luar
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
      // Mengabaikan warning perbedaan atribut class saat hydration
      suppressHydrationWarning={true}
    >
      {/* Header */}
      <div className="header">
        <div className="list-item">
          <Link
            href="#"
            data-tooltip="Arsip Digital"
            aria-label="Arsip Digital"
          >
            <Image
              src="/icons/app-folder-white.svg"
              alt="Arsip Digital"
              width={34}
              height={34}
            />
            {/* PERBAIKAN: Hapus logic JS {!isCollapsed && ...}, biarkan CSS yang handle hide/show */}
            <span className="description-header">Arsip Digital</span>
          </Link>
        </div>

        {/* PERBAIKAN: Gambar selalu dirender, CSS .collapsed akan menyembunyikannya */}
        <Image
          src="/illustration2.png"
          alt="Ilustrasi"
          width={150}
          height={150}
          className="illustration"
          priority
        />
      </div>

      <div className="line" />

      {/* Menu utama */}
      <div className="main-header">
        {/* Dashboard */}
        <div className="list-item">
          <Link href="/home" data-tooltip="Dashboard">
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
          <Link href="#" data-tooltip="Surat Menyurat">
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

        {/* BERKAS SISWA */}
        <div
          className={`list-item parent-dropdown ${
            openMenu === "berkas" ? "open" : ""
          }`}
          data-menu="berkas"
        >
          <a
            href="#"
            className="dropdown-toggle"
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
            {/* PERBAIKAN: Elemen selalu ada di DOM */}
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
              <Link href="/berkas_siswa/kelas_7" data-tooltip="Kelas 7">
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
              <Link href="/berkas_siswa/kelas_8" data-tooltip="Kelas 8">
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
              <Link href="/berkas_siswa/kelas_9" data-tooltip="Kelas 9">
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
            className="dropdown-toggle"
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
              <span className="description">Raport STS</span>
              <span className="dropdown-arrow">»</span>
            </>
          </a>
          <ul
            className={`submenu ${openMenu === "raport" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
          >
            <li>
              <Link href="#" data-tooltip="Raport Kelas 7">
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
              <Link href="#" data-tooltip="Raport Kelas 8">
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
              <Link href="#" data-tooltip="Raport Kelas 9">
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
        <div
          className={`list-item parent-dropdown ${
            openMenu === "ijazah" ? "open" : ""
          }`}
          data-menu="ijazah"
        >
          <a
            href="#"
            className="dropdown-toggle"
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
              <Link href="/upload_ijazah" data-tooltip="Upload Ijazah">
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
              <Link href="/arsip_ijazah" data-tooltip="Arsip Ijazah">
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
              <Link href="/trash_ijazah" data-tooltip="Sampah">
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
              <Link href="/riwayat_ijazah" data-tooltip="Riwayat Ijazah">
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
              <Link href="/log_upload_ijazah" data-tooltip="Log Upload Ijazah">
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
              <Link href="/log_batch_ijazah" data-tooltip="Log Batch Ijazah">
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

        {/* SKL */}
        <div
          className={`list-item parent-dropdown ${
            openMenu === "skl" ? "open" : ""
          }`}
          data-menu="skl"
        >
          <a
            href="#"
            className="dropdown-toggle"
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
              <Link href="/upload_skl" data-tooltip="Upload SKL">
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
              <Link href="/arsip_skl" data-tooltip="List SKL">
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
            <li>
              <Link href="/log_upload_skl" data-tooltip="Log Upload SKL">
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
              <Link href="/log_batch_skl" data-tooltip="Log Batch SKL">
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
            className="dropdown-toggle"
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
              <Link href="#" data-tooltip="Buku Induk">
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
              <Link href="#" data-tooltip="Kleper">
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
              <Link href="#" data-tooltip="Leger">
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

        {/* MENU BAWAH */}
        <div style={{ marginTop: "auto", paddingTop: "20px" }}>
          <div className="line" />

          {/* Backup & Restore */}
          <div className="list-item">
            <Link href="/backup_restore" data-tooltip="Backup & Restore">
              <Image
                src="/icons/archive-white.svg"
                alt="Backup"
                width={24}
                height={24}
                className="icon"
              />
              {/* PERBAIKAN: Selalu render, CSS yang sembunyikan */}
              <span className="description">Backup & Restore</span>
            </Link>
          </div>

          {/* Settings */}
          <div className="list-item">
            <Link href="/settings" data-tooltip="Pengaturan">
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

        {/* Toggle button */}
        <button
          ref={toggleBtnRef}
          id="toggleSidebar"
          onClick={handleToggleSidebar}
          className={`toggle-btn ${
            !isMobile && isCollapsed ? "collapsed-position" : ""
          }`}
          // Menambahkan suppressHydrationWarning untuk mengatasi error mismatch aria-label/text jika berubah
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
    </div>
  );
}
