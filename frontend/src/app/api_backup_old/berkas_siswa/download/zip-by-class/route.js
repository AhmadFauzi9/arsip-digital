// FILE: src/app/api/berkas_siswa/download/zip-by-class/route.js
import { NextResponse } from "next/server";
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
    // 2. Ambil Data Body (Nama Kelas) dari Frontend
    const body = await request.json();
    const { kelas } = body;

    if (!kelas) {
      return NextResponse.json({ error: "Kelas wajib diisi" }, { status: 400 });
    }

    // 3. Setup URL Backend
    // Backend Path: POST /api/berkas_siswa/download/zip-by-class
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/berkas_siswa/download/zip-by-class`;

    console.log(`📚 Request ZIP untuk kelas: ${kelas} ke ${backendUrl}`);

    // 4. Forward Request ke Backend
    const backendResponse = await fetch(backendUrl, {
      method: "POST", // Backend Go Anda menggunakan POST
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ kelas }), // Kirim payload {"kelas": "..."}
      cache: "no-store",
    });

    // 5. Handle Error dari Backend
    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error(
        `❌ Gagal Download ZIP (${backendResponse.status}):`,
        errorText
      );
      return NextResponse.json(
        { error: "Gagal mengunduh ZIP dari server", details: errorText },
        { status: backendResponse.status }
      );
    }

    // 6. Stream Response Balik ke Browser
    // Kita ambil header Content-Disposition dari backend agar nama file-nya benar
    const headers = new Headers();
    headers.set("Content-Type", "application/zip");

    const disposition = backendResponse.headers.get("Content-Disposition");
    if (disposition) {
      headers.set("Content-Disposition", disposition);
    } else {
      // Fallback nama file jika backend lupa kirim header
      const cleanName = kelas.replace(/[^a-zA-Z0-9]/g, "_");
      headers.set(
        "Content-Disposition",
        `attachment; filename="Berkas_Siswa_${cleanName}.zip"`
      );
    }

    // Ambil binary data sebagai ArrayBuffer / Blob
    const fileBuffer = await backendResponse.arrayBuffer();

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: headers,
    });
  } catch (error) {
    console.error("API Route ZIP Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}