// FILE: src/app/api/berkas_siswa/status/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET(request, { params }) {
  try {
    const { id } = await params; // id di sini adalah job_id dari backend

    // 1. Cek Token
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Panggil Backend Status API
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/berkas_siswa/status/${id}`;

    const backendResponse = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (backendResponse.status === 404) {
      // Job belum siap atau tidak ditemukan
      return NextResponse.json({ status: "pending" }, { status: 200 });
    }

    const data = await backendResponse.json();
    return NextResponse.json(data, { status: backendResponse.status });
  } catch (error) {
    console.error("Status Check Error:", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}
