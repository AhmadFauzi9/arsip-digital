// FILE: src/app/api/berkas_siswa/permanent-delete/[id]/[type]/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function DELETE(request, { params }) {
  try {
    const { id, type } = await params; // type = 'ijazah' atau 'kk'
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    console.log(
      `🔥 Menghapus FILE SAJA (${type}) untuk ID ${id} ke: ${backendApi}`
    );

    const backendResponse = await fetch(
      backendApi(`/berkas_siswa/permanent-delete/${id}/${type}`),
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      return NextResponse.json(
        { error: "Gagal menghapus file", details: errorText },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("Error Delete File:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}