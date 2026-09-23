// FILE: src/app/api/skl/update/[id]/route.js
import { NextResponse } from "next/server";
import { backendApi } from "@/utils/config";
import { requireAuth, requireRole, enforceCsrf } from "@/utils/serverAuth";

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const csrf = enforceCsrf(request);
    if (csrf) return csrf;

    const auth = await requireAuth();
    if (!auth.ok) return auth.res;
    const { token, role } = auth;
    const forbidden = requireRole(role, ["admin", "superuser"]);
    if (forbidden) return forbidden;
    // Cek Content-Type request untuk menentukan cara forward
    const contentType = request.headers.get("content-type") || "";

    let backendResponse;

    if (contentType.includes("multipart/form-data")) {
      // === UPDATE DENGAN FILE (FormData) ===
      const formData = await request.formData();
      const backendFormData = new FormData();

      // Copy semua field ke FormData baru
      for (const [key, value] of formData.entries()) {
        backendFormData.append(key, value);
      }

      backendResponse = await fetch(backendApi(`/skl/update/${id}`), {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          // Jangan set Content-Type, biar fetch yang handle boundary
        },
        body: backendFormData,
        cache: "no-store",
      });
    } else {
      // === UPDATE DATA SAJA (JSON) ===
      const jsonData = await request.json();

      backendResponse = await fetch(backendApi(`/skl/update/${id}`), {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(jsonData),
        cache: "no-store",
      });
    }

    // Handle Response
    const responseText = await backendResponse.text();
    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      // Jika backend return text plain error
      data = { message: responseText };
    }

    if (!backendResponse.ok) {
      return NextResponse.json(data, { status: backendResponse.status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("API Route Update SKL Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}