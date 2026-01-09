// src/utils/serverAuth.js
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Require authentication based on HttpOnly cookies set by /api/login.
 * Returns:
 *  - { ok: true, token, role }
 *  - { ok: false, res: NextResponse }
 */
export async function requireAuth() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const role = (cookieStore.get("role")?.value || "").toLowerCase();

  if (!token) {
    return {
      ok: false,
      res: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { ok: true, token, role };
}

/**
 * Require that user's role is in allowedRoles.
 * Returns a NextResponse(403) if forbidden, else null.
 */
export function requireRole(role, allowedRoles) {
  const allowed = new Set(
    (allowedRoles || []).map((r) => String(r).toLowerCase())
  );
  const current = String(role || "").toLowerCase();
  if (!allowed.has(current)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return null;
}

/**
 * CSRF defense-in-depth for cookie-based auth.
 * - For mutating methods, verify request is same-origin / same-site using Sec-Fetch-Site when available.
 * - Fallback: if Origin exists, it must match request origin.
 * Returns a NextResponse(403) if blocked, else null.
 */
export function enforceCsrf(request) {
  if (!MUTATING_METHODS.has(request.method)) return null;

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite) {
    if (secFetchSite === "same-origin" || secFetchSite === "same-site")
      return null;
    return NextResponse.json({ error: "CSRF blocked" }, { status: 403 });
  }

  const origin = request.headers.get("origin");
  if (!origin) return null;

  const expectedOrigin = new URL(request.url).origin;
  if (origin !== expectedOrigin) {
    return NextResponse.json({ error: "CSRF blocked" }, { status: 403 });
  }

  return null;
}
