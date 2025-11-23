// frontend/src/components/Sidebar.jsx
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { useSidebar } from "@/context/SidebarContext";
import Modal, { safeOpenModal } from "@/components/Modal";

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
  const [initialized, setInitialized] = useState(false);

  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  useEffect(() => {
    setRole(localStorage.getItem("role") || null);
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    const timer = setTimeout(() => setInitialized(true), 120);
    return () => {
      window.removeEventListener("resize", checkMobile);
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (isCollapsed) {
      // Pastikan popout dibersihkan saat navigasi, jika ada
      if (openMenu && sidebarRef.current) {
        const prevParent = sidebarRef.current.querySelector(
          `.parent-dropdown[data-menu="${openMenu}"]`
        );
        const submenu = prevParent?.querySelector(".submenu");
        if (submenu) {
          submenu.classList.remove("show"); // Tambahkan kelas untuk transisi penutupan popout cepat
          submenu.classList.add("fade-out"); // Bersihkan style setelah animasi fade-out selesai
          setTimeout(() => {
            submenu.classList.remove("fixed-popout", "fade-out");
            submenu.style.cssText = ""; // cara cepat reset style inline
          }, 250); // sesuaikan dengan durasi fade-out (.fade-out: 0.25s)
        }
      }
      setOpenMenu(null);
    } // Jika !isCollapsed (expanded), biarkan openMenu tetap agar submenu tetap terbuka
  }, [pathname, isCollapsed]);

  // Tooltip logic (tetap sama)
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

    const reinitHandler = () => {
      tooltipEl.classList.remove("show");
    };
    window.addEventListener("reinit-tooltip", reinitHandler);

    return () => {
      tooltipLinks.forEach((el) => {
        el.removeEventListener("mouseenter", handleMouseEnter);
        el.removeEventListener("mouseleave", handleMouseLeave);
      });
      window.removeEventListener("reinit-tooltip", reinitHandler);
      tooltipEl.remove();
    };
  }, [hydrated, isCollapsed]);

  useEffect(() => {
    if (!hydrated) return;
    if (isCollapsed) {
      const event = new Event("reinit-tooltip");
      window.dispatchEvent(event);
    }
  }, [hydrated, isCollapsed]);

  // Reset submenu inline style & kelas popout
  const resetSubmenuStyle = useCallback((parentEl) => {
    if (!parentEl) return;
    const submenu = parentEl.querySelector(".submenu");
    if (!submenu) return;
    // hapus style inline (position/top/left/width/zIndex) tapi biarkan transisi kelas untuk animasi out
    submenu.classList.remove("fixed-popout", "show");
    submenu.style.position = "";
    submenu.style.top = "";
    submenu.style.left = "";
    submenu.style.width = "";
    submenu.style.zIndex = "";
    // jika ada event listener transitionend, dihapus (tidak wajib tapi aman)
    submenu.ontransitionend = null;
  }, []);

  // Helper: bersihkan setelah transitionend (dipakai saat closing popout)
  const cleanupAfterPopoutClose = useCallback((submenu, delay = 320) => {
    if (!submenu) return;
    // pastikan kita bersihkan setelah animasi selesai
    const tidy = () => {
      submenu.classList.remove("fixed-popout");
      submenu.style.position = "";
      submenu.style.top = "";
      submenu.style.left = "";
      submenu.style.width = "";
      submenu.style.zIndex = "";
      submenu.ontransitionend = null;
    };
    // pakai transitionend bila tersedia, fallback timer
    submenu.ontransitionend = () => tidy();
    setTimeout(() => {
      // jika transitionend tidak dipanggil, tetap bersihkan
      if (submenu && submenu.classList.contains("fixed-popout")) tidy();
    }, delay + 50);
  }, []);

  // Toggle dropdown/menu logic
  const toggleDropdown = useCallback(
    (menu, e) => {
      e?.preventDefault();

      // reset previous open menu if berbeda
      if (openMenu && openMenu !== menu) {
        const prev = sidebarRef.current.querySelector(
          `.parent-dropdown[data-menu="${openMenu}"]`
        );
        resetSubmenuStyle(prev);
      }

      const isCurrentlyOpen = openMenu === menu;
      const newOpenMenu = isCurrentlyOpen ? null : menu;

      // If closing current, reset styles (but for popout, animate out first)
      if (isCurrentlyOpen) {
        const prev = sidebarRef.current.querySelector(
          `.parent-dropdown[data-menu="${menu}"]`
        );
        // Jika sedang dalam collapsed (popout), play hide animation then cleanup
        if (isCollapsed && prev) {
          const submenu = prev.querySelector(".submenu");
          if (submenu) {
            // hilangkan kelas show -> CSS akan animasikan out
            submenu.classList.remove("show");
            // bersihkan setelah animasi selesai
            cleanupAfterPopoutClose(submenu);
          }
        } else {
          resetSubmenuStyle(prev);
        }
      }

      // Jika akan membuka dan sidebar collapsed -> buat popout fixed
      if (!isCurrentlyOpen && isCollapsed && e && sidebarRef.current) {
        const anchor = e.currentTarget;
        const parentDropdown = anchor.closest(".parent-dropdown");
        const submenu = parentDropdown?.querySelector(".submenu");
        if (submenu) {
          const rect = anchor.getBoundingClientRect();
          const sidebarRect = sidebarRef.current.getBoundingClientRect();

          submenu.style.position = "fixed"; // buat popout terlepas dari sidebar
          // sesuaikan top agar sejajar menu item
          submenu.style.top = `${rect.top}px`;
          // tampil di kanan sidebar (dengan jarak kecil)
          submenu.style.left = `${sidebarRect.right + 8}px`;
          submenu.style.width = "max-content";
          submenu.style.zIndex = "3000";
          submenu.classList.add("fixed-popout");

          // pakai requestAnimationFrame agar kelas .show ditambahkan setelah posisi diterapkan,
          // sehingga CSS transition berjalan mulus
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
      message: "Apakah Anda yakin logout?",
      onConfirm: () => {
        // Logika logout dijalankan HANYA jika user menekan tombol konfirmasi di modal
        localStorage.clear();
        router.push("/login");
        setModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // Tutup submenu jika klik di luar (hanya untuk collapsed mode)
  useEffect(() => {
    const handleClickOutside = (e) => {
      // kalau sidebar expanded → abaikan, biar submenu tetap terbuka
      if (!isCollapsed) return;

      if (
        openMenu &&
        sidebarRef.current &&
        !sidebarRef.current.contains(e.target)
      ) {
        const prevParent = sidebarRef.current.querySelector(
          `.parent-dropdown[data-menu="${openMenu}"]`
        );
        const submenu = prevParent?.querySelector(".submenu");
        if (submenu) {
          submenu.classList.remove("show");
          cleanupAfterPopoutClose(submenu);
        }
        setOpenMenu(null);
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [openMenu, isCollapsed, cleanupAfterPopoutClose]);

  // Saat sidebar berubah dari collapsed → expanded, bersihkan hanya popout, tapi jangan tutup submenu yang sedang terbuka
  useEffect(() => {
    if (!sidebarRef.current) return;

    if (!isCollapsed) {
      // Hapus hanya submenu yang posisi fixed-popout (dari mode collapsed)
      const popouts = sidebarRef.current.querySelectorAll(
        ".submenu.fixed-popout"
      );
      popouts.forEach((submenu) => {
        submenu.classList.remove("fixed-popout", "fade-out");
        submenu.style.position = "";
        submenu.style.top = "";
        submenu.style.left = "";
        submenu.style.width = "";
        submenu.style.zIndex = "";
      });
    }
  }, [isCollapsed]);

  // Bersihkan popout submenu yang tersisa setelah expand (collapsed → expanded)
  useEffect(() => {
    if (!isCollapsed && sidebarRef.current) {
      const popouts = sidebarRef.current.querySelectorAll(
        ".submenu.fixed-popout"
      );
      popouts.forEach((submenu) => {
        submenu.classList.remove("fixed-popout", "show");
        submenu.style.position = "";
        submenu.style.top = "";
        submenu.style.left = "";
        submenu.style.width = "";
        submenu.style.zIndex = "";
      });
    }
  }, [isCollapsed]);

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

  if (!hydrated) {
    return (
      <div
        id="sidebar"
        className="sidebar no-transition"
        style={{ visibility: "hidden" }}
      />
    );
  }

  return (
    <div
      ref={sidebarRef}
      id="sidebar"
      className={`sidebar ${isCollapsed ? "collapsed" : ""} ${
        !initialized ? "no-transition" : ""
      }`}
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
            {!isCollapsed && (
              <span className="description-header">Arsip Digital</span>
            )}
          </Link>
        </div>
        {!isCollapsed && (
          <Image
            src="/illustration2.png"
            alt="Ilustrasi"
            width={150}
            height={150}
            className="illustration"
            priority
          />
        )}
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
            {!isCollapsed && <span className="description">Dashboard</span>}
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
            {!isCollapsed && (
              <span className="description">Surat Menyurat</span>
            )}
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
            aria-expanded={openMenu === "berkas"}
          >
            <Image
              src="/icons/list-check-2-white.svg"
              alt="Berkas"
              width={24}
              height={24}
              className="icon"
            />
            {!isCollapsed && (
              <>
                <span className="description">Berkas Siswa</span>
                <span className="dropdown-arrow" aria-hidden>
                  »
                </span>
              </>
            )}
          </a>

          <ul
            className={`submenu ${openMenu === "berkas" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
            aria-label="Submenu Berkas Siswa"
          >
            <li>
              <Link href="/berkas_siswa/kelas_7/" data-tooltip="Kelas 7">
                <Image
                  src="/icons/number-seven-white.svg"
                  alt="Berkas Siswa 7"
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
                  alt="Berkas Siswa 8"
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
                  alt="Berkas Siswa 9"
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
            aria-expanded={openMenu === "raport"}
          >
            <Image
              src="/icons/certificates-white.svg"
              alt="Raport"
              width={24}
              height={24}
              className="icon"
            />
            {!isCollapsed && (
              <>
                <span className="description">Raport STS</span>
                <span className="dropdown-arrow" aria-hidden>
                  »
                </span>
              </>
            )}
          </a>

          <ul
            className={`submenu ${openMenu === "raport" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
            aria-label="Submenu Raport Siswa"
          >
            <li>
              <Link href="#" data-tooltip="Raport Kelas 7">
                <Image
                  src="/icons/number-seven-white.svg"
                  alt="Raport Siswa 7"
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
                  alt="Raport Siswa 8"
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
                  alt="Raport Siswa 9"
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
            aria-expanded={openMenu === "ijazah"}
          >
            <Image
              src="/icons/certificate-3-white.svg"
              alt="Ijazah"
              width={24}
              height={24}
              className="icon"
            />
            {!isCollapsed && (
              <>
                <span className="description">Ijazah</span>
                <span className="dropdown-arrow" aria-hidden>
                  »
                </span>
              </>
            )}
          </a>

          <ul
            className={`submenu ${openMenu === "ijazah" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
            aria-label="Submenu Ijazah"
          >
            {/* Upload Ijazah */}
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

            {/* List Arsip Ijazah */}
            <li>
              <Link href="/arsip_ijazah" data-tooltip="Arsip Ijazah">
                <Image
                  src="/icons/file-certificate-white.svg"
                  alt="Dashboard"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Arsip Ijazah</span>
              </Link>
            </li>

            {/* Trash */}
            <li>
              <Link href="/trash_ijazah" data-tooltip="Sampah">
                <Image
                  src="/icons/trash-white.svg"
                  alt="Trash"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Sampah</span>
              </Link>
            </li>

            {/* Riwayat Ijazah */}
            <li>
              <Link href="/riwayat_ijazah" data-tooltip="Riwayat Ijazah">
                <Image
                  src="/icons/layout-4-white.svg"
                  alt="Dashboard"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Riwayat Ijazah</span>
              </Link>
            </li>

            {/* Log Upload Ijazah */}
            <li>
              <Link href="/log_upload_ijazah" data-tooltip="Log Upload Ijazah">
                <Image
                  src="/icons/double-document-white.svg"
                  alt="Log Upload Ijazah"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Log Upload Ijazah</span>
              </Link>
            </li>

            {/* Log Batch Ijazah */}
            <li>
              <Link href="/log_batch_ijazah" data-tooltip="Log Batch Ijazah">
                <Image
                  src="/icons/upload-batch-white.svg"
                  alt="Log Batch Ijazah"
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
            aria-expanded={openMenu === "skl"}
          >
            <Image
              src="/icons/file-certificate-white.svg"
              alt="SKL"
              width={24}
              height={24}
              className="icon"
            />
            {!isCollapsed && (
              <>
                <span className="description">SKL</span>
                <span className="dropdown-arrow" aria-hidden>
                  »
                </span>
              </>
            )}
          </a>

          <ul
            className={`submenu ${openMenu === "skl" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
            aria-label="Submenu SKL"
          >
            {/* Upload SKL */}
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
            {/* List SKL */}
            <li>
              <Link href="/arsip_skl" data-tooltip="List SKL">
                <Image
                  src="/icons/certificate-2-white.svg"
                  alt="SKL"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">List SKL</span>
              </Link>
            </li>
            {/* Log Upload SKL */}
            <li>
              <Link href="/log_upload_skl" data-tooltip="Log Upload SKL">
                <Image
                  src="/icons/copy-document-white.svg"
                  alt="Log Upload SKL"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Log Upload SKL</span>
              </Link>
            </li>
            {/* Log Batch SKL */}
            <li>
              <Link href="/log_batch_skl" data-tooltip="Log Batch SKL">
                <Image
                  src="/icons/upload-white.svg"
                  alt="Log Batch SKL"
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
            aria-expanded={openMenu === "induk siswa"}
          >
            <Image
              src="/icons/book-white.svg"
              alt="Buku Induk Siswa"
              width={24}
              height={24}
              className="icon"
            />
            {!isCollapsed && (
              <>
                <span className="description">Buku Induk Siswa</span>
                <span className="dropdown-arrow" aria-hidden>
                  »
                </span>
              </>
            )}
          </a>

          <ul
            className={`submenu ${openMenu === "induk siswa" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
            aria-label="Submenu Buku Induk Siswa"
          >
            <li>
              <Link href="#" data-tooltip="Buku Induk">
                <Image
                  src="/icons/number-seven-white.svg"
                  alt="Buku Induk"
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
                  alt="Berkas Siswa 8"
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
                  alt="Berkas Siswa 9"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Leger</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* LOG UPLOAD */}
        {/* <div
          className={`list-item parent-dropdown ${
            openMenu === "log" ? "open" : ""
          }`}
          data-menu="log"
        >
          <a
            href="#"
            className="dropdown-toggle"
            onClick={(e) => toggleDropdown("log", e)}
            data-tooltip="Log Uploaded"
            aria-expanded={openMenu === "log"}
          >
            <Image
              src="/icons/log-white.svg"
              alt="SKL"
              width={24}
              height={24}
              className="icon"
            />
            {!isCollapsed && (
              <>
                <span className="description">Log Uploaded</span>
                <span className="dropdown-arrow" aria-hidden>
                  »
                </span>
              </>
            )}
          </a>

          <ul
            className={`submenu ${openMenu === "log" ? "show" : ""} ${
              initialized ? "" : "no-transition"
            }`}
            aria-label="Submenu Log Uploaded"
          >
            // Log Upload Ijazah 
            <li>
              <Link href="/log_upload_ijazah" data-tooltip="Log Upload Ijazah">
                <Image
                  src="/icons/double-document-white.svg"
                  alt="Log Upload Ijazah"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Log Upload Ijazah</span>
              </Link>
            </li>
            // Log Upload SKL 
            <li>
              <Link href="/log_upload_skl" data-tooltip="Log Upload SKL">
                <Image
                  src="/icons/copy-document-white.svg"
                  alt="Log Upload SKL"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Log Upload SKL</span>
              </Link>
            </li>
            // Log Batch Ijazah 
            <li>
              <Link href="/log_batch_ijazah" data-tooltip="Log Batch Ijazah">
                <Image
                  src="/icons/upload-batch-white.svg"
                  alt="Log Batch Ijazah"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Log Batch Ijazah</span>
              </Link>
            </li>
            // Log Batch SKL 
            <li>
              <Link href="/log_batch_skl" data-tooltip="Log Batch SKL">
                <Image
                  src="/icons/upload-white.svg"
                  alt="Log Batch SKL"
                  width={20}
                  height={20}
                  className="icon"
                />
                <span className="description">Log Batch SKL</span>
              </Link>
            </li>
          </ul>
        </div> */}

        {/* Backup & Restore (admin only) */}
        <div className="list-item">
          <Link href="/backup_restore" data-tooltip="Backup & Restore">
            <Image
              src="/icons/archive-white.svg"
              alt="Backup"
              width={24}
              height={24}
              className="icon"
            />
            {!isCollapsed && (
              <span className="description">Backup & Restore</span>
            )}
          </Link>
        </div>

        {/* Settings */}
        <div className="list-item">
          <Link href="/settings" data-tooltip="Settings">
            <Image
              src="/icons/settings-white.svg"
              alt="Settings"
              width={24}
              height={24}
              className="icon"
            />
            {!isCollapsed && <span className="description">Settings</span>}
          </Link>
        </div>

        {/* Logout */}
        <div className="list-item">
          <a
            href="#"
            onClick={handleLogout}
            id="logoutBtn"
            data-tooltip="Logout"
          >
            <Image
              src="/icons/logout-white.svg"
              alt="Logout"
              width={24}
              height={24}
              className="icon"
            />
            {!isCollapsed && <span className="description">Logout</span>}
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
        aria-label={isCollapsed ? "Buka Sidebar" : "Tutup Sidebar"}
      >
        {isCollapsed ? "☰" : "❮❮"}
      </button>

      {/* --- RENDER MODAL --- */}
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
