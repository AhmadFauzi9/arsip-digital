// src/app/api/skl/download/[id]/route.js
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

    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/skl/download/${id}`;

    const backendResponse = await fetch(backendUrl, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!backendResponse.ok) {
      return NextResponse.json(
        { error: "Download gagal" },
        { status: backendResponse.status }
      );
    }

    const blob = await backendResponse.arrayBuffer();
    const headers = new Headers();

    // Teruskan header Content-Disposition dari backend agar nama file benar
    const contentType =
      backendResponse.headers.get("Content-Type") || "application/pdf";
    const contentDisp =
      backendResponse.headers.get("Content-Disposition") ||
      `attachment; filename="skl_${id}.pdf"`;

    headers.set("Content-Type", contentType);
    headers.set("Content-Disposition", contentDisp);

    return new NextResponse(blob, { status: 200, headers });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
