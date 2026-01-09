// src/app/api/berkas_siswa/restore/batch/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function PUT(request) {
  try {
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;

    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;

    const body = await request.json().catch(() => ({}));
    const ids = Array.isArray(body?.ids) ? body.ids : [];

    if (!ids.length) {
      return NextResponse.json(
        { error: "ids tidak boleh kosong" },
        { status: 400 }
      );
    }

    const results = await Promise.allSettled(
      ids.map((id) =>
        fetch(backendApi(`/berkas_siswa/restore/${id}`), {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        })
      )
    );

    const failed = [];
    results.forEach((r, idx) => {
      if (r.status === "rejected") {
        failed.push({ id: ids[idx], error: r.reason?.message || "rejected" });
      } else if (!r.value.ok) {
        failed.push({ id: ids[idx], error: `HTTP ${r.value.status}` });
      }
    });

    if (failed.length) {
      return NextResponse.json(
        {
          error: "Sebagian data gagal dipulihkan",
          failed,
        },
        { status: 207 }
      );
    }

    return NextResponse.json(
      { message: "Sukses restore batch", restored: ids.length },
      { status: 200 }
    );
  } catch (err) {
    console.error("PUT /api/berkas_siswa/restore/batch error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
