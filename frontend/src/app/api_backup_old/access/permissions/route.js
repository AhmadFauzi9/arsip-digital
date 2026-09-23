// FILE: frontend/src/app/api/access/permissions/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.res;

  const { token } = auth;

  const backendResponse = await fetch(backendApi("/access/permissions"), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  const data = await backendResponse.json().catch(() => []);

  if (!backendResponse.ok) {
    return NextResponse.json(
      { error: data?.error || "Gagal mengambil permissions" },
      { status: backendResponse.status }
    );
  }

  return NextResponse.json(data, { status: 200 });
}
