"use client"; // <--- PENTING: Menandakan ini modul khusus browser

import { api } from "./config"; // Import helper URL dari config
import { safeOpenModal, safeCloseModal } from "@/components/Modal";

/**
 * =====================================================================================
 * MANAJEMEN AUTHENTICATION (CLIENT-SIDE ONLY)
 * =====================================================================================
 * Berisi logika yang membutuhkan akses ke browser (cookie, localStorage, window).
 */

export function getAuth() {
  if (typeof window === "undefined") return null;
  try {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    if (!token) return null;
    return { token, role };
  } catch {
    return null;
  }
}

export function getAuthToken() {
  const auth = getAuth();
  return auth?.token || null;
}

/**
 * Mengambil token dari cookie browser.
 */
export function getTokenFromCookie() {
  if (typeof document === "undefined") return null;

  const name = "token=";
  const decodedCookie = decodeURIComponent(document.cookie);
  const ca = decodedCookie.split(";");

  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === " ") c = c.substring(1);
    if (c.indexOf(name) === 0) return c.substring(name.length, c.length);
  }
  return null;
}

/**
 * Request Wrapper dengan Auto-Auth
 */
export async function makeAuthenticatedRequest(url, options = {}) {
  const token = getTokenFromCookie();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch (error) {
    const networkError = new Error(
      `Network error: ${error.message || "Tidak dapat terhubung ke server."}`
    );
    networkError.cause = error;
    throw networkError;
  }

  if (response.status === 401) {
    console.error(`[AUTH ERROR] 401 Unauthorized detected from URL: ${url}`); // <-- Tambahkan Log ini
    console.error("Session expired. Redirecting...");

    if (typeof window !== "undefined") {
      // Opsional: Beri delay sedikit agar log terbaca
      // window.location.href = "/login";
      // Ganti redirect langsung dengan event atau alert sementara untuk debugging
      safeOpenModal(
        "info",
        `Sesi habis saat akses: ${url}. Silakan login ulang.`
      );
      window.location.href = "/login";
    }
    throw new Error("Sesi berakhir. Silakan login ulang.");
  }

  let responseText = "";
  try {
    responseText = await response.text();
  } catch {
    /* Ignore */
  }

  let data = null;
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = responseText;
    }
  }

  if (!response.ok) {
    const errorMessage =
      (data && (data.message || data.error)) ||
      `Server error: ${response.status} ${response.statusText}`;
    const error = new Error(errorMessage);
    error.status = response.status;
    error.response = data;
    throw error;
  }

  return data;
}

/**
 * Membersihkan sesi lokal
 */
export function clearAuth() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    document.cookie = "token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
  }
}

/**
 * Logout
 */
export async function logout(router) {
  try {
    // Panggil API route logout (gunakan helper api() dari config)
    await fetch(api("/auth/logout"), { method: "POST" });
  } catch (error) {
    console.error("Logout API failed:", error);
  } finally {
    clearAuth();
    if (router?.push) {
      router.push("/login");
      router.refresh();
    } else if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  }
}
