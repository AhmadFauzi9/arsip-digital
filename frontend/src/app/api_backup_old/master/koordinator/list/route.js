import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.res;

  const { search } = new URL(req.url);
  const url = backendApi(`/koordinator/list${search || ""}`);

  const res = await fetch(url, {
    method: "GET",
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
