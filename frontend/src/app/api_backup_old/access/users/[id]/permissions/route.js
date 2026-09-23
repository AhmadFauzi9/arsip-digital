// FILE: frontend/src/app/api/access/users/[id]/permissions/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, enforceCsrf } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  const csrf = enforceCsrf(request);
  if (csrf) return csrf;

  const auth = await requireAuth();
  if (!auth.ok) return auth.res;

  const { token } = auth;
  const id = params?.id;

  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.permissions)) {
    return NextResponse.json(
      { error: "permissions harus array" },
      { status: 400 }
    );
  }

  const backendResponse = await fetch(
    backendApi(`/access/users/${id}/permissions`),
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    }
  );

  const data = await backendResponse.json().catch(() => ({}));

  if (!backendResponse.ok) {
    return NextResponse.json(
      { error: data?.error || "Gagal update permissions" },
      { status: backendResponse.status }
    );
  }

  return NextResponse.json(data, { status: 200 });
}
