// FILE: src/app/api/berkas_siswa/permanent-delete/[id]/[type]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function DELETE(request, { params }) {
  try {
    const { id, type } = await params; // type = 'ijazah' atau 'kk'

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
