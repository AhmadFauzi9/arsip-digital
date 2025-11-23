// src/app/(dashboard)/berkas_siswa/[tingkat]/page.jsx

import { cookies } from "next/headers";
import BerkasSiswaClientPage from "../BerkasSiswaClientPage";

const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8084";
const backendApi = (path) => `${BACKEND_API_BASE}/api${path}`;

async function getAllBerkasSiswa() {
  try {
    // PERBAIKAN: Tambahkan await di sini
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      console.error("Error getAllBerkasSiswa: No token found");
      return [];
    }

    const url = backendApi("/berkas_siswa/list");

    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!res.ok) {
      console.error("Failed to fetch list from backend:", res.status);
      const errorText = await res.text();
      console.error("Backend Error Response:", errorText);
      return [];
    }

    const data = await res.json();
    return Array.isArray(data) ? data : data.data ?? [];
  } catch (error) {
    console.error("Error getAllBerkasSiswa:", error);
    return [];
  }
}

export default async function BerkasSiswaDynamicPage({ params }) {
  const { tingkat } = await params;

  // Ambil semua data untuk menampilkan tab kelas
  const allData = await getAllBerkasSiswa();

  return (
    <BerkasSiswaClientPage
      initialAllData={allData}
      initialActiveTab={tingkat}
      tingkat={tingkat}
    />
  );
}
