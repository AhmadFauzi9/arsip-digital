// frontend/src/components/ClientShell.jsx
"use client";

import React from "react";
import Sidebar from "./Sidebar";
import { SidebarProvider } from "@/context/SidebarContext"; // sesuaikan path jika beda
import ModalManager from "@/components/ModalManager"; // kalau ModalManager juga client-safe

/**
 * ClientShell: client-only wrapper yang menyediakan SidebarContext dan
 * merender Sidebar + children (main content). Dipanggil dari layout.js (server).
 */
export default function ClientShell({ children }) {
  return (
    <SidebarProvider>
      {/* Sidebar Provider memberi state isCollapsed dll ke Sidebar dan komponen lain */}
      <Sidebar />
      {/* ModalManager bisa berada di sini atau di layout.js; posisi tergantung kebutuhan */}
      <ModalManager>{children}</ModalManager>
    </SidebarProvider>
  );
}
