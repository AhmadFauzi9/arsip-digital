// src/app/api/log_uploaded/log_ijazahs/delete/[id]/route.js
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
    console.log(`🗑️ Menghapus Log Ijazah ID ${id} ke: ${backendApi}`);

    const backendResponse = await fetch(
      backendApi(`/log_uploaded/log_batch_ijazahs/delete/${id}`),
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      return NextResponse.json(
        { error: "Gagal menghapus log", details: errorText },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse
      .json()
      .catch(() => ({ message: "Success" }));
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("🔥 API Delete Log Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}