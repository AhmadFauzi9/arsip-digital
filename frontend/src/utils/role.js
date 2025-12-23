// FILE: src/utils/role.js
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import { useState, useEffect } from "react";

/**
 * Helper untuk mengambil profil user dari API /dashboard
 * Mengembalikan objek { user, role, error }
 */
export const getRoleProfile = async () => {
  try {
    const data = await makeAuthenticatedRequest(api("/dashboard"), {
      method: "GET",
    });

    if (!data) {
      throw new Error("Data tidak ditemukan");
    }

    // LOGIC PENANGANAN DATA (Sesuai catatan Backend Go "Struct Datar")
    // Jika data flat: { id: 1, role: 'admin', username: 'jipau' }
    // Maka 'user' adalah seluruh data itu sendiri, dan 'role' diambil dari propertinya.

    const role = data.role || null;
    const user = data; // Seluruh objek data dianggap sebagai profil user

    return {
      user,
      role,
      error: null,
    };
  } catch (err) {
    console.error("Gagal mengambil profil user:", err);
    return {
      user: null,
      role: null,
      error: err.message || "Gagal memuat profil",
    };
  }
};

/**
 * Custom Hook: useRoleProfile
 * Gunakan ini di Sidebar.jsx atau komponen lain.
 */
export const useRoleProfile = () => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      setLoading(true);
      const res = await getRoleProfile();

      if (isMounted) {
        if (res.error) {
          setError(res.error);
        } else {
          setUser(res.user);
          setRole(res.role);
        }
        setLoading(false);
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  return { user, role, loading, error };
};
