import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function GET(req) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (!token)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
