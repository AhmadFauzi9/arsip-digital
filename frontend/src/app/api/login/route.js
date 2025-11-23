// src/app/api/login/route.js

import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const body = await req.json();

    if (
      !body ||
      typeof body.name !== "string" ||
      typeof body.password !== "string"
    ) {
      return NextResponse.json(
        { error: "name dan password wajib diisi." },
        { status: 400 }
      );
    }

    const forwardBody = {
      name: body.name.trim().toLowerCase(),
      password: body.password,
    };

    // Teruskan request ke backend Anda
    // --- PERBAIKAN: Ganti string literal dengan fungsi backendApi() ---
    const backendResponse = await fetch(backendApi("/login"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      cache: "no-store",
      body: JSON.stringify(forwardBody),
    });

    // Cek apakah response berupa JSON sebelum mencoba parsing
    const contentType = backendResponse.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      const textResponse = await backendResponse.text();
      console.error("Backend login returned non-JSON:", textResponse);
      return NextResponse.json(
        {
          error: "Gagal koneksi atau response backend tidak valid (Non-JSON).",
        },
        { status: 502 } // Bad Gateway
      );
    }

    const result = await backendResponse.json();

    // Jika backend mengembalikan error, teruskan error tersebut ke client
    if (!backendResponse.ok) {
      return NextResponse.json(result, { status: backendResponse.status });
    }

    const { token, role, ...userData } = result;

    // Validasi: Pastikan backend benar-benar mengembalikan token
    if (!token) {
      return NextResponse.json(
        {
          error:
            "Terjadi kesalahan: Backend tidak mengembalikan token autentikasi.",
        },
        { status: 500 }
      );
    }

    // Buat response yang akan dikirim ke browser/client
    const response = NextResponse.json(
      {
        message: "Login berhasil",
        user: userData,
      },
      { status: 200 }
    );

    // Set token ke dalam HTTP-only Cookie
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 hari
      path: "/",
    });

    // (Opsional) Jika role ada, simpan juga ke cookie
    if (role) {
      response.cookies.set("role", role, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      });
    }

    // Kirim response yang sudah disisipi cookie ke client
    return response;
  } catch (err) {
    console.error("Error in /api/login:", err);
    // Tambahkan error.message agar lebih jelas di log
    return NextResponse.json(
      {
        error: "Gagal memproses login di server Next.js",
        message: err.message,
      },
      { status: 500 }
    );
  }
}
