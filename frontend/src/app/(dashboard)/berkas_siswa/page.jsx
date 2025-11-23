// src/app/(dashboard)/berkas_siswa/page.jsx

import { cookies } from "next/headers";
import BerkasSiswaClientPage from "./BerkasSiswaClientPage";

async function getAllBerkasSiswa() {
  try {
    const cookieStore = cookies(); // FIX
    const token = cookieStore.get("token")?.value;

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const url = `${baseUrl}/api/berkas_siswa/list`;

    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
    });

    if (!res.ok) {
      console.error("Failed to fetch list:", res.status);
      return [];
    }

    const data = await res.json();
    return Array.isArray(data) ? data : data.data ?? [];
  } catch (error) {
    console.error("Error getAllBerkasSiswa:", error);
    return [];
  }
}

export default async function BerkasSiswaPage() {
  const allData = await getAllBerkasSiswa();
  return <BerkasSiswaClientPage initialAllData={allData} />;
}
