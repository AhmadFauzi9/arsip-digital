// src/app/api/ijazah/permanent-delete/[id]/route.js
import { NextResponse } from "next/server";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/ijazah/permanent_delete/${id}`;

    const res = await fetch(backendUrl, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Gagal hapus permanen" },
        { status: res.status }
      );
    }

    return NextResponse.json(
      { message: "Sukses dihapus permanen" },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}