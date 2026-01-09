// src/app/api/auth/register/route.js
import { NextResponse } from "next/server";
import { enforceCsrf, requireAuth, requireRole } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

function getBackendBase() {
  return (
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.BACKEND_API_BASE ||
    "http://localhost:8084"
  ).replace(/\/$/, "");
}

export async function POST(request) {
  const csrf = enforceCsrf(request);
  if (csrf) return csrf;

  const auth = await requireAuth();
  if (!auth.ok) return auth.res;

  const forbidden = requireRole(auth.role, ["superuser", "admin"]);
  if (forbidden) return forbidden;

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json(
      { error: "Body JSON tidak valid." },
      { status: 400 }
    );
  }

  const backendUrl = `${getBackendBase()}/api/register`;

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
