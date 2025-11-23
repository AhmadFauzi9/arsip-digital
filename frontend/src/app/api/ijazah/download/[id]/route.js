// src/app/api/ijazah/download/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Backend: GET /api/ijazah/download/:id
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/ijazah/download/${id}`;

    const res = await fetch(backendUrl, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Download failed" },
        { status: res.status }
      );
    }

    const blob = await res.arrayBuffer();
    const headers = new Headers();

    // Ambil content-type dan disposition dari backend jika ada
    headers.set(
      "Content-Type",
      res.headers.get("Content-Type") || "application/pdf"
    );
    const disposition =
      res.headers.get("Content-Disposition") ||
      `attachment; filename="ijazah_${id}.pdf"`;
    headers.set("Content-Disposition", disposition);

    return new NextResponse(blob, { status: 200, headers });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
