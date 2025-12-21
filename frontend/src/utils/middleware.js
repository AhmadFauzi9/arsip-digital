// middleware.js
import { NextResponse } from "next/server";
import { match } from "path-to-regexp";

const protectedRoutes = [
  "/home",
  "/profile",
  "/settings",
  "/admin",
  "/api/user",
  "/berkas_siswa",
  "/register",
];

const publicOnlyRoutes = ["/login"];

export function middleware(request) {
  const { pathname } = request.nextUrl;

  // --- 1. BYPASS WAJIB UNTUK ROUTE API ---
  // Tambahkan ini agar middleware 100% mengabaikan request ke API upload
  if (pathname.startsWith("/api/berkas_siswa/upload")) {
    return NextResponse.next();
  }

  const token = request.cookies.get("token")?.value;

  // --- Cek Rute yang Dilindungi ---
  const isProtectedRoute = protectedRoutes.some((route) => {
    // Pastikan regex hanya mencocokkan halaman frontend, bukan API jika nama mirip
    const regex = match(route, { decode: decodeURIComponent });
    return !!regex(pathname);
  });

  if (isProtectedRoute && !token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // --- Cek Rute Publik Saja ---
  if (publicOnlyRoutes.includes(pathname) && token) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Pastikan matcher ini benar
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|public).*)"],
};
