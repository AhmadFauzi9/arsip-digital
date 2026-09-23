// src/app/api/berkas_siswa/upload_satuan/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

// Izinkan durasi eksekusi lebih lama di Vercel/Next.js (jika deploy serverless)
export const maxDuration = 300; // 5 menit
export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    const formData = await request.formData();
    console.log(
      `🚀 [Next.js] Mulai Upload Metadata Berkas Siswa ke Backend...`
    );

    // Setup Timeout Manual (misal 10 menit / 600 detik)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600000);

    try {
      const backendResponse = await fetch(
        backendApi(`/berkas_siswa/upload_satuan`),
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          body: formData,
          cache: "no-store",
          // PENTING UNTUK FILE UPLOAD:
          duplex: "half",
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId); // Hapus timer jika selesai sebelum timeout

      const responseText = await backendResponse.text();
      let data;

      try {
        data = JSON.parse(responseText);
      } catch (e) {
        console.error("❌ Backend Raw Response:", responseText);
        return NextResponse.json(
          { error: "Respon backend tidak valid", details: responseText },
          { status: backendResponse.status || 500 }
        );
      }

      if (!backendResponse.ok) {
        console.error("❌ Backend Error:", data);
        return NextResponse.json(data, { status: backendResponse.status });
      }

      console.log("✅ [Next.js] Upload Berhasil");
      return NextResponse.json(data, { status: 200 });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      if (fetchError.name === "AbortError") {
        return NextResponse.json(
          {
            error: "Request Timeout: Backend terlalu lama merespon (>10 menit)",
          },
          { status: 504 }
        );
      }
      throw fetchError;
    }
  } catch (error) {
    console.error("🔥 API Route Upload Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}