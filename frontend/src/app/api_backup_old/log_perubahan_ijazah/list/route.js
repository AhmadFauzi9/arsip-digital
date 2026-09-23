// src/app/api/log_perubahan_ijazah/list/route.js
import { NextResponse } from "next/server";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";
export async function GET(request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    // Arahkan ke Backend Go Anda (Ganti URL backend sesuai endpoint asli Anda)
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/log_perubahan_ijazah/list`; // Sesuaikan dengan route Go Anda

    const backendResponse = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    if (!backendResponse.ok) {
      return NextResponse.json(
        { error: "Gagal mengambil data dari backend" },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}