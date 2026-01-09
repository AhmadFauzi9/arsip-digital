// src/app/api/berkas_siswa/permanent-delete/[id]/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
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

    const res = await fetch(backendApi(`/berkas_siswa/permanent-delete/${id}`), {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error || "Gagal hapus permanen berkas siswa" },
        { status: res.status }
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    console.error("DELETE /api/berkas_siswa/permanent-delete/[id] error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
