// src/utils/config.js

/**
 * =====================================================================================
 * KONFIGURASI URL (SHARED)
 * =====================================================================================
 * File ini AMAN untuk di-import di Server Component, API Route, maupun Client Component.
 * Tidak boleh ada kode yang mengakses 'window', 'document', atau 'localStorage' di sini.
 */

// URL untuk aplikasi Next.js Anda
export const NEXT_API_BASE =
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

// URL untuk backend eksternal Anda
export const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";

/**
 * Helper untuk URL Internal Next.js
 */
export function api(path) {
  return `${NEXT_API_BASE}/api${path}`;
}

/**
 * Helper untuk URL Backend Eksternal
 */
export function backendApi(path) {
  return `${BACKEND_API_BASE}/api${path}`;
}
