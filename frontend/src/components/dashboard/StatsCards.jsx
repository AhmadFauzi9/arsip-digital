// frontend/src/components/dashboard/StatsCards.jsx
"use client";

import React from "react";

export default function StatsCards({ stats = {}, loading = false }) {
  const cards = [
    {
      title: "TOTAL SISWA",
      value: stats?.total_siswa ?? 0,
      subtext: "Terdaftar dalam berkas siswa",
      gradClass: "grad-peach",
      textColor: "text-amber-950",
      valueColor: "text-amber-900",
      blobColor: "bg-amber-300/40",
      icon: "🎓",
    },
    {
      title: "TOTAL GURU",
      value: stats?.total_guru ?? 0,
      subtext: "Tenaga pendidik & staf",
      gradClass: "grad-blue",
      textColor: "text-blue-950",
      valueColor: "text-blue-900",
      blobColor: "bg-blue-300/40",
      icon: "👨‍🏫",
    },
    {
      title: "TOTAL KELAS",
      value: stats?.total_kelas ?? 0,
      subtext: "Rombongan belajar aktif",
      gradClass: "grad-lavender",
      textColor: "text-purple-950",
      valueColor: "text-purple-900",
      blobColor: "bg-purple-300/40",
      icon: "🏫",
    },
    {
      title: "TAHUN AJARAN",
      value: stats?.tahun_ajaran_aktif || "-",
      subtext: `Total ${stats?.total_tahun_ajaran ?? 0} tahun tercatat`,
      gradClass: "grad-pink",
      textColor: "text-pink-950",
      valueColor: "text-pink-900",
      blobColor: "bg-pink-300/40",
      icon: "📅",
    },
  ];

  return (
    <>
      {cards.map((c, idx) => (
        <div
          key={idx}
          className={`glass-card ${c.gradClass} rounded-2xl p-6 min-h-[140px] flex flex-col justify-between relative overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_40px_rgba(0,0,0,0.08)] group cursor-default`}
        >
          {/* Subtle Decorative Background Blob */}
          <div
            className={`absolute -right-6 -bottom-6 w-28 h-28 rounded-full ${c.blobColor} blur-2xl pointer-events-none group-hover:scale-125 transition-transform duration-500`}
            aria-hidden="true"
          />

          {/* Floating Circle Icon Top Right */}
          <div className="w-10 h-10 rounded-full bg-white/70 backdrop-blur-md border border-white/50 shadow-sm absolute top-4 right-4 flex items-center justify-center text-lg z-10">
            {c.icon}
          </div>

          {/* Card Top: Title */}
          <div className="pr-12">
            <span
              className={`text-xs font-bold tracking-[0.12em] uppercase opacity-70 block ${c.textColor}`}
            >
              {c.title}
            </span>
          </div>

          {/* Card Bottom: Value & Subtext */}
          <div className="mt-3 relative z-10">
            <div
              className={`font-extrabold text-3xl leading-none tracking-tight font-sans ${c.valueColor}`}
            >
              {loading ? (
                <span className="inline-block animate-pulse">...</span>
              ) : (
                c.value
              )}
            </div>
            <div className={`text-xs mt-2 opacity-60 font-medium ${c.textColor}`}>
              {c.subtext}
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
