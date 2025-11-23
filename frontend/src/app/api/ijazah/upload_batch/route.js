// src/app/api/ijazah/upload_batch/route.js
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

    // 2. Ambil FormData dari Frontend
    const formData = await request.formData();

    // 3. Setup URL Backend
    // Endpoint Backend: POST /api/ijazah/upload_batch
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/ijazah/upload_batch`;

    console.log(`📦 Upload Batch ke: ${backendUrl}`);

    // 4. Re-pack FormData
    const backendFormData = new FormData();
    // Frontend mengirim 'data_excel' dan 'zip_file'
    for (const [key, value] of formData.entries()) {
      backendFormData.append(key, value);
    }

    // 5. Forward ke Backend
    const backendResponse = await fetch(backendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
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
      console.error("❌ Backend Non-JSON Response:", responseText);
      return NextResponse.json(
        { error: "Respon server tidak valid", details: responseText },
        { status: backendResponse.status || 500 }
      );
    }

    if (!backendResponse.ok) {
      console.error("⚠️ Backend Error:", data);
      return NextResponse.json(data, { status: backendResponse.status });
    }

    // Mengembalikan JSON sukses (biasanya berisi array 'sukses' dan 'gagal')
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 API Route Batch Upload Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
