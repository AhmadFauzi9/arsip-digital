// src/app/api/log_uploaded/log_ijazahs/delete/batch/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(request) {
  try {
    // 1. Cek Token
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Ambil Data ID dari Frontend
    const body = await request.json(); // { ids: [...] }

    // 3. Setup URL Backend
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";

    // Pastikan endpoint backend ini benar.
    // Biasanya batch delete menggunakan POST atau DELETE.
    // Jika backend Go Anda menggunakan DELETE untuk batch, ubah method di bawah ini jadi "DELETE"
    const backendUrl = `${BACKEND_API_BASE}/api/log_uploaded/log_ijazahs/delete/batch`;

    console.log(`📦 Batch Delete Log ke: ${backendUrl}`);

    // 4. Forward ke Backend
    const backendResponse = await fetch(backendUrl, {
      method: "POST", // Sesuaikan dengan method yang diterima Backend Go Anda (POST/DELETE)
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    // 5. Handle Response
    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error(
        `❌ Gagal Batch Delete (${backendResponse.status}):`,
        errorText
      );
      return NextResponse.json(
        { error: "Gagal menghapus batch log", details: errorText },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse
      .json()
      .catch(() => ({ message: "Batch delete success" }));
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 API Batch Delete Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
