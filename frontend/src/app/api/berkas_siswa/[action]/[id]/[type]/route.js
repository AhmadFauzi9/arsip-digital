// src/app/api/berkas_siswa/[action]/[id]/[type]/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function GET(request, { params }) {
  try {
    const { action, id, type } = await params;
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const cleanAction = (action || "").toString().toLowerCase();
    const backendPath =
      cleanAction === "view"
        ? `/berkas_siswa/view/${id}/${type}`
        : `/berkas_siswa/download/${id}/${type}`;

    const backendResponse = await fetch(backendApi(backendPath), {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      return NextResponse.json(
        { error: "Gagal mengambil file dari backend", details: errorText },
        { status: backendResponse.status }
      );
    }

    const fileBuffer = await backendResponse.arrayBuffer();
    const headers = new Headers();

    headers.set(
      "Content-Type",
      backendResponse.headers.get("Content-Type") || "application/pdf"
    );

    const contentLength = backendResponse.headers.get("Content-Length");
    if (contentLength) headers.set("Content-Length", contentLength);

    const originalDisposition =
      backendResponse.headers.get("Content-Disposition") || "";

    if (cleanAction === "view") {
      headers.set(
        "Content-Disposition",
        originalDisposition.replace("attachment", "inline")
      );
    } else {
      headers.set("Content-Disposition", originalDisposition);
    }

    return new NextResponse(fileBuffer, { status: 200, headers });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}