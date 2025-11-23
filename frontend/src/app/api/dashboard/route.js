// src/app/api/dashboard/route.js

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

async function forward(req) {
  try {
    const url = `${BACKEND_URL}/api/dashboard`;
    const method = req.method || "GET";

    // --- PERUBAHAN KRUSIAL ---
    // Baca token dari cookie, bukan dari Authorization header.
    // Browser akan otomatis mengirim cookie untuk request ke domain yang sama.
    const token = req.cookies.get("token")?.value;

    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        // Gunakan token dari cookie untuk membuat Authorization header baru
        // untuk dikirim ke backend eksternal Anda.
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body:
        method !== "GET" && method !== "HEAD" ? await req.text() : undefined,
      cache: "no-store",
    });

    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch (e) {
      data = text;
    }

    if (!response.ok) {
      const bodyForClient =
        typeof data === "object" && data !== null
          ? data
          : { error: String(data) || `HTTP ${response.status}` };
      return NextResponse.json(bodyForClient, { status: response.status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    console.error("Error in /api/dashboard proxy:", err);
    return NextResponse.json(
      { error: "Gagal koneksi ke backend" },
      { status: 500 }
    );
  }
}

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
