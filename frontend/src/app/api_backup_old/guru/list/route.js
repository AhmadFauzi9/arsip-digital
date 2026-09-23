// src/app/api/guru/list/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;

    // samakan dengan akses menu settings kamu: admin/superuser
    const forbidden = requireRole(auth.role, ["admin", "superuser"]);
    if (forbidden) return forbidden;

    const url = backendApi("/guru/list");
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
    console.error("Error in /api/guru/list:", err);
    return NextResponse.json(
      { error: "Gagal koneksi ke backend", details: err?.message },
      { status: 500 }
    );
  }
}
