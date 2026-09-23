import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function GET(_req, { params }) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;

    const { action, id, type } = await params;
    const url = backendApi(`/arsip_berkas_siswa/download/${id}/${type}`);

    const backendRes = await fetch(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!backendRes.ok) {
      const errorData = await backendRes.json().catch(() => null);
      return NextResponse.json(
        errorData || { error: `HTTP Error ${backendRes.status}` },
        { status: backendRes.status }
      );
    }

    const blob = await backendRes.blob();
    const headers = new Headers();
    headers.set(
      "Content-Type",
      backendRes.headers.get("Content-Type") || "application/pdf"
    );

    let disposition =
      backendRes.headers.get("Content-Disposition") ||
      `attachment; filename="berkas_${id}.pdf"`;

    if (action === "view")
      disposition = disposition.replace("attachment", "inline");
    headers.set("Content-Disposition", disposition);

    return new NextResponse(blob, { status: 200, headers });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Server error" },
      { status: 500 }
    );
  }
}