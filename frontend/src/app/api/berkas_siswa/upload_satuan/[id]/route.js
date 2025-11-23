// FILE: src/app/api/berkas_siswa/upload_satuan/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(request, { params }) {
  try {
    const { id } = await params;
    console.log(`🚀 [Upload] Memulai proses untuk ID: ${id}`);

    // 1. Ambil Token
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized: Token tidak ditemukan." },
        { status: 401 }
      );
    }

    // 2. Ambil FormData dari Frontend
    const formData = await request.formData();

    // 3. Siapkan FormData untuk Backend
    const backendFormData = new FormData();
    for (const [key, value] of formData.entries()) {
      backendFormData.append(key, value);
    }

    // 4. Tentukan URL Backend
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/berkas_siswa/upload_satuan/${id}`;

    console.log(`📡 Forwarding ke Backend: ${backendUrl}`);

    // 5. Kirim ke Backend
    // PENTING: Jangan set header 'Content-Type' manual! Biarkan fetch mengaturnya.
    const backendResponse = await fetch(backendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: backendFormData,
      cache: "no-store",
    });

    // 6. Baca Response
    const responseText = await backendResponse.text();

    // Handle jika Backend menolak token (401)
    if (backendResponse.status === 401) {
      console.error("❌ Backend menolak token (401).");
      return NextResponse.json(
        { error: "Sesi Backend Habis", details: responseText },
        { status: 401 }
      );
    }

    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      console.error("⚠️ Backend merespons bukan JSON:", responseText);
      // Tetap kembalikan 200 jika status OK, tapi bungkus text-nya
      if (backendResponse.ok) {
        return NextResponse.json(
          { message: "Upload Berhasil", details: responseText },
          { status: 200 }
        );
      }
      return NextResponse.json(
        { error: "Invalid JSON from Backend", details: responseText },
        { status: backendResponse.status || 500 }
      );
    }

    if (!backendResponse.ok) {
      console.error("❌ Backend Error:", data);
      return NextResponse.json(data, { status: backendResponse.status });
    }

    console.log("✅ Upload Berhasil, Job ID:", data.job_id);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 Next.js Internal Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error", message: error.message },
      { status: 500 }
    );
  }
}
