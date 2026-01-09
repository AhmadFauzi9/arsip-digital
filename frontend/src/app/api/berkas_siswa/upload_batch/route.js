// src/app/api/berkas_siswa/upload_batch/route.js
import { NextResponse } from "next/server";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";
export async function POST(request) {
  try {
    // PERBAIKAN: Tambahkan await
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    // Ambil FormData dari request
    const formData = await request.formData();

    // PERBAIKAN: Buat URL backend langsung di sini, jangan panggil fungsi klien
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/berkas_siswa/upload_batch`;

    // Log untuk debugging
    console.log("FormData received:");
    for (const [key, value] of formData.entries()) {
      if (value instanceof File) {
        console.log(`${key}:`, value.name, value.type, value.size);
      } else {
        console.log(`${key}:`, value);
      }
    }
    console.log("Sending request to:", backendUrl);

    // Buat FormData baru untuk dikirim ke backend
    const backendFormData = new FormData();

    // Salin semua data dari FormData asli ke FormData baru
    for (const [key, value] of formData.entries()) {
      backendFormData.append(key, value);
    }

    // Kirim request ke backend
    const backendResponse = await fetch(backendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: backendFormData,
      cache: "no-store",
    });

    const data = await backendResponse.json();

    console.log("Backend status:", backendResponse.status);
    console.log("Backend data:", data);

    return NextResponse.json(data, { status: backendResponse.status });
  } catch (error) {
    console.error("Error in upload batch API route:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}