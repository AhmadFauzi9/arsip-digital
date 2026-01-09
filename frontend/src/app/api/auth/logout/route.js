// src/app/api/auth/logout/route.js
import { NextResponse } from "next/server";
import { enforceCsrf } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const csrf = enforceCsrf(request);
  if (csrf) return csrf;

  const res = NextResponse.json(
    { message: "Logout berhasil" },
    { status: 200 }
  );

  const common = {
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  };

  res.cookies.set("token", "", { ...common, httpOnly: true });
  res.cookies.set("role", "", { ...common, httpOnly: true });
  res.cookies.set("session_start", "", { ...common, httpOnly: true });
  res.cookies.set("last_seen", "", { ...common, httpOnly: true });

  return res;
}
