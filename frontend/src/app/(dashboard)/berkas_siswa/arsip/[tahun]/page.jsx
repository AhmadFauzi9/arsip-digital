// frontend/src/app/(dashboard)/berkas_siswa/arsip/[tahun]/page.jsx

import BerkasSiswaClientPage from "../../BerkasSiswaClientPage";
import { cookies, headers } from "next/headers";

export const dynamic = "force-dynamic";

async function getBaseUrlFromRequest() {
  const h = await headers();

  // optional: kalau nanti mau pakai env, bisa tambah di sini
  // const envBase = process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_URL;
  // if (envBase) return envBase.replace(/\/$/, "");

  const proto = h.get("x-forwarded-proto") || "http";
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  return `${proto}://${host}`;
}

async function getArsipByTahunAjaran(tahun) {
  try {
    const cookieStore = await cookies();
    const baseUrl = await getBaseUrlFromRequest();

    const url = `${baseUrl}/api/arsip_berkas_siswa/list?tahun_ajaran=${encodeURIComponent(
      tahun
    )}`;

    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
      headers: {
        cookie: cookieStore.toString(),
      },
    });

    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : data?.data ?? [];
  } catch (e) {
    console.error("Error getArsipByTahunAjaran:", e);
    return [];
  }
}

export default async function ArsipBerkasSiswaTahunPage({ params }) {
  // Next 15+: params harus di-await
  const { tahun: tahunRaw } = await params;

  const tahun = decodeURIComponent(tahunRaw);
  const allData = await getArsipByTahunAjaran(tahun);

  return (
    <BerkasSiswaClientPage
      tingkat="Siswa"
      initialAllData={allData}
      initialActiveTab="kelas_9"
      titlePrefix="Arsip Berkas"
      readOnly={true}
      apiBase="arsip_berkas_siswa"
      tahunAjaran={tahun}
    />
  );
}
