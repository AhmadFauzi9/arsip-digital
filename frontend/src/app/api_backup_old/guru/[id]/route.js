// src/app/api/guru/[id]/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { enforceCsrf, requireAuth, requireRole } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function GET(_req, { params }) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;

    const forbidden = requireRole(auth.role, ["admin", "superuser"]);
    if (forbidden) return forbidden;

    const url = backendApi(`/guru/${params.id}`);
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${auth.token}`,
      },
      cache: "no-store",
    });

    const text = await res.text().catch(() => "");
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { message: text };
    }

    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("Error in /api/guru/[id] GET:", err);
    return NextResponse.json(
      { error: "Gagal koneksi ke backend", details: err?.message },
      { status: 500 },
    );
  }
}

export async function PUT(req, { params }) {
  const csrf = enforceCsrf(req);
  if (csrf) return csrf;

  try {
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;

    const forbidden = requireRole(auth.role, ["admin", "superuser"]);
    if (forbidden) return forbidden;

    const body = await req.text();
    const url = backendApi(`/guru/${params.id}`);

    const res = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${auth.token}`,
      },
      body,
      cache: "no-store",
    });

    const text = await res.text().catch(() => "");
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { message: text };
    }

    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("Error in /api/guru/[id] PUT:", err);
    return NextResponse.json(
      { error: "Gagal koneksi ke backend", details: err?.message },
      { status: 500 },
    );
  }
}
