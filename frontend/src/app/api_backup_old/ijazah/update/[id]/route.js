// src/app/api/ijazah/update/[id]/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function PUT(request, { params }) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;

    // 1. Cek Token
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    console.log(`📝 Update Single ID ${id} ke: ${backendApi}`);

    // 2. Cek Tipe Konten (Apakah Multipart/File atau JSON?)
    const contentType = request.headers.get("content-type") || "";

    let backendResponse;

    if (contentType.includes("multipart/form-data")) {
      // === KASUS A: Edit Data + Ganti File (FormData) ===
      console.log("   👉 Mode: Multipart (Ada File)");

      const formData = await request.formData();

      // Re-pack FormData untuk Backend
      const backendFormData = new FormData();
      for (const [key, value] of formData.entries()) {
        backendFormData.append(key, value);
      }

      backendResponse = await fetch(backendApi(`/ijazah/update/${id}`), {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          // PENTING: Jangan set Content-Type manual untuk FormData, fetch akan handle boundary-nya
        },
        body: backendFormData,
        cache: "no-store",
      });
    } else {
      // === KASUS B: Edit Data Saja (JSON) ===
      console.log("   👉 Mode: JSON (Data Only)");

      const body = await request.json();

      backendResponse = await fetch(backendApi(`/ijazah/update/${id}`), {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      });
    }

    // 3. Handle Response Backend
    const responseText = await backendResponse.text();
    let data;

    try {
      data = JSON.parse(responseText);
    } catch (e) {
      // Jika backend return error string/html (bukan JSON)
      console.error("❌ Backend Error (Non-JSON):", responseText);
      return NextResponse.json(
        { error: "Gagal update data di server", details: responseText },
        { status: backendResponse.status || 500 }
      );
    }

    if (!backendResponse.ok) {
      console.error("⚠️ Backend Gagal:", data);
      // Teruskan status code asli (misal 400/409/500) agar frontend bisa handle error validasi
      return NextResponse.json(data, { status: backendResponse.status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 API Update Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}