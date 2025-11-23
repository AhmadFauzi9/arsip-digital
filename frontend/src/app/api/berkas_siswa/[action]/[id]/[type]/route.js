// src/app/api/berkas_siswa/[action]/[id]/[type]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

// Menangani GET request untuk /download/... dan /view/...
export async function GET(request, { params }) {
  try {
    const { action, id, type } = await params; // action: 'download'/'view', type: 'ijazah'/'kk'

    // 1. Cek Token
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Tentukan Endpoint Backend Go
    // Backend Go: /download/:id/:file_type
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/berkas_siswa/download/${id}/${type}`;

    console.log(`📡 Forwarding ${action} ${type} ke: ${backendUrl}`);

    // 3. Fetch ke Backend Go
    const backendResponse = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error(`❌ Backend Error (${backendResponse.status}):`, errorText);
      return NextResponse.json(
        { error: "Gagal mengambil file dari backend", details: errorText },
        { status: backendResponse.status }
      );
    }

    // 4. Ambil Blob/Stream dari Backend
    const fileBuffer = await backendResponse.arrayBuffer();
    const headers = new Headers();

    // Set Content-Type (asumsi PDF, tapi backend Go kirim header yang benar)
    headers.set(
      "Content-Type",
      backendResponse.headers.get("Content-Type") || "application/pdf"
    );
    headers.set(
      "Content-Length",
      backendResponse.headers.get("Content-Length")
    );

    // 5. Atur Content-Disposition berdasarkan Action
    // Backend Go selalu kirim 'attachment'. Kita override jika action == 'view'
    const originalDisposition =
      backendResponse.headers.get("Content-Disposition") || "";

    if (action === "view") {
      // Ubah attachment menjadi inline agar browser mencoba membukanya (preview)
      const inlineDisposition = originalDisposition.replace(
        "attachment",
        "inline"
      );
      headers.set("Content-Disposition", inlineDisposition);
    } else {
      headers.set("Content-Disposition", originalDisposition);
    }

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: headers,
    });
  } catch (error) {
    console.error("🔥 Proxy Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
