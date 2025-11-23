// src/app/api/ijazah/batch_status/[batch_id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function GET(request, { params }) {
  const { batch_id } = params;

  // 1. Ambil token (sesuaikan nama cookie token Anda, misal 'token' atau 'auth_token')
  const cookieStore = cookies();
  const token = cookieStore.get("token")?.value;

  try {
    // 2. Teruskan request ke Backend Go
    const res = await fetch(backendApi(`/ijazah/batch_status/${batch_id}`), {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Sertakan token jika backend membutuhkannya (opsional untuk status cek, tapi disarankan)
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      cache: "no-store", // Penting agar tidak di-cache oleh Next.js
    });

    // 3. Ambil respon dari Go
    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(data, { status: res.status });
    }

    // 4. Kembalikan ke Frontend
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching batch status:", error);
    return NextResponse.json(
      { error: "Gagal mengambil status batch dari server" },
      { status: 500 }
    );
  }
}
