import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { enforceCsrf, requireAuth } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const csrf = enforceCsrf(req);
  if (csrf) return csrf;

  const auth = await requireAuth();
  if (!auth.ok) return auth.res;

  const body = await req.text();
  const url = backendApi("/koordinator/create");

  const res = await fetch(url, {
    method: "POST",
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
