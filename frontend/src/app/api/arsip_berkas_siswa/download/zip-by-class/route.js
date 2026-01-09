// FILE: frontend/src/app/api/arsip_berkas_siswa/download/zip-by-class/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function POST(req) {
  try {
    const csrf = enforceCsrf(req);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    const body = await req.json().catch(() => ({}));
    const url = backendApi("/arsip_berkas_siswa/download/zip-by-class");

    const res = await fetch(url, {
      method: "POST",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const buf = await res.arrayBuffer();

    return new NextResponse(buf, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") || "application/zip",
        "Content-Disposition":
          res.headers.get("Content-Disposition") ||
          "attachment; filename=download.zip",
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Server error" },
      { status: 500 }
    );
  }
}