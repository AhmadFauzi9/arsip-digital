// src/middleware.js
import { NextResponse } from "next/server";

const IDLE_MAX_AGE = 60 * 30; // 30 menit
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const PUBLIC_PAGES = ["/login"];
const PUBLIC_APIS = ["/api/auth/login", "/api/auth/logout"];

const ROLE_GATED_PAGES = {
  "/register": new Set(["superuser", "admin"]),
};

function isRouteOrChild(pathname, base) {
  return pathname === base || pathname.startsWith(base + "/");
}

function clearAuthCookies(res) {
  res.cookies.set("token", "", { maxAge: 0, path: "/" });
  res.cookies.set("role", "", { maxAge: 0, path: "/" });
  res.cookies.set("session_start", "", { maxAge: 0, path: "/" });
  res.cookies.set("last_seen", "", { maxAge: 0, path: "/" });
  return res;
}

function isJwtExpired(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;

    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const pad = "=".repeat((4 - (b64.length % 4)) % 4);
    const json = atob(b64 + pad);

    const payload = JSON.parse(json);
    if (!payload?.exp) return false;

    const now = Math.floor(Date.now() / 1000);
    return now >= payload.exp - 30;
  } catch {
    return false;
  }
}

function csrfBlocked(request) {
  if (SAFE_METHODS.has(request.method)) return null;

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite) {
    if (secFetchSite === "same-origin" || secFetchSite === "same-site")
      return null;
    return NextResponse.json({ error: "CSRF blocked" }, { status: 403 });
  }

  const origin = request.headers.get("origin");
  if (!origin) return null;

  const expected = new URL(request.url).origin;
  if (origin !== expected) {
    return NextResponse.json({ error: "CSRF blocked" }, { status: 403 });
  }
  return null;
}

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api");

  const token = request.cookies.get("token")?.value;
  const role = (request.cookies.get("role")?.value || "").toLowerCase();

  // Public API
  if (isApi && PUBLIC_APIS.some((r) => isRouteOrChild(pathname, r))) {
    return NextResponse.next();
  }

  // Token expired (JWT) => paksa logout
  if (token && isJwtExpired(token)) {
    if (isApi) {
      const res = NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      return clearAuthCookies(res);
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    const res = NextResponse.redirect(loginUrl);
    return clearAuthCookies(res);
  }

  // ======================
  // API protection
  // ======================
  if (isApi) {
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const csrf = csrfBlocked(request);
    if (csrf) return csrf;

    const res = NextResponse.next();
    res.cookies.set("last_seen", Date.now().toString(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: IDLE_MAX_AGE,
      path: "/",
    });
    return res;
  }

  // ======================
  // Page protection
  // ======================
  const isPublicPage = PUBLIC_PAGES.some((r) => isRouteOrChild(pathname, r));

  if (isRouteOrChild(pathname, "/login") && token) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  if (!isPublicPage && !token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isRouteOrChild(pathname, "/register") && token) {
    const allowed = ROLE_GATED_PAGES["/register"];
    if (!allowed.has(role)) {
      return NextResponse.redirect(new URL("/home", request.url));
    }
  }

  if (!isPublicPage && token) {
    const res = NextResponse.next();
    res.cookies.set("last_seen", Date.now().toString(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: IDLE_MAX_AGE,
      path: "/",
    });
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|woff|woff2|ttf|eot)$).*)",
  ],
};
