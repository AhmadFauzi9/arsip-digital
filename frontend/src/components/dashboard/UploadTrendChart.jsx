// frontend/src/components/dashboard/UploadTrendChart.jsx
"use client";

import React from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const GlassTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white/85 backdrop-blur-xl rounded-xl shadow-xl border border-white/60 px-4 py-2.5 text-xs font-sans">
        <p className="font-bold text-slate-800 mb-1.5 pb-1 border-b border-slate-100">
          Tanggal: {label}
        </p>
        <div className="space-y-1">
          {payload.map((entry, index) => (
            <div key={`item-${index}`} className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: entry.stroke || entry.color }}
              />
              <span className="text-slate-600 font-medium">{entry.name}:</span>
              <span className="font-bold text-slate-800 ml-auto">{entry.value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

export default function UploadTrendChart({ trend = [], loading = false }) {
  const formattedData = (trend || []).map((item) => {
    // Format tanggal "YYYY-MM-DD" menjadi "DD/MM"
    const parts = (item.date || "").split("-");
    const label = parts.length === 3 ? `${parts[2]}/${parts[1]}` : item.date;
    return {
      ...item,
      displayDate: label,
    };
  });

  return (
    <div className="w-full">
      <div className="h-[280px] w-full">
        {loading ? (
          <div className="flex h-full items-center justify-center text-slate-400 font-medium text-sm">
            Memuat grafik tren...
          </div>
        ) : formattedData.length === 0 ? (
          <div className="flex h-full items-center justify-center text-slate-400 font-medium text-sm">
            Belum ada aktivitas unggah 7 hari terakhir
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={formattedData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="colorIjazah" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="colorSKL" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="colorBerkas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#fb923c" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#fb923c" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
              <XAxis
                dataKey="displayDate"
                stroke="#94a3b8"
                tick={{ fill: "#64748b", fontSize: 11, fontFamily: "var(--font-rubik), Rubik, sans-serif" }}
                tickLine={false}
              />
              <YAxis
                stroke="#94a3b8"
                tick={{ fill: "#64748b", fontSize: 11, fontFamily: "var(--font-rubik), Rubik, sans-serif" }}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<GlassTooltip />} />
              <Legend
                verticalAlign="top"
                height={36}
                iconType="circle"
                formatter={(value) => <span className="text-xs font-semibold text-slate-700">{value}</span>}
              />
              <Area
                type="monotone"
                dataKey="ijazah"
                name="Ijazah"
                stroke="#8b5cf6"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorIjazah)"
              />
              <Area
                type="monotone"
                dataKey="skl"
                name="SKL"
                stroke="#3b82f6"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorSKL)"
              />
              <Area
                type="monotone"
                dataKey="berkas"
                name="Berkas Siswa"
                stroke="#fb923c"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorBerkas)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
