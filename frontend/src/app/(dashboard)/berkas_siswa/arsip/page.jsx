// frontend/src/app/(dashboard)/berkas_siswa/arsip/page.jsx

import Link from "next/link";
import { cookies, headers } from "next/headers";
import Icon from "@/components/ui/Icon";
import Breadcrumb from "@/components/ui/Breadcrumb";

export const dynamic = "force-dynamic";

async function getBaseUrlFromRequest() {
  const h = await headers();

  // Support reverse proxy / production
  const proto = h.get("x-forwarded-proto") || "http";
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";

  return `${proto}://${host}`;
}

async function getAllArsipBerkasSiswa() {
  try {
    const cookieStore = await cookies();
    const baseUrl = await getBaseUrlFromRequest();

    const res = await fetch(`${baseUrl}/api/arsip_berkas_siswa/list`, {
      method: "GET",
      cache: "no-store",
      headers: {
        // forward cookie user supaya API route bisa baca token
        cookie: cookieStore.toString(),
      },
    });

    if (!res.ok) return [];

    const data = await res.json();
    return Array.isArray(data) ? data : data?.data ?? [];
  } catch (e) {
    console.error("Error getAllArsipBerkasSiswa:", e);
    return [];
  }
}

export default async function ArsipBerkasSiswaIndexPage() {
  const all = await getAllArsipBerkasSiswa();

  const tahunSet = new Set();
  for (const r of all) {
    const ta = r.tahun_ajaran || r.TahunAjaran;
    if (ta) tahunSet.add(ta);
  }

  const tahunList = Array.from(tahunSet).sort().reverse();

  return (
    <div className="container">
      <div className="card-header">
        <Icon
          src="/icons/white-archive-bookfile.svg"
          alt="Icon"
          className="icon-title"
        />
        <div className="title">
          <h1>Arsip Berkas Siswa</h1>
          <Breadcrumb />
        </div>
      </div>

      {tahunList.length === 0 ? (
        <p>Tidak ada data arsip.</p>
      ) : (
        <div className="arsip-berkas-siswa-container">
          {tahunList.map((ta) => (
            <div key={ta} className="card arsip-berkas-siswa">
              <Link
                key={ta}
                href={`/berkas_siswa/arsip/${encodeURIComponent(ta)}`}
              >
                <div className="card-arsip-berkas-siswa">
                  <div className="card-title">
                    <Icon
                      src="/icons/white-archive-bookfile.svg"
                      className="icon-card"
                      alt="Icon"
                    />
                  </div>
                  <div key={ta} className="tahun">
                    <span>Tahun Pelajaran</span>
                    {ta}
                  </div>
                  <div className="decoration">
                    <span className="right-arrow">➜</span>
                    <img
                      src="/illustrations/realistic-books-illustration.png"
                      alt=""
                    />
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
