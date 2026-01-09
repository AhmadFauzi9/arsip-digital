// src/app/(dashboard)/layout.jsx

import Sidebar from "@/components/Sidebar";
import SessionHeartbeat from "@/components/SessionHeartbeat";
import { SidebarProvider } from "@/context/SidebarContext";
import { UploadProvider } from "@/context/UploadContext";
import { UserProvider } from "@/context/UserContext";
import { cookies } from "next/headers";

import "@/styles/layout/wrapper.css";

export default async function DashboardLayout({ children }) {
  const cookieStore = await cookies();
  const v = cookieStore.get("sidebarCollapsed")?.value;
  const initialCollapsed = v === "1" || v === "true";

  return (
    <UserProvider>
      <SidebarProvider initialCollapsed={initialCollapsed}>
        <UploadProvider>
          <div className="wrapper">
            <SessionHeartbeat />
            <Sidebar />
            <main className="content">{children}</main>
          </div>
        </UploadProvider>
      </SidebarProvider>
    </UserProvider>
  );
}
