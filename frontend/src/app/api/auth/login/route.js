// src/app/api/auth/login/route.js
import { NextResponse } from "next/server";
import { enforceCsrf } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

function getBackendBase() {
  return (
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.BACKEND_API_BASE ||
    "http://localhost:8084"
  ).replace(/\/$/, "");
}

function parseJwtExpToMaxAge(token) {
  try {
    const parts = String(token).split(".");
    if (parts.length !== 3) return null;

    const payloadB64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const pad = "=".repeat((4 - (payloadB64.length % 4)) % 4);
    const json = Buffer.from(payloadB64 + pad, "base64").toString("utf8");

    const payload = JSON.parse(json);
    if (!payload?.exp) return null;

    const now = Math.floor(Date.now() / 1000);
    const maxAge = payload.exp - now;
    if (!Number.isFinite(maxAge) || maxAge <= 0) return 0;

    return Math.min(maxAge, 60 * 60 * 24 * 30); // max 30 hari
  } catch {
    return null;
  }
}

export async function POST(request) {
  const csrf = enforceCsrf(request);
  if (csrf) return csrf;

  const body = await request.json().catch(() => null);
  const name = body?.name;
  const password = body?.password;

  if (!name || !password) {
    return NextResponse.json(
      { error: "Field name dan password wajib diisi." },
      { status: 400 }
    );
  }

  const backendUrl = `${getBackendBase()}/api/login`;

  let upstream;
  try {
    upstream = await fetch(backendUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: "Tidak dapat terhubung ke backend login." },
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
      `Login gagal (status ${upstream.status})`;
    return NextResponse.json({ error: msg }, { status: upstream.status });
  }

  const token =
    data?.token ||
    data?.access_token ||
    data?.data?.token ||
    data?.data?.access_token ||
    null;

  const user = data?.user || data?.data?.user || data?.data || null;
  const role = (user?.role || data?.role || "").toString().toLowerCase();

  if (!token) {
    return NextResponse.json(
      {
        error:
          "Login berhasil dari backend, tetapi token tidak ditemukan di response (cek format response backend).",
      },
      { status: 502 }
    );
  }

  const res = NextResponse.json(
    { message: data?.message || "Login berhasil", user },
    { status: 200 }
  );

  const secure = process.env.NODE_ENV === "production";
  const sameSite = "lax";
  const path = "/";

  const maxAgeFromJwt = parseJwtExpToMaxAge(token);
  const tokenMaxAge =
    typeof maxAgeFromJwt === "number" ? maxAgeFromJwt : 60 * 60 * 24 * 7;

  res.cookies.set("token", String(token), {
    httpOnly: true,
    secure,
    sameSite,
    path,
    maxAge: tokenMaxAge,
  });

  if (role) {
    res.cookies.set("role", role, {
      httpOnly: true,
      secure,
      sameSite,
      path,
      maxAge: tokenMaxAge,
    });
  }

  const IDLE_MAX_AGE = 60 * 30; // 30 menit
  const now = Date.now().toString();
  res.cookies.set("session_start", now, {
    httpOnly: true,
    secure,
    sameSite,
    path,
    maxAge: IDLE_MAX_AGE,
  });
  res.cookies.set("last_seen", now, {
    httpOnly: true,
    secure,
    sameSite,
    path,
    maxAge: IDLE_MAX_AGE,
  });

  return res;
}
