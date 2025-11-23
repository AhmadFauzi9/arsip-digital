// FILE: src/app/api/berkas_siswa/delete/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function DELETE(request, { params }) {
  try {
    const { id } = await params; // Hanya ID saja

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";

    // ⚠️ URL ini HANYA sampai ID. Ini akan memicu soft delete siswa di Backend.
    const backendUrl = `${BACKEND_API_BASE}/api/berkas_siswa/delete/${id}`;

    console.log(`🗑️ Menghapus DATA SISWA (Trash) ID ${id} ke: ${backendUrl}`);

    const backendResponse = await fetch(backendUrl, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      return NextResponse.json(
        { error: "Gagal menghapus data siswa", details: errorText },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("Error Delete Siswa:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
