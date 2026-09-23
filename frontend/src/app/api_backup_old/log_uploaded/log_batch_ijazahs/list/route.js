// src/app/api/log_uploaded/log_batch_ijazahs/list/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function GET(request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    const backendResponse = await fetch(
      backendApi(`/log_uploaded/log_batch_ijazahs/list`),
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error(
        `❌ Gagal Fetch Batch Log Ijazah (${backendResponse.status}):`,
        errorText
      );
      return NextResponse.json(
        { error: "Gagal mengambil data log", details: errorText },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 API Log List Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}