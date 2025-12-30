// src/app/(dashboard)/berkas_siswa/page.jsx

import { cookies } from "next/headers";
import BerkasSiswaClientPage from "./BerkasSiswaClientPage";
import { api } from "@/utils/config";

async function getAllBerkasSiswa() {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get("token")?.value;

    const url = api(`/berkas_siswa/list`);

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
