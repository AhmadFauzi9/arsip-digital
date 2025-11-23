// FILE: src/app/api/skl/update/[id]/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const BACKEND_API_BASE =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
    const backendUrl = `${BACKEND_API_BASE}/api/skl/update/${id}`;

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

      backendResponse = await fetch(backendUrl, {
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

      backendResponse = await fetch(backendUrl, {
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
