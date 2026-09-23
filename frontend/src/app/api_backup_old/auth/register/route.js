// src/app/api/auth/register/route.js
import { NextResponse } from "next/server";
import { enforceCsrf, requireAuth, requireRole } from "@/utils/serverAuth";
import { backendApi } from "@/utils/config";

export const dynamic = "force-dynamic";

/**
 * Cek permission halus lewat backend /api/dashboard.
 * - Aman: kalau gagal konek / parse / field permissions belum ada => return false
 * - Jadi behaviour lama tidak berubah.
 */
async function hasPermissionFromBackend(token, permissionCode) {
  // backendApi sudah menghasilkan: {BACKEND_BASE}/api/dashboard
  const url = backendApi("/dashboard");

  let resp;
  try {
    resp = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } catch {
    return false;
  }

  if (!resp.ok) return false;

  const data = await resp.json().catch(() => null);
  const perms = data?.permissions;

  if (!Array.isArray(perms)) return false;

  // dukung wildcard "*" kalau nanti kamu pakai konsep super-permission
  return perms.includes(permissionCode) || perms.includes("*");
}

export async function POST(request) {
  const csrf = enforceCsrf(request);
  if (csrf) return csrf;

  const auth = await requireAuth();
  if (!auth.ok) return auth.res;

  // Behaviour lama: hanya superuser/admin boleh register.
  const forbidden = requireRole(auth.role, ["superuser", "admin"]);

  // Tambahan halus:
  // Jika role bukan superuser/admin, coba cek permission "user.create".
  // Jika tidak ada permission => tetap forbidden (behaviour lama).
  if (forbidden) {
    const allowedByPermission = await hasPermissionFromBackend(
      auth.token,
      "user.create"
    );

    if (!allowedByPermission) return forbidden;
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json(
      { error: "Body JSON tidak valid." },
      { status: 400 }
    );
  }

  // backendApi sudah menghasilkan: {BACKEND_BASE}/api
  const backendUrl = backendApi("/register");

  let upstream;
  try {
    upstream = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: "Tidak dapat terhubung ke backend register." },
      { status: 502 }
    );
  }

  const text = await upstream.text().catch(() => "");
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text || null;
  }

  if (!upstream.ok) {
    const msg =
      (data && (data.error || data.message)) ||
      `Register gagal (status ${upstream.status})`;
    return NextResponse.json({ error: msg }, { status: upstream.status });
  }

  return NextResponse.json(
    { message: data?.message || "Register berhasil", data },
    { status: 200 }
  );
}
