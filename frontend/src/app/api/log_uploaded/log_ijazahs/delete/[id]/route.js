// src/app/api/log_uploaded/log_ijazahs/delete/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Backend Endpoint: DELETE /api/log_uploaded/log_ijazahs/delete/:id
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/log_uploaded/log_ijazahs/delete/${id}`;

    console.log(`🗑️ Menghapus Log Ijazah ID ${id} ke: ${backendUrl}`);

    const backendResponse = await fetch(backendUrl, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      return NextResponse.json(
        { error: "Gagal menghapus log", details: errorText },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse
      .json()
      .catch(() => ({ message: "Success" }));
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 API Delete Log Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
