// FILE: frontend/src/app/api/berkas_siswa/delete-by-tingkat/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function DELETE(request) {
  try {
    // CSRF (konsisten dengan route lain)
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    // Auth
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;

    // Role guard (opsional tapi bagus)
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;

    // Query params
    const { searchParams } = new URL(request.url);
    const tingkatQuery = (searchParams.get("tingkat") || "").toString().trim();
    const kelasQuery = (searchParams.get("kelas") || "").toString().trim();

    // JSON body (kalau ada)
    let body = {};
    try {
      body = await request.json();
    } catch (_) {
      body = {};
    }

    // Kelas: prioritas body.kelas -> body.Kelas -> query.kelas -> query.tingkat (legacy)
    const kelas = (
      body?.kelas ||
      body?.Kelas ||
      kelasQuery ||
      tingkatQuery ||
      ""
    )
      .toString()
      .trim();

    // Tingkat: prioritas body.tingkat -> body.Tingkat -> query.tingkat -> derive dari kelas
    const tingkatDerived = (() => {
      const s = String(kelas || "").trim();
      if (!s) return "";
      // contoh: "7-A" / "7-1" / "8-B" -> "7" / "8"
      const first = s.split("-")[0];
      return (first || "").trim();
    })();

    const tingkat = (
      body?.tingkat ||
      body?.Tingkat ||
      tingkatQuery ||
      tingkatDerived ||
      ""
    )
      .toString()
      .trim();

    const tahunAjaran = (body?.tahun_ajaran || body?.TahunAjaran || "")
      .toString()
      .trim();

    if (!kelas) {
      return NextResponse.json(
        { error: "Parameter 'kelas' wajib diisi" },
        { status: 400 }
      );
    }

    if (!tingkat) {
      return NextResponse.json(
        { error: "Parameter 'tingkat' wajib diisi" },
        { status: 400 }
      );
    }

    // (Opsional tapi recommended) validasi konsistensi tingkat vs kelas
    // kalau kelas "7-A" tapi tingkat "8" -> tolak
    if (tingkatDerived && tingkat !== tingkatDerived) {
      return NextResponse.json(
        {
          error: "Nilai 'tingkat' tidak sesuai dengan 'kelas'",
          detail: { tingkat, kelas, tingkat_dari_kelas: tingkatDerived },
        },
        { status: 400 }
      );
    }

    // Backend route (sesuai comment kamu): /berkas_siswa/delete-by-class
    const url = backendApi("/berkas_siswa/delete-by-class");

    const payload = { tingkat, kelas };
    if (tahunAjaran) payload.tahun_ajaran = tahunAjaran;

    const res = await fetch(url, {
      method: "DELETE",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      return NextResponse.json(data || { error: `HTTP Error ${res.status}` }, {
        status: res.status,
      });
    }

    return NextResponse.json(data || { message: "OK" }, { status: 200 });
  } catch (err) {
    console.error("DELETE /api/berkas_siswa/delete-by-tingkat error:", err);
    return NextResponse.json(
      { error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
