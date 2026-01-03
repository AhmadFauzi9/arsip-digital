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
    const url = backendApi("/arsip_berkas_siswa/download/zip-by-class");

    const res = await fetch(url, {
      method: "POST",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const buf = await res.arrayBuffer();

    return new NextResponse(buf, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") || "application/zip",
        "Content-Disposition":
          res.headers.get("Content-Disposition") ||
          "attachment; filename=download.zip",
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Server error" },
      { status: 500 }
    );
  }
}
