"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

const UserContext = createContext(null);

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const data = await makeAuthenticatedRequest(api("/dashboard"), {
          method: "GET",
        });

        setUser(data);
        setRole(String(data?.role || "").toLowerCase());
        setPermissions(
          Array.isArray(data?.permissions) ? data.permissions : []
        );
      } catch (err) {
        console.error("Gagal memuat data user:", err);
        setUser(null);
        setRole(null);
        setPermissions([]);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, []);

  const hasPermission = useMemo(() => {
    const roleLower = String(role || "").toLowerCase();
    const set = new Set(
      (permissions || []).map((p) => String(p).toLowerCase())
    );

    return (code) => {
      if (roleLower === "superuser") return true;
      const c = String(code || "")
        .toLowerCase()
        .trim();
      if (!c) return false;
      return set.has(c) || set.has("*");
    };
  }, [permissions, role]);

  return (
    <UserContext.Provider
      value={{ user, role, permissions, hasPermission, loading }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => useContext(UserContext);
