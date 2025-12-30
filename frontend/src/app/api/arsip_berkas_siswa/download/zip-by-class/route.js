// FILE: frontend/src/app/api/arsip_berkas_siswa/download/zip-by-class/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function POST(req) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));

    const res = await fetch(
      backendApi("/arsip_berkas_siswa/download/zip-by-class"),
      {
        method: "POST",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );

    const contentType = res.headers.get("content-type") || "";

    // kalau backend balikin JSON error
    if (!res.ok && contentType.includes("application/json")) {
      const errData = await res.json().catch(() => null);
      return NextResponse.json(
        errData || { error: `HTTP Error ${res.status}` },
        { status: res.status }
      );
    }

    // kalau backend balikin zip/binary
    const buf = await res.arrayBuffer();
    const headers = new Headers();
    const cd = res.headers.get("content-disposition");
    if (cd) headers.set("Content-Disposition", cd);
    headers.set("Content-Type", contentType || "application/zip");

    return new NextResponse(buf, { status: res.status, headers });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Server error" },
      { status: 500 }
    );
  }
}
