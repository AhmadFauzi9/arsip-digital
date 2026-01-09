// src/app/api/register/route.js

import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { enforceCsrf, requireAuth, requireRole } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;

    // Hanya superuser/admin yang boleh membuat akun baru
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;

    const body = await request.json();

    if (!body?.name || !body?.password || !body?.role) {
      return NextResponse.json(
        { error: "Nama, Password, dan Role wajib diisi." },
        { status: 400 }
      );
    }

    const backendResponse = await fetch(backendApi("/register"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      cache: "no-store",
      body: JSON.stringify(body),
    });

    const result = await backendResponse.json().catch(() => null);

    if (!backendResponse.ok) {
      return NextResponse.json(
        result || { error: `HTTP Error ${backendResponse.status}` },
        { status: backendResponse.status }
      );
    }

    return NextResponse.json(
      { message: "Registrasi berhasil", data: result },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error in /api/register:", err);
    return NextResponse.json(
      { error: "Gagal memproses registrasi di server Next.js", details: err.message },
      { status: 500 }
    );
  }
}
