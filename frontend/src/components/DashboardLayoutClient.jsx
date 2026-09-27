// frontend/src/components/DashboardLayoutClient.jsx
"use client";

import React from "react";
import { useSidebar } from "@/context/SidebarContext";
import { useUser } from "@/context/UserContext";
import Sidebar from "@/components/Sidebar";
import SessionHeartbeat from "@/components/SessionHeartbeat";

export default function DashboardLayoutClient({ children }) {
  const { isCollapsed, toggleSidebar } = useSidebar();
  const { user, role } = useUser();

  return (
    <div className="flex min-h-screen w-full gradient-mesh">
      <SessionHeartbeat />
      <Sidebar />
      <main
        className="content flex-1 min-h-screen transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] p-0"
        style={{ marginLeft: isCollapsed ? "88px" : "280px" }}
      >
        {/* STICKY TOP BAR GLASS WITH MODERN TOGGLE */}
        <div className="sticky top-0 z-30 glass-card bg-white/75 backdrop-blur-xl border-b border-white/50 rounded-none px-6 py-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSidebar}
              className="w-9 h-9 rounded-xl bg-[#23225a] text-white shadow-md flex items-center justify-center hover:bg-black hover:scale-105 active:scale-95 transition-all cursor-pointer"
              title={isCollapsed ? "Buka Sidebar" : "Perkecil Sidebar"}
            >
              <div className="space-y-1">
                <div
                  className={`w-4 h-0.5 bg-white rounded-full transition-all duration-200 ${
                    isCollapsed ? "" : "rotate-45 translate-y-1.5"
                  }`}
                />
                <div
                  className={`w-4 h-0.5 bg-white rounded-full transition-all duration-200 ${
                    isCollapsed ? "" : "opacity-0"
                  }`}
                />
                <div
                  className={`w-4 h-0.5 bg-white rounded-full transition-all duration-200 ${
                    isCollapsed ? "" : "-rotate-45 -translate-y-1.5"
                  }`}
                />
              </div>
            </button>
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider hidden sm:inline">
              Sistem Informasi Arsip Digital
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-slate-700 hidden md:inline">
              {user?.username || user?.name || "User"}
            </span>
            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#23225a] text-white">
              {role || "Staff"}
            </span>
          </div>
        </div>

        <div className="w-full max-w-7xl mx-auto p-6 md:p-8 lg:p-10 space-y-6">
          {children}
        </div>
      </main>
    </div>
  );
}
