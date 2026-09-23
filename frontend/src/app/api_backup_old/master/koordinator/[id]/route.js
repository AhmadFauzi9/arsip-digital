import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { enforceCsrf, requireAuth } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function PUT(req, ctx) {
  const csrf = enforceCsrf(req);
  if (csrf) return csrf;

  const auth = await requireAuth();
  if (!auth.ok) return auth.res;

  const { id } = ctx.params;
  const body = await req.text();
  const url = backendApi(`/master/koordinator/${id}`);

  const res = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${auth.token}`,
    },
    body,
    cache: "no-store",
  });

  const text = await res.text().catch(() => "");
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  return NextResponse.json(data, { status: res.status });
}

export async function DELETE(req, ctx) {
  const csrf = enforceCsrf(req);
  if (csrf) return csrf;

  const auth = await requireAuth();
  if (!auth.ok) return auth.res;

  const { id } = ctx.params;
  const url = backendApi(`/master/koordinator/${id}`);

  const res = await fetch(url, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${auth.token}`,
    },
    cache: "no-store",
  });

  const text = await res.text().catch(() => "");
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  return NextResponse.json(data, { status: res.status });
}
