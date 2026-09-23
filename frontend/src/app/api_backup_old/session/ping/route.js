// src/app/api/session/ping/route.js
import { NextResponse } from "next/server";

const IDLE_MAX_AGE = 60 * 30; // 30 menit

export const dynamic = "force-dynamic";

export async function GET(req) {
  const token = req.cookies.get("token")?.value;

  // kalau sudah tidak ada token, biarkan client tahu
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const res = new NextResponse(null, { status: 204 });

  res.cookies.set("last_seen", Date.now().toString(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: IDLE_MAX_AGE,
    path: "/",
  });

  return res;
}
