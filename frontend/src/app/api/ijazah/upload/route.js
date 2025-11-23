// src/app/api/ijazah/upload/route.js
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

    // 2. Ambil FormData dari Frontend
    const formData = await request.formData();

    console.log(`🚀 Upload Ijazah Satuan ke: ${backendApi}`);

    // 4. Re-pack FormData untuk Backend
    const backendFormData = new FormData();
    for (const [key, value] of formData.entries()) {
      backendFormData.append(key, value);
    }

    // 5. Forward ke Backend
    const backendResponse = await fetch(backendApi(`/ijazah/upload`), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        // Content-Type otomatis dihandle oleh fetch saat ada FormData
      },
      body: backendFormData,
      cache: "no-store",
    });

    // 6. Handle Response
    const responseText = await backendResponse.text();

    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      // Jika backend return error string (bukan JSON)
      if (!backendResponse.ok) {
        return NextResponse.json(
          {
            error: "Terjadi kesalahan pada server backend.",
            details: responseText,
          },
          { status: backendResponse.status }
        );
      }
      // Jika sukses tapi bukan JSON (jarang terjadi untuk API JSON)
      data = { message: "Upload berhasil", details: responseText };
    }

    if (!backendResponse.ok) {
      console.error("❌ Backend Error:", data);
      return NextResponse.json(data, { status: backendResponse.status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 API Route Upload Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
