// src/app/(dashboard)/layout.jsx
"use client";

import Sidebar from "@/components/Sidebar";
import { SidebarProvider } from "@/context/SidebarContext";
import "@/styles/layout/wrapper.css";

export default function DashboardLayout({ children }) {
  return (
    <SidebarProvider>
      <div className="wrapper">
        <Sidebar />
        <main className="content">{children}</main>
      </div>
    </SidebarProvider>
  );
}
