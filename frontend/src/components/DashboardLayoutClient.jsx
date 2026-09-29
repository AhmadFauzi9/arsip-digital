// frontend/src/components/DashboardLayoutClient.jsx
"use client";

import React from "react";
import { useSidebar } from "@/context/SidebarContext";
import Sidebar from "@/components/Sidebar";
import SessionHeartbeat from "@/components/SessionHeartbeat";

export default function DashboardLayoutClient({ children }) {
  const { isCollapsed } = useSidebar();

  return (
    <div className="flex min-h-screen w-full gradient-mesh">
      <SessionHeartbeat />
      <Sidebar />
      <main
        className="content flex-1 min-h-screen transition-all duration-300 p-0"
        style={{ marginLeft: isCollapsed ? "88px" : "250px" }}
      >
        <div className="w-full max-w-7xl mx-auto p-6 md:p-8 md:pt-2 lg:p-10 space-y-6">
          {children}
        </div>
      </main>
    </div>
  );
}
