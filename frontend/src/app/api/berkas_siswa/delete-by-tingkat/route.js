// src/app/api/berkas_siswa/delete-by-tingkat/route.js

import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function DELETE(request) {
  try {
    // 1. Ambil Token
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Ambil Parameter 'tingkat' dari URL Frontend
    // (Frontend mengirim: ?tingkat=7-A)
    const { searchParams } = new URL(request.url);
    const kelasName = searchParams.get("tingkat");

    if (!kelasName) {
      return NextResponse.json(
        { error: "Parameter 'tingkat' (nama kelas) wajib diisi." },
        { status: 400 }
      );
    }

    // 3. Setup URL Backend
    // Backend Path: DELETE /api/berkas_siswa/delete-by-class
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/berkas_siswa/delete-by-class`;

    console.log(
      `🗑️ Bulk Delete request untuk kelas: ${kelasName} ke ${backendUrl}`
    );

    // 4. Forward ke Backend
    // PENTING: Backend 'SoftDeleteBerkasSiswaByClass' mengharapkan JSON Body {"kelas": "..."}
    const backendResponse = await fetch(backendUrl, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json", // Wajib JSON
      },
      body: JSON.stringify({ kelas: kelasName }), // Konversi query param jadi JSON
      cache: "no-store",
    });

    // 5. Handle Response
    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error(
        `❌ Gagal Bulk Delete (${backendResponse.status}):`,
        errorText
      );
      return NextResponse.json(
        { error: "Gagal menghapus data massal", details: errorText },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("API Route Bulk Delete Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
