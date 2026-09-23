// FILE: frontend/src/app/api/access/bootstrap/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, enforceCsrf } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const csrf = enforceCsrf(request);
  if (csrf) return csrf;

  const auth = await requireAuth();
  if (!auth.ok) return auth.res;

  const { token } = auth;

  const backendResponse = await fetch(backendApi("/access/bootstrap"), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({}),
    cache: "no-store",
  });

  const data = await backendResponse.json().catch(() => ({}));

  if (!backendResponse.ok) {
    return NextResponse.json(
      { error: data?.error || "Bootstrap gagal" },
      { status: backendResponse.status }
    );
  }

  return NextResponse.json(data, { status: 200 });
}
