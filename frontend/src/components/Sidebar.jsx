"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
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

  // State untuk Portal Flyout Submenu saat Sidebar Collapsed
  const [activeFlyout, setActiveFlyout] = useState(null);
  const [flyoutTop, setFlyoutTop] = useState(0);
  const [flyoutArrowTop, setFlyoutArrowTop] = useState(20);
  const flyoutTimerRef = useRef(null);

  // State untuk Custom Portal Tooltip (Screenshot 1 Fix)
  const [tooltip, setTooltip] = useState({
    text: "",
    top: 0,
    left: 0,
    visible: false,
  });

  const handleMenuMouseEnter = (menuKey, e) => {
    if (!isCollapsed) return;
    setTooltip((prev) => ({ ...prev, visible: false }));
    if (flyoutTimerRef.current) clearTimeout(flyoutTimerRef.current);
    const rect = e.currentTarget.getBoundingClientRect();
    const itemCenterY = rect.top + rect.height / 2;

    const settingsItemCount =
      (canOpenSettingsPage ? 2 : 0) +
      (canRegister ? 1 : 0) +
      (isAdminOrSuper ? 1 : 0);
    const settingsHeight = Math.max(70, settingsItemCount * 30 + 16);

    const heightMap = {
      raport: 105,
      ijazah: 170,
      skl: 140,
      "induk siswa": 105,
      settings: settingsHeight,
    };
    const flyoutHeight = heightMap[menuKey] || 160;
    const windowHeight =
      typeof window !== "undefined" ? window.innerHeight : 800;
    const safeTop = Math.max(
      12,
      Math.min(rect.top, windowHeight - flyoutHeight - 12),
    );
    const arrowTop = itemCenterY - safeTop;
    const safeArrowTop = Math.max(16, Math.min(arrowTop, flyoutHeight - 16));

    setFlyoutTop(safeTop);
    setFlyoutArrowTop(safeArrowTop);
    setActiveFlyout(menuKey);
  };

  const handleMenuMouseLeave = () => {
    if (!isCollapsed) return;
    flyoutTimerRef.current = setTimeout(() => {
      setActiveFlyout(null);
    }, 140);
  };

  const handleFlyoutMouseEnter = () => {
    if (flyoutTimerRef.current) clearTimeout(flyoutTimerRef.current);
  };

  const handleFlyoutMouseLeave = () => {
    if (!isCollapsed) return;
    setActiveFlyout(null);
  };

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

  // --- HELPER UNTUK ACTIVE STATE & GLASS STYLING ---
  const isActive = (path) => pathname === path;
  const isParentActive = (keyword) => pathname.includes(keyword);

  const getMenuItemClass = (active) =>
    `flex items-center ${
      isCollapsed
        ? "w-10 h-10 p-0 transition-all duration-200 ease-out transform-gpu origin-center"
        : "px-3 py-2.5 text-sm transition-all duration-200 transform-gpu origin-center"
    } rounded-xl group w-full ${
      isCollapsed ? "justify-center" : "justify-start"
    } ${
      active
        ? `active bg-white/20 backdrop-blur-md border border-white/20 text-white font-medium shadow-sm hover:bg-white/25 ${
            isCollapsed ? "!transform-none" : "hover:scale-[1.02]"
          }`
        : `border border-transparent text-white/80 hover:text-white hover:bg-white/10 ${
            isCollapsed ? "hover:scale-110" : "hover:scale-[1.02]"
          }`
    }`;

  const getDropdownToggleClass = (active) =>
    `dropdown-toggle flex items-center ${
      isCollapsed
        ? "w-10 h-10 p-0 transition-all duration-200 ease-out transform-gpu origin-center"
        : "px-3 py-2.5 text-sm transition-all duration-200 transform-gpu origin-center"
    } rounded-xl group w-full ${
      isCollapsed ? "justify-center" : "justify-between"
    } ${
      active
        ? `active bg-white/20 backdrop-blur-md border border-white/20 text-white font-medium shadow-sm hover:bg-white/25 ${
            isCollapsed ? "!transform-none" : "hover:scale-[1.02]"
          }`
        : `border border-transparent text-white/80 hover:text-white hover:bg-white/10 ${
            isCollapsed ? "hover:scale-110" : "hover:scale-[1.02]"
          }`
    }`;

  const getSubmenuItemClass = (active) =>
    isCollapsed
      ? `flex items-center px-3 py-2 rounded-xl transition-all duration-200 ${
          active
            ? "active bg-indigo-50 text-indigo-700 font-bold border border-indigo-200 shadow-sm hover:bg-indigo-100/80 !transform-none"
            : "text-slate-700 hover:text-indigo-600 hover:bg-slate-100/80 font-medium !transform-none"
        }`
      : `flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 transform-gpu origin-center ${
          active
            ? "active bg-white/25 backdrop-blur-md border border-white/25 text-white shadow-sm hover:scale-[1.02] hover:bg-white/30"
            : "text-white/70 hover:text-white hover:bg-white/10 hover:scale-[1.02]"
        }`;

  // =========================
  // ✅ Permission helpers
  // =========================
  const roleLower = String(role || "").toLowerCase();
  const isAdminOrSuper = roleLower === "admin" || roleLower === "superuser";

  const canRegister =
    isAdminOrSuper || (hasPermission && hasPermission("user.create"));

  const canOpenSettingsPage =
    isAdminOrSuper ||
    (hasPermission && hasPermission("settings.manage")) ||
    (hasPermission && hasPermission("access.manage"));

  const canShowSettingsMenu =
    canRegister || canOpenSettingsPage || isAdminOrSuper;

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();

    window.addEventListener("resize", checkMobile);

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

  useEffect(() => {
    if (!hydrated || !isCollapsed || activeFlyout !== null) {
      setTooltip((prev) => ({ ...prev, visible: false }));
      return;
    }

    const handleMouseEnter = (e) => {
      if (activeFlyout !== null) return;
      const el = e.currentTarget;
      const text = el.getAttribute("data-tooltip");
      if (!text) return;
      const rect = el.getBoundingClientRect();
      setTooltip({
        text,
        top: rect.top + rect.height / 2,
        left: rect.right + 12,
        visible: true,
      });
    };

    const handleMouseLeave = () => {
      setTooltip((prev) => ({ ...prev, visible: false }));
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
    };
  }, [hydrated, isCollapsed, activeFlyout]);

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
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobile && !isCollapsed && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 transition-opacity duration-300"
          onClick={handleToggleSidebar}
          aria-hidden="true"
        />
      )}

      {/* FLOATING EDGE TOGGLE BUTTON (Meningkatkan z-index ke z-[100] / z-[99999] agar berada paling atas) */}
      <button
        id="toggleSidebar"
        ref={toggleBtnRef}
        type="button"
        onClick={handleToggleSidebar}
        className="fixed top-16 z-[99999] w-8 h-8 rounded-full bg-[#22205e] border border-slate-200/150 shadow-[0_4px_16px_rgba(35,34,90,0.12)] flex items-center justify-center hover:shadow-[0_8px_24px_rgba(35,34,90,0.18)] hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer"
        style={{
          left: isCollapsed ? "72px" : "235px",
          transition: "all 0.35s cubic-bezier(0.32, 0.72, 0, 1)",
        }}
        title={isCollapsed ? "Buka Sidebar" : "Perkecil Sidebar"}
      >
        <div
          className={`w-5 h-5 rounded-full bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-white text-xs font-bold transition-transform duration-300 ${
            isCollapsed ? "rotate-180" : ""
          }`}
        >
          ‹
        </div>
      </button>

      <div
        ref={sidebarRef}
        id="sidebar"
        className={`sidebar sidebar-glass fixed left-0 top-0 h-screen ${
          isCollapsed ? "w-[78px]" : "w-[240px]"
        } z-40 flex flex-col justify-between rounded-none border-r border-white/10 transition-all duration-300 ease-in-out overflow-hidden ${
          isCollapsed ? "collapsed" : ""
        } ${!isReady ? "no-transition" : ""}`}
        style={{
          width: isCollapsed ? 78 : 240,
          transition: "all 0.35s cubic-bezier(0.32, 0.72, 0, 1)",
        }}
        suppressHydrationWarning={true}
      >
        {/* Finelic Style Logo Area */}
        <div className="header px-4 pt-5 pb-3 relative flex-shrink-0">
          <Link
            className={`flex items-center gap-3 px-2.5 py-2 rounded-2xl shadow-sm hover:bg-white/15 transition-all group ${
              isCollapsed ? "justify-center" : ""
            }`}
            href="/home"
            aria-label="Arsip Digital"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 via-indigo-500 to-blue-400 flex items-center justify-center shadow-md shadow-indigo-500/30 flex-shrink-0 group-hover:scale-105 transition-transform">
              <Icon
                src="/icons/app-folder-white.svg"
                className="w-5 h-5 text-white"
                aria-hidden="true"
              />
            </div>
            {!isCollapsed && (
              <div className="flex flex-col overflow-hidden text-left">
                <span className="text-base font-bold text-white tracking-wide leading-tight">
                  Arsip Digital
                </span>
              </div>
            )}
          </Link>

          <div className="profile-section mt-4 flex flex-col items-center">
            <div className="relative p-0.5 rounded-full bg-gradient-to-tr from-violet-500 to-pink-500 shadow-md">
              <Image
                src={`https://ui-avatars.com/api/?name=${
                  user?.username || "User"
                }&background=23225a&color=fff&size=128`}
                alt="Profile"
                width={isCollapsed ? 42 : 72}
                height={isCollapsed ? 42 : 72}
                className="profile-avatar rounded-full border border-white/40"
                priority
                unoptimized
              />
            </div>
            {!isCollapsed && (
              <div className="profile-name mt-2 text-center">
                <div className="text-sm font-semibold text-white tracking-wide truncate max-w-[180px]">
                  Hi, {(user?.username || user?.name || "Guest").toUpperCase()}
                </div>
                <span className="inline-block mt-0.5 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-white/15 text-white/80 border border-white/20">
                  {role || "User"}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="line flex-shrink-0" />

        <div className="main-header flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col items-center w-full pb-4">
          {/* Dashboard */}
          <div className="list-item w-full flex justify-center">
            <Link
              href="/home"
              data-tooltip="Dashboard"
              className={getMenuItemClass(isActive("/home"))}
            >
              <Icon
                src="/icons/home-alt.svg"
                className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                aria-hidden="true"
              />
              <span className="description">Dashboard</span>
            </Link>
          </div>

          {/* GURU */}
          <div className="list-item w-full flex justify-center">
            <Link
              href="/guru"
              data-tooltip="Data Guru"
              className={getMenuItemClass(isActive("/guru"))}
            >
              <Icon
                src="/icons/teacher.svg"
                className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                aria-hidden="true"
              />
              <span className="description">Data Guru</span>
            </Link>
          </div>

          {/* SURAT MENYURAT */}
          <div className="list-item w-full flex justify-center">
            <div
              className={`disabled-link flex items-center ${
                isCollapsed ? "w-10 h-10 p-0" : "px-3 py-2.5 text-sm"
              } rounded-xl opacity-45 cursor-not-allowed w-full border border-transparent ${
                isCollapsed ? "justify-center !transform-none" : "justify-start"
              }`}
              data-tooltip="Surat Menyurat (Segera Hadir)"
              style={{ pointerEvents: "none" }}
            >
              <Icon
                src="/icons/lock-white.svg"
                className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                aria-hidden="true"
                style={{ opacity: 0.5 }}
              />
              <span className="description">Surat Menyurat</span>
            </div>
          </div>

          {/* Berkas Siswa */}
          <div className="list-item w-full flex justify-center">
            <Link
              href="/berkas_siswa"
              data-tooltip="Berkas Siswa"
              className={getMenuItemClass(isActive("/berkas_siswa"))}
            >
              <Icon
                src="/icons/list-check-2-white.svg"
                className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                aria-hidden="true"
              />
              <span className="description">Berkas Siswa</span>
            </Link>
          </div>

          {/* RAPORT SISWA */}
          <div
            className={`list-item parent-dropdown relative w-full flex flex-col items-center ${
              openMenu === "raport" ? "open" : ""
            }`}
            data-menu="raport"
            onMouseEnter={(e) => handleMenuMouseEnter("raport", e)}
            onMouseLeave={handleMenuMouseLeave}
          >
            <a
              href="#"
              className={getDropdownToggleClass(isParentActive("raport_siswa"))}
              onClick={(e) => toggleDropdown("raport", e)}
              data-tooltip="Raport Siswa"
            >
              <Icon
                src="/icons/certificates-white.svg"
                className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                aria-hidden="true"
              />
              {!isCollapsed && (
                <>
                  <span className="description">Raport</span>
                  <span className="dropdown-arrow">»</span>
                </>
              )}
            </a>
            {!isCollapsed && (
              <ul
                className={`submenu list-none p-0 pl-3 pr-2 m-0 space-y-0.5 w-full ${
                  openMenu === "raport" ? "show" : ""
                } ${initialized ? "" : "no-transition"}`}
              >
                <li>
                  <div
                    className="disabled-link opacity-45 cursor-not-allowed"
                    data-tooltip="Raport Kelas 7 (Segera Hadir)"
                    style={{ pointerEvents: "none" }}
                  >
                    <Link
                      href="/raport_siswa/kelas_7"
                      className={getSubmenuItemClass(
                        isActive("/raport_siswa/kelas_7"),
                      )}
                      data-tooltip="Raport Kelas 7"
                    >
                      <Icon
                        src="/icons/number-seven-white.svg"
                        className="icon"
                        aria-hidden="true"
                      />
                      <span className="description">Raport Kelas 7</span>
                    </Link>
                  </div>
                </li>
                <li>
                  <div
                    className="disabled-link opacity-45 cursor-not-allowed"
                    data-tooltip="Raport Kelas 8 (Segera Hadir)"
                    style={{ pointerEvents: "none" }}
                  >
                    <Link
                      href="/raport_siswa/kelas_8"
                      className={getSubmenuItemClass(
                        isActive("/raport_siswa/kelas_8"),
                      )}
                      data-tooltip="Raport Kelas 8"
                    >
                      <Icon
                        src="/icons/number-eight-white.svg"
                        className="icon"
                        aria-hidden="true"
                      />
                      <span className="description">Raport Kelas 8</span>
                    </Link>
                  </div>
                </li>
                <li>
                  <div
                    className="disabled-link opacity-45 cursor-not-allowed"
                    data-tooltip="Raport Kelas 8 (Segera Hadir)"
                    style={{ pointerEvents: "none" }}
                  >
                    <Link
                      href="/raport_siswa/kelas_9"
                      className={getSubmenuItemClass(
                        isActive("/raport_siswa/kelas_9"),
                      )}
                      data-tooltip="Raport Kelas 9"
                    >
                      <Icon
                        src="/icons/number-nine-white.svg"
                        className="icon"
                        aria-hidden="true"
                      />
                      <span className="description">Raport Kelas 9</span>
                    </Link>
                  </div>
                </li>
              </ul>
            )}
          </div>

          {/* IJAZAH */}
          {isAdminOrSuper && (
            <div
              className={`list-item parent-dropdown relative w-full flex flex-col items-center ${
                openMenu === "ijazah" ? "open" : ""
              }`}
              data-menu="ijazah"
              onMouseEnter={(e) => handleMenuMouseEnter("ijazah", e)}
              onMouseLeave={handleMenuMouseLeave}
            >
              <a
                href="#"
                className={getDropdownToggleClass(isParentActive("ijazah"))}
                onClick={(e) => toggleDropdown("ijazah", e)}
                data-tooltip="Ijazah"
              >
                <Icon
                  src="/icons/certificate-3-white.svg"
                  className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                  aria-hidden="true"
                />
                {!isCollapsed && (
                  <>
                    <span className="description">Ijazah</span>
                    <span className="dropdown-arrow">»</span>
                  </>
                )}
              </a>
              {!isCollapsed && (
                <ul
                  className={`submenu list-none p-0 pl-3 pr-2 m-0 space-y-0.5 w-full ${
                    openMenu === "ijazah" ? "show" : ""
                  } ${initialized ? "" : "no-transition"}`}
                >
                  <li>
                    <Link
                      href="/arsip_ijazah"
                      className={getSubmenuItemClass(isActive("/arsip_ijazah"))}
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
                      className={getSubmenuItemClass(isActive("/trash_ijazah"))}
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
                      className={getSubmenuItemClass(
                        isActive("/riwayat_ijazah"),
                      )}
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
                      className={getSubmenuItemClass(
                        isActive("/log_upload_ijazah"),
                      )}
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
                      className={getSubmenuItemClass(
                        isActive("/log_batch_ijazah"),
                      )}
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
              )}
            </div>
          )}

          {/* SKL */}
          <div
            className={`list-item parent-dropdown relative w-full flex flex-col items-center ${
              openMenu === "skl" ? "open" : ""
            }`}
            data-menu="skl"
            onMouseEnter={(e) => handleMenuMouseEnter("skl", e)}
            onMouseLeave={handleMenuMouseLeave}
          >
            <a
              href="#"
              className={getDropdownToggleClass(isParentActive("skl"))}
              onClick={(e) => toggleDropdown("skl", e)}
              data-tooltip="SKL"
            >
              <Icon
                src="/icons/file-certificate-white.svg"
                className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                aria-hidden="true"
              />
              {!isCollapsed && (
                <>
                  <span className="description">SKL</span>
                  <span className="dropdown-arrow">»</span>
                </>
              )}
            </a>
            {!isCollapsed && (
              <ul
                className={`submenu list-none p-0 pl-3 pr-2 m-0 space-y-0.5 w-full ${
                  openMenu === "skl" ? "show" : ""
                } ${initialized ? "" : "no-transition"}`}
              >
                <li>
                  <Link
                    href="/upload_skl"
                    className={getSubmenuItemClass(isActive("/upload_skl"))}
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
                    className={getSubmenuItemClass(isActive("/arsip_skl"))}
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
                    className={getSubmenuItemClass(isActive("/log_upload_skl"))}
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
                    className={getSubmenuItemClass(isActive("/log_batch_skl"))}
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
            )}
          </div>

          {/* BUKU INDUK */}
          <div
            className={`list-item parent-dropdown relative w-full flex flex-col items-center ${
              openMenu === "induk siswa" ? "open" : ""
            }`}
            data-menu="induk siswa"
            onMouseEnter={(e) => handleMenuMouseEnter("induk siswa", e)}
            onMouseLeave={handleMenuMouseLeave}
          >
            <a
              href="#"
              className={getDropdownToggleClass(isParentActive("induk_siswa"))}
              onClick={(e) => toggleDropdown("induk siswa", e)}
              data-tooltip="Buku Induk Siswa"
            >
              <Icon
                src="/icons/books.svg"
                className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                aria-hidden="true"
              />
              {!isCollapsed && (
                <>
                  <span className="description">Buku Induk Siswa</span>
                  <span className="dropdown-arrow">»</span>
                </>
              )}
            </a>
            {!isCollapsed && (
              <ul
                className={`submenu list-none p-0 pl-3 pr-2 m-0 space-y-0.5 w-full ${
                  openMenu === "induk siswa" ? "show" : ""
                } ${initialized ? "" : "no-transition"}`}
              >
                <li>
                  <div
                    className="disabled-link flex items-center px-2.5 py-1.5 rounded-lg text-xs opacity-45 cursor-not-allowed"
                    data-tooltip="Buku Induk (Segera Hadir)"
                    style={{ pointerEvents: "none" }}
                  >
                    <Icon
                      src="/icons/book-white.svg"
                      className="icon"
                      aria-hidden="true"
                      style={{ opacity: 0.6 }}
                    />
                    <span className="description">Buku Induk</span>
                  </div>
                </li>
                <li>
                  <div
                    className="disabled-link flex items-center px-2.5 py-1.5 rounded-lg text-xs opacity-45 cursor-not-allowed"
                    data-tooltip="Kleper (Segera Hadir)"
                    style={{ pointerEvents: "none" }}
                  >
                    <Icon
                      src="/icons/list.svg"
                      className="icon"
                      aria-hidden="true"
                      style={{ opacity: 0.6 }}
                    />
                    <span className="description">Kleper</span>
                  </div>
                </li>
                <li>
                  <div
                    className="disabled-link flex items-center px-2.5 py-1.5 rounded-lg text-xs opacity-45 cursor-not-allowed"
                    data-tooltip="Leger (Segera Hadir)"
                    style={{ pointerEvents: "none" }}
                  >
                    <Icon
                      src="/icons/layout-4-white.svg"
                      className="icon"
                      aria-hidden="true"
                      style={{ opacity: 0.6 }}
                    />
                    <span className="description">Leger</span>
                  </div>
                </li>
              </ul>
            )}
          </div>

          {/* MENU BAWAH */}
          <div className="line" />

          {/* Settings */}
          {canShowSettingsMenu && (
            <div
              className={`list-item parent-dropdown relative w-full flex flex-col items-center ${
                openMenu === "settings" ? "open" : ""
              }`}
              data-menu="settings"
              onMouseEnter={(e) => handleMenuMouseEnter("settings", e)}
              onMouseLeave={handleMenuMouseLeave}
            >
              <a
                href="#"
                className={getDropdownToggleClass(isParentActive("settings"))}
                onClick={(e) => toggleDropdown("settings", e)}
                data-tooltip="Settings"
              >
                <Icon
                  src="/icons/settings-white.svg"
                  className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                  aria-hidden="true"
                />
                {!isCollapsed && (
                  <>
                    <span className="description">Settings</span>
                    <span className="dropdown-arrow">»</span>
                  </>
                )}
              </a>
              {!isCollapsed && (
                <ul
                  className={`submenu list-none p-0 pl-3 pr-2 m-0 space-y-0.5 w-full ${
                    openMenu === "settings" ? "show" : ""
                  } ${initialized ? "" : "no-transition"}`}
                >
                  {canOpenSettingsPage && (
                    <>
                      <li>
                        <Link
                          href="/settings"
                          className={getSubmenuItemClass(isActive("/settings"))}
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
                      <li>
                        <Link
                          href="/settings/master"
                          className={getSubmenuItemClass(
                            isActive("/settings/master"),
                          )}
                          data-tooltip="Master Data"
                        >
                          <Icon
                            src="/icons/settings-white.svg"
                            className="icon"
                            aria-hidden="true"
                          />
                          <span className="description">Master Data</span>
                        </Link>
                      </li>
                    </>
                  )}

                  {canRegister && (
                    <li>
                      <Link
                        href="#"
                        className={getSubmenuItemClass(isActive("/register"))}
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

                  {isAdminOrSuper && (
                    <li>
                      <div
                        className="disabled-link flex items-center px-2.5 py-1.5 rounded-lg text-xs opacity-45 cursor-not-allowed"
                        data-tooltip="Backup & Restore (Segera Hadir)"
                        style={{ pointerEvents: "none" }}
                      >
                        <Icon
                          src="/icons/lock-white.svg"
                          className="icon"
                          aria-hidden="true"
                          style={{ opacity: 0.6 }}
                        />
                        <span className="description">Backup & Restore</span>
                      </div>
                    </li>
                  )}
                </ul>
              )}
            </div>
          )}

          {/* Logout */}
          <div className="list-item w-full flex justify-center">
            <a
              href="#"
              onClick={handleLogout}
              data-tooltip="Keluar"
              className={`logout-link flex items-center ${
                isCollapsed
                  ? "w-10 h-10 p-0 hover:scale-110"
                  : "px-3 py-2.5 text-sm hover:scale-[1.02]"
              } rounded-xl transition-all duration-200 ease-out transform-gpu origin-center text-rose-200 hover:text-rose-100 hover:bg-rose-500/20 border border-transparent w-full ${
                isCollapsed ? "justify-center" : "justify-start"
              }`}
            >
              <Icon
                src="/icons/logout-white.svg"
                className={`icon flex-shrink-0 ${isCollapsed ? "mr-0" : ""}`}
                aria-hidden="true"
              />
              <span className="description">Logout</span>
            </a>
          </div>
        </div>

        {/* PORTAL FLYOUT FOR COLLAPSED SIDEBAR */}
        {isCollapsed &&
          typeof document !== "undefined" &&
          activeFlyout &&
          createPortal(
            <div
              className="fixed left-[96px] w-[195px] z-[9999] submenu-flyout-dark animate-in fade-in slide-in-from-left-2 duration-200"
              style={{
                top: `${flyoutTop}px`,
                "--arrow-top": `${flyoutArrowTop}px`,
              }}
              onMouseEnter={handleFlyoutMouseEnter}
              onMouseLeave={handleFlyoutMouseLeave}
            >
              {activeFlyout === "raport" && (
                <div className="space-y-0.5">
                  <Link
                    href="/raport_siswa/kelas_7"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/90 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/number-seven-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Raport Kelas 7</span>
                  </Link>
                  <Link
                    href="/raport_siswa/kelas_8"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/90 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/number-eight-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Raport Kelas 8</span>
                  </Link>
                  <Link
                    href="/raport_siswa/kelas_9"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/90 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/number-nine-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Raport Kelas 9</span>
                  </Link>
                </div>
              )}

              {activeFlyout === "ijazah" && (
                <div className="space-y-0.5">
                  <Link
                    href="/arsip_ijazah"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/90 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/file-certificate-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Arsip Ijazah</span>
                  </Link>
                  <Link
                    href="/trash_ijazah"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/trash-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Sampah</span>
                  </Link>
                  <Link
                    href="/riwayat_ijazah"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/event-date-&-time.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Riwayat Ijazah</span>
                  </Link>
                  <Link
                    href="/log_upload_ijazah"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/double-document-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Log Upload Ijazah</span>
                  </Link>
                  <Link
                    href="/log_batch_ijazah"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/upload-batch-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Log Batch Ijazah</span>
                  </Link>
                </div>
              )}

              {activeFlyout === "skl" && (
                <div className="space-y-0.5">
                  <Link
                    href="/upload_skl"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/90 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/upload-cloud.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Upload SKL</span>
                  </Link>
                  <Link
                    href="/arsip_skl"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/90 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/certificate-2-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>List SKL</span>
                  </Link>
                  <Link
                    href="/log_upload_skl"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/copy-document-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Log Upload SKL</span>
                  </Link>
                  <Link
                    href="/log_batch_skl"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                  >
                    <Icon
                      src="/icons/upload-batch-white.svg"
                      className="w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span>Log Batch SKL</span>
                  </Link>
                </div>
              )}

              {activeFlyout === "induk siswa" && (
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/50 text-xs cursor-not-allowed">
                    <Icon
                      src="/icons/lock-white.svg"
                      className="w-3.5 h-3.5 opacity-50 flex-shrink-0"
                    />
                    <span>Buku Induk</span>
                  </div>
                  <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/50 text-xs cursor-not-allowed">
                    <Icon
                      src="/icons/lock-white.svg"
                      className="w-3.5 h-3.5 opacity-50 flex-shrink-0"
                    />
                    <span>Kleper</span>
                  </div>
                  <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/50 text-xs cursor-not-allowed">
                    <Icon
                      src="/icons/lock-white.svg"
                      className="w-3.5 h-3.5 opacity-50 flex-shrink-0"
                    />
                    <span>Leger</span>
                  </div>
                </div>
              )}

              {activeFlyout === "settings" && (
                <div className="space-y-0.5">
                  {canOpenSettingsPage && (
                    <>
                      <Link
                        href="/settings"
                        className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/90 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                      >
                        <Icon
                          src="/icons/settings-white.svg"
                          className="w-3.5 h-3.5 flex-shrink-0"
                        />
                        <span>Setting</span>
                      </Link>
                      <Link
                        href="/settings/master"
                        className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/90 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full"
                      >
                        <Icon
                          src="/icons/settings-white.svg"
                          className="w-3.5 h-3.5 flex-shrink-0"
                        />
                        <span>Master Data</span>
                      </Link>
                    </>
                  )}
                  {canRegister && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFlyout(null);
                        setIsRegisterOpen(true);
                      }}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/90 hover:bg-white/10 hover:text-white text-xs font-medium transition-all text-left w-full cursor-pointer"
                    >
                      <Icon
                        src="/icons/add-profile-white.svg"
                        className="w-3.5 h-3.5 flex-shrink-0"
                      />
                      <span>Register</span>
                    </button>
                  )}
                  {isAdminOrSuper && (
                    <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-white/50 text-xs cursor-not-allowed">
                      <Icon
                        src="/icons/lock-white.svg"
                        className="w-3.5 h-3.5 opacity-50 flex-shrink-0"
                      />
                      <span>Backup & Restore</span>
                    </div>
                  )}
                </div>
              )}
            </div>,
            document.body,
          )}

        {/* CUSTOM TOOLTIP PORTAL */}
        {isCollapsed &&
          activeFlyout === null &&
          typeof document !== "undefined" &&
          tooltip.visible &&
          createPortal(
            <div
              className="sidebar-tooltip fixed pointer-events-none -translate-y-1/2 transition-opacity duration-150 animate-in fade-in"
              style={{
                top: `${tooltip.top}px`,
                left: `${tooltip.left}px`,
              }}
            >
              {tooltip.text}
            </div>,
            document.body,
          )}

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

        <RegisterModal
          isOpen={isRegisterOpen}
          onClose={() => setIsRegisterOpen(false)}
          onSuccess={() => {
            console.log("User berhasil ditambahkan, refresh list...");
            setIsRegisterOpen(false);
          }}
        />
      </div>
    </>
  );
}
