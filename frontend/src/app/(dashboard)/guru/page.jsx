// frontend/src/app/(dashboard)/guru/page.jsx

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import Breadcrumb from "@/components/ui/Breadcrumb";

export const dynamic = "force-dynamic";

const GURU_ITEMS = [
  {
    slug: "data",
    label: "Data Guru",
    href: "/guru/data",
    icon: "/icons/add-profile-white.svg",
    // reuse class warna dari berkas_siswa agar kartu beda warna
    cardClass: "kelas_7",
  },
  {
    slug: "wali-kelas",
    label: "Wali Kelas",
    href: "/guru/wali-kelas",
    icon: "/icons/archive-white.svg",
    cardClass: "kelas_8",
  },
  {
    slug: "koordinator",
    label: "Koordinator",
    href: "/guru/koordinator",
    icon: "/icons/settings-white.svg",
    cardClass: "kelas_9",
  },
];

export default function GuruIndexPage() {
  return (
    <div className="container">
      <div className="card-header">
        <Icon src="/icons/teacher.svg" alt="Icon" className="icon-title" />
        <div className="title">
          <h1>Guru</h1>
          <Breadcrumb />
        </div>
      </div>

      {/* Reuse styling grid kartu dari berkas_siswa */}
      <div className="arsip-berkas-siswa-container">
        {GURU_ITEMS.map((item) => (
          <div key={item.slug} className="card arsip-berkas-siswa">
            <Link href={item.href}>
              <div
                className={`card-arsip-berkas-siswa ${item.cardClass || ""}`}
              >
                <div className="card-title">
                  <Icon src={item.icon} className="icon-card" alt="Icon" />
                </div>

                <div className="tahun">
                  <span>Menu</span>
                  {item.label}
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
    </div>
  );
}
