// src/app/api/skl/download/batch-zip/route.js
import { NextResponse } from "next/server";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";
export async function POST(request) {
  try {
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    // Terima body: { items: [...] } atau { ids: [...] } tergantung implementasi handleDownloadZipSKL
    const body = await request.json();

    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    // Endpoint backend untuk zip batch SKL
    const backendUrl = `${BACKEND_API_BASE}/api/skl/download/batch-zip`;

    const res = await fetch(backendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    if (!res.ok) {
      const txt = await res.text();
      return NextResponse.json(
        { error: txt || "Gagal download ZIP" },
        { status: res.status }
      );
    }

    const blob = await res.arrayBuffer();
    const headers = new Headers();
    headers.set("Content-Type", "application/zip");
    headers.set("Content-Disposition", 'attachment; filename="skl_batch.zip"');

    return new NextResponse(blob, { status: 200, headers });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}