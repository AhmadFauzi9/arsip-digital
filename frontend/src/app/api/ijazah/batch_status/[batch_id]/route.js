// src/app/api/ijazah/batch_status/[batch_id]/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth } from "@/utils/serverAuth";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    const { batch_id } = await params;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token } = auth;

    const res = await fetch(backendApi(`/ijazah/batch_status/${batch_id}`), {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      return NextResponse.json(data || { error: `HTTP Error ${res.status}` }, {
        status: res.status,
      });
    }

    return NextResponse.json(data ?? {}, { status: 200 });
  } catch (error) {
    console.error("Error fetching ijazah batch status:", error);
    return NextResponse.json(
      { error: "Gagal mengambil status batch dari server" },
      { status: 500 }
    );
  }
}
