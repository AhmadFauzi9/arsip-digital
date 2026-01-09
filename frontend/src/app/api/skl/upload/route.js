// src/app/api/skl/upload/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function POST(request) {
  try {
    // 1. Cek Token
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    // 2. Ambil FormData dari Frontend
    const formData = await request.formData();

    console.log(`🚀 Upload SKL Satuan ke: ${backendApi}`);

    // 4. Re-pack FormData untuk Backend
    const backendFormData = new FormData();
    for (const [key, value] of formData.entries()) {
      backendFormData.append(key, value);
    }

    // 5. Forward ke Backend
    const backendResponse = await fetch(backendApi(`/skl/upload`), {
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