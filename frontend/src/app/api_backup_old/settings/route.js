// frontend/src/app/api/settings/route.js

import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { enforceCsrf, requireAuth, requireRole } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

async function forward(request) {
  try {
    const method = request.method || "GET";

    // CSRF guard untuk method yang mengubah data
    if (!SAFE_METHODS.has(method)) {
      const csrf = enforceCsrf(request);
      if (csrf) return csrf;
    }

    // Auth
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;

    // Settings sesuai pola backend: hanya admin/superuser
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;

    const url = backendApi("/settings/");

    // Beberapa UI kadang pakai PUT/PATCH untuk update.
    // Backend kamu biasanya pakai POST untuk update setting,
    // jadi kita map PUT/PATCH -> POST agar tetap kompatibel tanpa mengubah backend.
    const upstreamMethod =
      method === "PUT" || method === "PATCH" ? "POST" : method;

    const response = await fetch(url, {
      method: upstreamMethod,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body:
        upstreamMethod !== "GET" && upstreamMethod !== "HEAD"
          ? await request.text()
          : undefined,
      cache: "no-store",
    });

    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { message: text };
    }

    if (!response.ok) {
      return NextResponse.json(
        typeof data === "object" && data !== null
          ? data
          : { error: String(data) },
        { status: response.status }
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    console.error("Error in /api/settings proxy:", err);
    return NextResponse.json(
      { error: "Gagal koneksi ke backend", details: err.message },
      { status: 500 }
    );
  }
}

export async function GET(req) {
  return forward(req);
}
export async function POST(req) {
  return forward(req);
}
export async function PUT(req) {
  return forward(req);
}
export async function PATCH(req) {
  return forward(req);
}
