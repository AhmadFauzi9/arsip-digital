import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function POST(req) {
  try {
    const csrf = enforceCsrf(req);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;

    const body = await req.json().catch(() => ({}));
    const res = await fetch(backendApi("/berkas_siswa/rollover-tahun-ajaran"), {
      method: "POST",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok)
      return NextResponse.json(data || { error: `HTTP Error ${res.status}` }, {
        status: res.status,
      });
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Server error" },
      { status: 500 }
    );
  }
}