// frontend/src/app/(dashboard)/berkas_siswa/page.jsx

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import Breadcrumb from "@/components/ui/Breadcrumb";

export const dynamic = "force-dynamic";

const KELAS_ITEMS = [
  { slug: "kelas_7", label: "Kelas 7" },
  { slug: "kelas_8", label: "Kelas 8" },
  { slug: "kelas_9", label: "Kelas 9" },
];

export default function BerkasSiswaIndexPage() {
  return (
    <div className="container">
      <div className="card-header">
        <Icon
          src="/icons/white-archive-bookfile.svg"
          alt="Icon"
          className="icon-title"
        />
        <div className="title">
          <h1>Berkas Siswa</h1>
          <Breadcrumb />
        </div>
      </div>

      <div className="arsip-berkas-siswa-container">
        {KELAS_ITEMS.map((k) => {
          // LOGIKA PENENTUAN CLASS:
          // Kita buat object 'lookup' sederhana.
          // Kuncinya adalah k.slug, nilainya adalah class yang diinginkan.
          const classMapping = {
            kelas_7: "kelas_7",
            kelas_8: "kelas_8",
            kelas_9: "kelas_9",
          };

          // Ambil class yang sesuai, jika tidak ada (undefined), gunakan string kosong ""
          const additionalClass = classMapping[k.slug] || "";

          return (
            <div key={k.slug} className="card arsip-berkas-siswa">
              <Link href={`/berkas_siswa/${k.slug}`}>
                <div className={`card-arsip-berkas-siswa ${additionalClass}`}>
                  <div className="card-title">
                    <Icon
                      src="/icons/white-archive-bookfile.svg"
                      className="icon-card"
                      alt="Icon"
                    />
                  </div>

                  {/* pakai class "tahun" biar reuse styling kartu arsip */}
                  <div className="tahun">
                    <span>Berkas Siswa</span>
                    {k.label}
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
          );
        })}

        {/* opsional: shortcut ke Trash */}
        <div className="card arsip-berkas-siswa">
          <Link href="/berkas_siswa/trash_berkas_siswa">
            <div className="card-arsip-berkas-siswa">
              <div className="card-title">
                <Icon
                  src="/icons/white-archive-bookfile.svg"
                  className="icon-card"
                  alt="Icon"
                />
              </div>
              <div className="tahun">
                <span>Trash</span>
                Berkas Siswa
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

        {/* opsional: shortcut ke Arsip */}
        <div className="card arsip-berkas-siswa">
          <Link href="/berkas_siswa/arsip">
            <div className="card-arsip-berkas-siswa">
              <div className="card-title">
                <Icon
                  src="/icons/white-archive-bookfile.svg"
                  className="icon-card"
                  alt="Icon"
                />
              </div>
              <div className="tahun">
                <span>Arsip</span>
                Berkas Siswa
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
      </div>
    </div>
  );
}
