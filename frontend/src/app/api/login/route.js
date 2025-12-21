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

    // Teruskan request ke backend
    const backendResponse = await fetch(backendApi("/login"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      cache: "no-store",
      body: JSON.stringify(forwardBody),
    });

    // Cek konten non-JSON
    const contentType = backendResponse.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      return NextResponse.json(
        { error: "Backend error: Response bukan JSON." },
        { status: 502 }
      );
    }

    const result = await backendResponse.json();

    if (!backendResponse.ok) {
      return NextResponse.json(result, { status: backendResponse.status });
    }

    // --- PERBAIKAN LOGIKA EKSTRAKSI ---
    // Backend Go mengirim: { token: "...", user: { role: "...", ... } }
    const { token, user } = result;

    // Ambil role dari DALAM objek user
    const role = user?.role;

    if (!token) {
      return NextResponse.json(
        { error: "Backend tidak mengembalikan token." },
        { status: 500 }
      );
    }

    // Buat response JSON untuk Client
    // Kita kirimkan objek 'user' apa adanya agar strukturnya { user: { role: ... } } di frontend
    const response = NextResponse.json(
      {
        message: "Login berhasil",
        user: user, // Pastikan ini mengirim objek user yang berisi role
      },
      { status: 200 }
    );

    // 1. Set Token Cookie (HTTP Only - Aman)
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 hari
      path: "/",
    });

    // 2. Set Role Cookie (HTTP Only - Opsional untuk Middleware)
    if (role) {
      response.cookies.set("role", role, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      });
    }

    return response;
  } catch (err) {
    console.error("Error in /api/login:", err);
    return NextResponse.json(
      {
        error: "Gagal memproses login di server Next.js",
        message: err.message,
      },
      { status: 500 }
    );
  }
}
