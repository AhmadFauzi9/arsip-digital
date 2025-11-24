// src/app/api/log_uploaded/log_ijazahs/delete/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendApi } from "@/utils/config";

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
