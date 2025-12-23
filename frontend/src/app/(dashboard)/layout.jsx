// src/app/(dashboard)/layout.jsx
"use client";

import Sidebar from "@/components/Sidebar";
import { SidebarProvider } from "@/context/SidebarContext";
import { UploadProvider } from "@/context/UploadContext";
import { UserProvider } from "@/context/UserContext";

import "@/styles/layout/wrapper.css";

export default function DashboardLayout({ children }) {
  return (
    <UserProvider>
      <SidebarProvider>
        <UploadProvider>
          <div className="wrapper">
            <Sidebar />
            <main className="content">{children}</main>
          </div>
        </UploadProvider>
      </SidebarProvider>
    </UserProvider>
  );
}
