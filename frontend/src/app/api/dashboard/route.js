// src/app/api/dashboard/route.js

import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";

export const dynamic = "force-dynamic";

async function forward(req) {
  try {
    const url = backendApi("/dashboard");

    const method = req.method || "GET";

    // Ambil token dari Cookie (ini yang paling aman & benar)
    const token = req.cookies.get("token")?.value;

    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        // Sisipkan token ke header Authorization agar Backend Go mau menerima request
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body:
        method !== "GET" && method !== "HEAD" ? await req.text() : undefined,
      cache: "no-store",
    });

    // Handle response text/json dengan aman
    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch (e) {
      data = { message: text }; // Fallback jika response bukan JSON
    }

    // Jika Backend Go menolak (misal 401 Unauthorized atau 500 Error)
    if (!response.ok) {
      const bodyForClient =
        typeof data === "object" && data !== null
          ? data
          : { error: String(data) || `HTTP ${response.status}` };

      // Jika error 401 (Token Expired), teruskan status 401 ke frontend
      // agar frontend tahu harus redirect ke login.
      return NextResponse.json(bodyForClient, { status: response.status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    console.error("Error in /api/dashboard proxy:", err);
    return NextResponse.json(
      { error: "Gagal koneksi ke backend", details: err.message },
      { status: 500 }
    );
  }
}

// Export method yang didukung
export async function GET(req) {
  return forward(req);
}
export async function POST(req) {
  return forward(req);
}
export async function PUT(req) {
  return forward(req);
}
export async function DELETE(req) {
  return forward(req);
}
