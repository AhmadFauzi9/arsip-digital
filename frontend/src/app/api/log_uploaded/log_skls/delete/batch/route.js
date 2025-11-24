// src/app/api/log_uploaded/log_skls/delete/batch/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function POST(request) {
  try {
    // 1. Cek Token
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json(); // { ids: [...] }
    console.log(`📦 Batch Delete Log ke: ${backendApi}`);

    // 4. Forward ke Backend
    const backendResponse = await fetch(
      backendApi(`/log_uploaded/log_skls/delete/batch`),
      {
        method: "POST", // Sesuaikan dengan method yang diterima Backend Go Anda (POST/DELETE)
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      }
    );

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
