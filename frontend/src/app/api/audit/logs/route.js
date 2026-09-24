// frontend/src/app/api/audit/logs/route.js
import { NextResponse } from "next/server";
import { requireAuth, requireRole } from "@/utils/serverAuth";

export async function GET(request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;

    const forbidden = requireRole(auth.role, ["superuser", "admin"]);
    if (forbidden) return forbidden;

    const { searchParams } = new URL(request.url);
    const queryString = searchParams.toString();

    const BACKEND_API_BASE =
      process.env.BACKEND_URL ||
      process.env.NEXT_PUBLIC_BACKEND_URL ||
      "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/audit/logs${queryString ? `?${queryString}` : ""}`;

    const res = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${auth.token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const txt = await res.text();
      return NextResponse.json({ error: txt }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Server Error" },
      { status: 500 }
    );
  }
}
