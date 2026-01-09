import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function GET(req) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;

    const { searchParams } = new URL(req.url);
    const tahunAjaran = searchParams.get("tahun_ajaran") || "";
    const kelas = searchParams.get("kelas") || "";
    const prefixKelas = searchParams.get("prefix_kelas") || "";

    const url = new URL(backendApi("/arsip_berkas_siswa/list"));
    if (tahunAjaran) url.searchParams.set("tahun_ajaran", tahunAjaran);
    if (kelas) url.searchParams.set("kelas", kelas);
    if (prefixKelas) url.searchParams.set("prefix_kelas", prefixKelas);

    const res = await fetch(url.toString(), {
      method: "GET",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return NextResponse.json(data || { error: `HTTP Error ${res.status}` }, {
        status: res.status,
      });
    }
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Server error" },
      { status: 500 }
    );
  }
}