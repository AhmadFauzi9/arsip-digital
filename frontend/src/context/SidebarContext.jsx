"use client";
import { createContext, useContext, useState, useEffect } from "react";

const SidebarContext = createContext();

export function SidebarProvider({ children }) {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("sidebarCollapsed") === "true";
  });

  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const toggleSidebar = () => {
    const next = !isCollapsed;

    setIsCollapsed(next);
    localStorage.setItem("sidebarCollapsed", String(next));
  };

  return (
    <SidebarContext.Provider value={{ isCollapsed, toggleSidebar, hydrated }}>
      {children}
    </SidebarContext.Provider>
  );
}

export const useSidebar = () => useContext(SidebarContext);
