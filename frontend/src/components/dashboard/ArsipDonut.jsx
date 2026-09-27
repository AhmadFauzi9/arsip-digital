// frontend/src/components/dashboard/ArsipDonut.jsx
"use client";

import React from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Legend,
} from "recharts";

const COLORS = {
  sudah: "#8b5cf6",
  belum: "#f472b6",
  lengkap: "#3b82f6",
  kurang: "#fb923c",
};

const GlassTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const item = payload[0];
    return (
      <div className="bg-white/85 backdrop-blur-xl rounded-xl shadow-xl border border-white/60 px-3.5 py-2 text-xs font-sans">
        <p className="font-semibold text-slate-800">{item.name || item.dataKey}</p>
        <p className="text-slate-600 font-bold mt-0.5">{item.value} Dokumen</p>
      </div>
    );
  }
  return null;
};

export default function ArsipDonut({ stats = {}, loading = false }) {
  const ijazahData = [
    { name: "Sudah Upload", value: stats?.arsip_ijazah?.sudah_upload ?? 0 },
    { name: "Belum Upload", value: stats?.arsip_ijazah?.belum ?? 0 },
  ];

  const sklData = [
    { name: "Sudah Upload", value: stats?.arsip_skl?.sudah_upload ?? 0 },
    { name: "Belum Upload", value: stats?.arsip_skl?.belum ?? 0 },
  ];

  const berkasData = [
    {
      kategori: "Berkas Siswa",
      Lengkap: stats?.berkas_siswa?.lengkap ?? 0,
      Kurang: stats?.berkas_siswa?.kurang ?? 0,
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* CARD 1: DONUT IJAZAH & SKL */}
      <div className="bg-white/50 backdrop-blur-md rounded-2xl p-5 border border-white/60 shadow-sm flex flex-col justify-between">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">
            Status Arsip Digital (Ijazah & SKL)
          </h3>
          <span className="text-[11px] font-semibold bg-white/70 px-2.5 py-1 rounded-full text-slate-600 border border-white/60">
            File Terarsip
          </span>
        </div>

        <div className="flex flex-wrap justify-around items-center min-h-[220px]">
          {/* Ijazah Donut */}
          <div className="text-center w-36">
            <div className="h-36 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ijazahData}
                    innerRadius={44}
                    outerRadius={64}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    <Cell fill={COLORS.sudah} />
                    <Cell fill={COLORS.belum} />
                  </Pie>
                  <Tooltip content={<GlassTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm font-extrabold text-slate-800">
                {stats?.arsip_ijazah?.total ?? 0}
              </div>
            </div>
            <div className="text-sm font-bold text-slate-800 mt-1">
              Ijazah
            </div>
            <div className="text-xs text-slate-500">
              {stats?.arsip_ijazah?.sudah_upload ?? 0} dari {stats?.arsip_ijazah?.total ?? 0} file
            </div>
          </div>

          {/* SKL Donut */}
          <div className="text-center w-36">
            <div className="h-36 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sklData}
                    innerRadius={44}
                    outerRadius={64}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    <Cell fill={COLORS.sudah} />
                    <Cell fill={COLORS.belum} />
                  </Pie>
                  <Tooltip content={<GlassTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm font-extrabold text-slate-800">
                {stats?.arsip_skl?.total ?? 0}
              </div>
            </div>
            <div className="text-sm font-bold text-slate-800 mt-1">
              SKL
            </div>
            <div className="text-xs text-slate-500">
              {stats?.arsip_skl?.sudah_upload ?? 0} dari {stats?.arsip_skl?.total ?? 0} file
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex justify-center gap-6 mt-3 text-xs text-slate-600 font-medium">
          <span className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS.sudah }} />
            Sudah Terupload
          </span>
          <span className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS.belum }} />
            Belum Terupload
          </span>
        </div>
      </div>

      {/* CARD 2: BAR CHART KELENGKAPAN BERKAS SISWA */}
      <div className="bg-white/50 backdrop-blur-md rounded-2xl p-5 border border-white/60 shadow-sm flex flex-col justify-between">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">
            Kelengkapan Dokumen Berkas Siswa
          </h3>
          <span className="text-[11px] font-semibold bg-white/70 px-2.5 py-1 rounded-full text-slate-600 border border-white/60">
            Total {stats?.berkas_siswa?.total ?? 0} Siswa
          </span>
        </div>

        <div className="h-[210px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={berkasData} layout="vertical" margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
              <XAxis
                type="number"
                tick={{ fill: "#64748b", fontSize: 11, fontFamily: "var(--font-rubik), Rubik, sans-serif" }}
                stroke="#cbd5e1"
              />
              <YAxis type="category" dataKey="kategori" hide />
              <Tooltip content={<GlassTooltip />} />
              <Legend
                verticalAlign="top"
                height={36}
                formatter={(value) => <span className="text-xs font-semibold text-slate-700">{value}</span>}
              />
              <Bar dataKey="Lengkap" fill={COLORS.lengkap} radius={[0, 6, 6, 0]} />
              <Bar dataKey="Kurang" fill={COLORS.kurang} radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex justify-around items-center p-3 bg-white/60 backdrop-blur-sm rounded-xl text-xs mt-2 border border-white/50">
          <div>
            <span className="text-slate-500">Dokumen Lengkap (Ijazah+KK): </span>
            <b style={{ color: COLORS.lengkap }} className="font-bold">{stats?.berkas_siswa?.lengkap ?? 0}</b>
          </div>
          <div>
            <span className="text-slate-500">Belum Lengkap: </span>
            <b style={{ color: COLORS.kurang }} className="font-bold">{stats?.berkas_siswa?.kurang ?? 0}</b>
          </div>
        </div>
      </div>
    </div>
  );
}
