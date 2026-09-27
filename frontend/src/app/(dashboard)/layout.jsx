// src/app/(dashboard)/layout.jsx

import { SidebarProvider } from "@/context/SidebarContext";
import { UploadProvider } from "@/context/UploadContext";
import { UserProvider } from "@/context/UserContext";
import { cookies } from "next/headers";
import DashboardLayoutClient from "@/components/DashboardLayoutClient";

import "@/styles/layout/wrapper.css";

export default async function DashboardLayout({ children }) {
  const cookieStore = await cookies();
  const v = cookieStore.get("sidebarCollapsed")?.value;
  const initialCollapsed = v === "1" || v === "true";

  return (
    <UserProvider>
      <SidebarProvider initialCollapsed={initialCollapsed}>
        <UploadProvider>
          <DashboardLayoutClient>{children}</DashboardLayoutClient>
        </UploadProvider>
      </SidebarProvider>
    </UserProvider>
  );
}
