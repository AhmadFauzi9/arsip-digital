// src/app/api/register/route.js

import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";

export async function POST(req) {
  try {
    const body = await req.json();

    // Validasi sederhana di sisi server Next.js
    if (!body.name || !body.password || !body.role) {
      return NextResponse.json(
        { error: "Nama, Password, dan Role wajib diisi." },
        { status: 400 }
      );
    }

    // Teruskan data ke Backend Go
    // Backend Go mengharapkan JSON: { name, email, password, role }
    const backendResponse = await fetch(backendApi("/register"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });

    const result = await backendResponse.json();

    if (!backendResponse.ok) {
      return NextResponse.json(result, { status: backendResponse.status });
    }

    return NextResponse.json(
      { message: "Registrasi berhasil", data: result },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error in /api/register:", err);
    return NextResponse.json(
      { error: "Gagal memproses registrasi di server Next.js" },
      { status: 500 }
    );
  }
}
