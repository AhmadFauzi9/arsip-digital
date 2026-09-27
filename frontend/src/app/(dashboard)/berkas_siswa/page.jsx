// frontend/src/app/(dashboard)/berkas_siswa/page.jsx

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import Breadcrumb from "@/components/ui/Breadcrumb";

export const dynamic = "force-dynamic";

const KELAS_ITEMS = [
  { slug: "kelas_7", label: "Kelas 7", grad: "grad-emerald" },
  { slug: "kelas_8", label: "Kelas 8", grad: "grad-blue-card" },
  { slug: "kelas_9", label: "Kelas 9", grad: "grad-purple" },
];

export default function BerkasSiswaIndexPage() {
  return (
    <div className="w-full space-y-6">
      {/* HEADER */}
      <div className="glass-card bg-white/85 backdrop-blur-xl rounded-2xl p-5 md:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.06)] border border-white/60 mb-2 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Icon
              src="/icons/white-archive-bookfile.svg"
              alt="Icon"
              className="w-5 h-5 text-white"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Berkas Siswa</h1>
            <Breadcrumb />
          </div>
        </div>
      </div>

      {/* GRID CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-7">
        {KELAS_ITEMS.map((k) => (
          <Link
            key={k.slug}
            href={`/berkas_siswa/${k.slug}`}
            className={`glass-card ${k.grad} text-white rounded-2xl p-6 min-h-[170px] relative overflow-hidden hover:-translate-y-2 hover:shadow-2xl transition-all duration-300 block group`}
          >
            {/* Pattern blob glow */}
            <div className="absolute -right-6 -bottom-6 w-36 h-36 rounded-full bg-white/10 blur-2xl pointer-events-none" />

            {/* Background book illustration / icon */}
            <div className="absolute right-4 top-4 opacity-20 pointer-events-none group-hover:scale-110 group-hover:opacity-30 transition-all duration-300">
              <Icon
                src="/icons/white-archive-bookfile.svg"
                className="w-20 h-20 text-white"
                alt=""
              />
            </div>

            <div className="relative z-10 flex flex-col justify-between h-full space-y-8">
              <div>
                <span className="text-xs font-bold tracking-[0.2em] uppercase opacity-80 block mb-1">
                  BERKAS SISWA
                </span>
                <h2 className="text-3xl font-black text-white tracking-tight">
                  {k.label}
                </h2>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-semibold text-white/80">
                  Lihat Berkas Dokumen
                </span>
                <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white text-sm group-hover:translate-x-1 group-hover:bg-white/30 transition-all shadow-sm">
                  ➜
                </div>
              </div>
            </div>
          </Link>
        ))}

        {/* Shortcut Trash */}
        <Link
          href="/berkas_siswa/trash_berkas_siswa"
          className="glass-card grad-slate text-white rounded-2xl p-6 min-h-[170px] relative overflow-hidden hover:-translate-y-2 hover:shadow-2xl transition-all duration-300 block group"
        >
          <div className="absolute -right-6 -bottom-6 w-36 h-36 rounded-full bg-rose-500/10 blur-2xl pointer-events-none" />
          <div className="absolute right-4 top-4 opacity-20 pointer-events-none group-hover:scale-110 group-hover:opacity-30 transition-all duration-300">
            <Icon
              src="/icons/trash-white.svg"
              className="w-20 h-20 text-white"
              alt=""
            />
          </div>

          <div className="relative z-10 flex flex-col justify-between h-full space-y-8">
            <div>
              <span className="text-xs font-bold tracking-[0.2em] uppercase opacity-80 block mb-1">
                BERKAS SISWA
              </span>
              <h2 className="text-3xl font-black text-white tracking-tight">
                Trash
              </h2>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-semibold text-white/80">
                Tempat Sampah Berkas
              </span>
              <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white text-sm group-hover:translate-x-1 group-hover:bg-white/30 transition-all shadow-sm">
                ➜
              </div>
            </div>
          </div>
        </Link>

        {/* Shortcut Arsip */}
        <Link
          href="/berkas_siswa/arsip"
          className="glass-card grad-slate text-white rounded-2xl p-6 min-h-[170px] relative overflow-hidden hover:-translate-y-2 hover:shadow-2xl transition-all duration-300 block group"
        >
          <div className="absolute -right-6 -bottom-6 w-36 h-36 rounded-full bg-indigo-500/10 blur-2xl pointer-events-none" />
          <div className="absolute right-4 top-4 opacity-20 pointer-events-none group-hover:scale-110 group-hover:opacity-30 transition-all duration-300">
            <Icon
              src="/icons/white-archive-bookfile.svg"
              className="w-20 h-20 text-white"
              alt=""
            />
          </div>

          <div className="relative z-10 flex flex-col justify-between h-full space-y-8">
            <div>
              <span className="text-xs font-bold tracking-[0.2em] uppercase opacity-80 block mb-1">
                BERKAS SISWA
              </span>
              <h2 className="text-3xl font-black text-white tracking-tight">
                Arsip
              </h2>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-semibold text-white/80">
                Arsip Tersimpan
              </span>
              <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white text-sm group-hover:translate-x-1 group-hover:bg-white/30 transition-all shadow-sm">
                ➜
              </div>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}

