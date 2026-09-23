// FILE: /src/components/Sidebar.jsx
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSidebar } from "@/context/SidebarContext";
import RegisterModal from "@/components/RegisterModal";
import { useUser } from "@/context/UserContext";
import Modal from "@/components/Modal";
import Link from "next/link";
import Image from "next/image";
import { logout } from "@/utils/auth";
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
  const { user, role, loading, hasPermission } = useUser();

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

  // =========================
  // ✅ Permission helpers (tidak mengubah behaviour lama)
  // =========================
  const roleLower = String(role || "").toLowerCase();
  const isAdminOrSuper = roleLower === "admin" || roleLower === "superuser";

  // Register bisa untuk admin/superuser (behaviour lama) ATAU user yang diberi permission user.create
  const canRegister =
    isAdminOrSuper || (hasPermission && hasPermission("user.create"));

  // Halaman /settings berisi manajemen settings & access.
  // Jangan otomatis tampil hanya karena user.create.
  const canOpenSettingsPage =
    isAdminOrSuper ||
    (hasPermission && hasPermission("settings.manage")) ||
    (hasPermission && hasPermission("access.manage"));

  // Parent "Settings" boleh muncul kalau ada minimal 1 child yang bisa diakses
  const canShowSettingsMenu =
    canRegister || canOpenSettingsPage || isAdminOrSuper;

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
          `.parent-dropdown[data-menu="${openMenu}"]`,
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
        `${rect.top + rect.height / 2}px`,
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
          `.parent-dropdown[data-menu="${openMenu}"]`,
        );
        resetSubmenuStyle(prev);
      }
      const isCurrentlyOpen = openMenu === menu;
      const newOpenMenu = isCurrentlyOpen ? null : menu;

      if (isCurrentlyOpen) {
        const prev = sidebarRef.current.querySelector(
          `.parent-dropdown[data-menu="${menu}"]`,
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
            `${sidebarRect.right + 8}px`,
          );
          submenu.classList.add("fixed-popout");
          requestAnimationFrame(() => {
            submenu.classList.add("show");
          });
        }
      }
      setOpenMenu(newOpenMenu);
    },
    [openMenu, isCollapsed, resetSubmenuStyle, cleanupAfterPopoutClose],
  );

  const handleLogout = (e) => {
    e.preventDefault();
    setModal({
      isOpen: true,
      type: "confirm",
      title: "Konfirmasi Logout",
      message: "Apakah Anda yakin ingin keluar dari aplikasi?",
      onConfirm: async () => {
        try {
          localStorage.clear();
        } catch (e) {}

        try {
          resetSidebarPreference?.();
        } catch (e) {}

        await logout(router);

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
        ".submenu.fixed-popout, .submenu.show",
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
            "js-left-collapsed",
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
            "animating-collapse",
          );
          document
            .querySelector(".wrapper")
            ?.classList.remove("animating-expand", "animating-collapse");
          if (toggleBtnEl)
            toggleBtnEl.classList.remove(
              "animating",
              "animating-expand",
              "animating-collapse",
            );
          if (toggleBtnEl)
            toggleBtnEl.classList.remove(
              "js-transition-expand",
              "js-transition-collapse",
            );
        }, TRANSITION_MS + 100);
      }, SUBMENU_FADE_DELAY);
      return;
    }

    if (openMenu) {
      const prevParent = sidebarEl.querySelector(
        `.parent-dropdown[data-menu="${openMenu}"]`,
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
        "js-left-collapsed",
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
        "animating-collapse",
      );
      document
        .querySelector(".wrapper")
        ?.classList.remove("animating-expand", "animating-collapse");
      if (toggleBtnEl)
        toggleBtnEl.classList.remove(
          "animating",
          "animating-expand",
          "animating-collapse",
        );
      if (toggleBtnEl)
        toggleBtnEl.classList.remove(
          "js-transition-expand",
          "js-transition-collapse",
        );
    }, TRANSITION_MS + 100);
  };

  useEffect(() => {
    if (!hydrated) return;
    const toggleBtnEl = toggleBtnRef.current;
    if (!toggleBtnEl) return;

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
            unoptimized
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
              src="/icons/home-alt.svg"
              className="icon"
              aria-hidden="true"
            />
            <span className="description">Dashboard</span>
          </Link>
        </div>

        {/* GURU */}
        <div className="list-item">
          <Link
            href="/guru"
            data-tooltip="Data Guru"
            className={isActive("/guru") ? "active" : ""}
          >
            <Icon
              src="/icons/teacher.svg"
              className="icon"
              aria-hidden="true"
            />
            <span className="description">Data Guru</span>
          </Link>
        </div>

        {/* SURAT MENYURAT (TD-011 FIXED: Disabled placeholder) */}
        <div className="list-item">
          <button
            type="button"
            disabled
            data-tooltip="Surat Menyurat (Segera Hadir)"
            className="sidebar-btn-disabled"
            style={{
              display: "flex",
              alignItems: "center",
              width: "100%",
              background: "none",
              border: "none",
              color: "rgba(255, 255, 255, 0.45)",
              cursor: "not-allowed",
              padding: "0.6rem 1rem",
              textAlign: "left",
              font: "inherit",
            }}
          >
            <Icon
              src="/icons/lock-white.svg"
              className="icon"
              aria-hidden="true"
              style={{ opacity: 0.5 }}
            />
            <span className="description" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              Surat Menyurat
              <span
                style={{
                  fontSize: "10px",
                  padding: "2px 6px",
                  borderRadius: "4px",
                  backgroundColor: "rgba(255, 255, 255, 0.15)",
                  color: "#ffc107",
                  fontWeight: "500",
                  lineHeight: "1",
                }}
              >
                Segera Hadir
              </span>
            </span>
          </button>
        </div>

        {/* Berkas Siswa */}
        <div className="list-item">
          <Link
            href="/berkas_siswa"
            data-tooltip="Berkas Siswa"
            className={isActive("/berkas_siswa") ? "active" : ""}
          >
            <Icon
              src="/icons/list-check-2-white.svg"
              className="icon"
              aria-hidden="true"
            />
            <span className="description">Berkas Siswa</span>
          </Link>
        </div>

        {/* BERKAS SISWA (Parent Dropdown) */}
        {/* <div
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
                href="/berkas_siswa/trash_berkas_siswa"
                className={
                  isActive("/berkas_siswa/trash_berkas_siswa") ? "active" : ""
                }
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
        </div> */}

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
        {isAdminOrSuper && (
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
                    src="/icons/event-date-&-time.svg"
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
                  src="/icons/upload-cloud.svg"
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
                  src="/icons/upload-batch-white.svg"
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
              "induk_siswa" ? "active" : "",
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
              <button
                type="button"
                disabled
                data-tooltip="Buku Induk (Segera Hadir)"
                className="sidebar-btn-disabled"
                style={{
                  display: "flex",
                  alignItems: "center",
                  width: "100%",
                  background: "none",
                  border: "none",
                  color: "rgba(255, 255, 255, 0.45)",
                  cursor: "not-allowed",
                  padding: "0.6rem 1rem",
                  textAlign: "left",
                  font: "inherit",
                }}
              >
                <Icon
                  src="/icons/lock-white.svg"
                  className="icon"
                  aria-hidden="true"
                  style={{ opacity: 0.5 }}
                />
                <span className="description" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  Buku Induk
                  <span
                    style={{
                      fontSize: "10px",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      backgroundColor: "rgba(255, 255, 255, 0.15)",
                      color: "#ffc107",
                      fontWeight: "500",
                      lineHeight: "1",
                    }}
                  >
                    Segera Hadir
                  </span>
                </span>
              </button>
            </li>
            <li>
              <button
                type="button"
                disabled
                data-tooltip="Kleper (Segera Hadir)"
                className="sidebar-btn-disabled"
                style={{
                  display: "flex",
                  alignItems: "center",
                  width: "100%",
                  background: "none",
                  border: "none",
                  color: "rgba(255, 255, 255, 0.45)",
                  cursor: "not-allowed",
                  padding: "0.6rem 1rem",
                  textAlign: "left",
                  font: "inherit",
                }}
              >
                <Icon
                  src="/icons/lock-white.svg"
                  className="icon"
                  aria-hidden="true"
                  style={{ opacity: 0.5 }}
                />
                <span className="description" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  Kleper
                  <span
                    style={{
                      fontSize: "10px",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      backgroundColor: "rgba(255, 255, 255, 0.15)",
                      color: "#ffc107",
                      fontWeight: "500",
                      lineHeight: "1",
                    }}
                  >
                    Segera Hadir
                  </span>
                </span>
              </button>
            </li>
            <li>
              <button
                type="button"
                disabled
                data-tooltip="Leger (Segera Hadir)"
                className="sidebar-btn-disabled"
                style={{
                  display: "flex",
                  alignItems: "center",
                  width: "100%",
                  background: "none",
                  border: "none",
                  color: "rgba(255, 255, 255, 0.45)",
                  cursor: "not-allowed",
                  padding: "0.6rem 1rem",
                  textAlign: "left",
                  font: "inherit",
                }}
              >
                <Icon
                  src="/icons/lock-white.svg"
                  className="icon"
                  aria-hidden="true"
                  style={{ opacity: 0.5 }}
                />
                <span className="description" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  Leger
                  <span
                    style={{
                      fontSize: "10px",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      backgroundColor: "rgba(255, 255, 255, 0.15)",
                      color: "#ffc107",
                      fontWeight: "500",
                      lineHeight: "1",
                    }}
                  >
                    Segera Hadir
                  </span>
                </span>
              </button>
            </li>
          </ul>
        </div>

        {/* MENU BAWAH */}
        <div className="line" />

        {/* Settings (✅ sekarang bisa muncul via permission) */}
        {canShowSettingsMenu && (
          <div
            className={`list-item parent-dropdown ${
              openMenu === "settings" ? "open" : ""
            }`}
            data-menu="settings"
          >
            <a
              href="#"
              className={`dropdown-toggle ${isParentActive(
                "settings" ? "active" : "",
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
              {/* Setting page hanya untuk admin/superuser atau permission settings/access */}
              {canOpenSettingsPage && (
                <li>
                  <Link
                    href="/settings"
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
              )}

              {/* Register tampil jika admin/superuser ATAU punya permission user.create */}
              {canRegister && (
                <li>
                  <Link
                    href="#"
                    className={isActive("/register") ? "active" : ""}
                    onClick={() => setIsRegisterOpen(true)}
                    data-tooltip="Register"
                  >
                    <Icon
                      src="/icons/add-profile-white.svg"
                      className="icon"
                      aria-hidden="true"
                    />
                    <span className="description">Register</span>
                  </Link>
                </li>
              )}

              {/* Backup & Restore (TD-011 FIXED: Disabled placeholder) */}
              {isAdminOrSuper && (
                <li>
                  <button
                    type="button"
                    disabled
                    data-tooltip="Backup & Restore (Segera Hadir)"
                    className="sidebar-btn-disabled"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      width: "100%",
                      background: "none",
                      border: "none",
                      color: "rgba(255, 255, 255, 0.45)",
                      cursor: "not-allowed",
                      padding: "0.6rem 1rem",
                      textAlign: "left",
                      font: "inherit",
                    }}
                  >
                    <Icon
                      src="/icons/lock-white.svg"
                      className="icon"
                      aria-hidden="true"
                      style={{ opacity: 0.5 }}
                    />
                    <span className="description" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      Backup & Restore
                      <span
                        style={{
                          fontSize: "10px",
                          padding: "2px 6px",
                          borderRadius: "4px",
                          backgroundColor: "rgba(255, 255, 255, 0.15)",
                          color: "#ffc107",
                          fontWeight: "500",
                          lineHeight: "1",
                        }}
                      >
                        Segera Hadir
                      </span>
                    </span>
                  </button>
                </li>
              )}
            </ul>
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
          console.log("User berhasil ditambahkan, refresh list...");
          setIsRegisterOpen(false);
        }}
      />
    </div>
  );
}
