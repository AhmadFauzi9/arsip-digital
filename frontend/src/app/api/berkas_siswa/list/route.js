// src/app/api/berkas_siswa/list/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function GET(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized: No token provided." },
        { status: 401 }
      );
    }

    const { searchParams } = request.nextUrl;
    const tingkat = searchParams.get("tingkat");

    // Sekarang kita bisa pakai backendApi() lagi dengan aman!
    let backendUrl = backendApi("/berkas_siswa/list");

    if (tingkat) {
      backendUrl += `?tingkat=${encodeURIComponent(tingkat)}`;
    }

    console.log("Fetching to Backend:", backendUrl);

    const backendResponse = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    const responseText = await backendResponse.text();

    let data;
    try {
      data = JSON.parse(responseText);
    } catch (jsonError) {
      console.error("❌ Gagal parsing JSON dari Backend:", jsonError);
      // Ini akan menampilkan error asli backend
      console.error("📩 Isi Response Mentah:", responseText);

      return NextResponse.json(
        {
          error: "Invalid JSON response from backend server",
          details: responseText,
        },
        { status: 502 } // Bad Gateway
      );
    }

    // Jika backend asli mengembalikan error (misal 400 atau 500)
    if (!backendResponse.ok) {
      console.error("⚠️ Backend Error:", data);
      return NextResponse.json(data, { status: backendResponse.status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 Critical Error in Next.js API Route:", error);
    return NextResponse.json(
      { error: "Internal Server Error", message: error.message },
      { status: 500 }
    );
  }
}
