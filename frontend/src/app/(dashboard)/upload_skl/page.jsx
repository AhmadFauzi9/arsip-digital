// src/app/upload-skl/page.jsx
"use client";

import { useState } from "react";
import UploadSKLForm from "@/components/arsip_skl/UploadSKLForm";
import UploadBatchSKLForm from "@/components/arsip_skl/UploadBatchSKLForm";
import Icon from "@/components/ui/Icon";
import Breadcrumb from "@/components/ui/Breadcrumb";

import "@/styles/upload-ijazah.css";
import "@/styles/form.css";

export default function UploadSKLPage() {
  const [activeTab, setActiveTab] = useState("all");

  return (
    <div className="w-full space-y-6">
      {/* Header Bar with Pill Tabs */}
      <div className="glass-card bg-white/85 backdrop-blur-xl rounded-2xl p-5 md:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.06)] border border-white/60 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Icon
              src="/icons/upload-cloud.svg"
              alt="Upload Icon"
              className="w-5 h-5 text-white"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">
              Upload SKL (Surat Keterangan Lulus)
            </h1>
            <Breadcrumb />
          </div>
        </div>

        {/* Header Tabs Pill */}
        <div className="glass-card bg-white/80 backdrop-blur rounded-full p-1.5 inline-flex gap-1 border border-white/60 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`px-4 py-2 text-xs font-bold rounded-full transition-all cursor-pointer ${
              activeTab === "all"
                ? "bg-[#23225a] text-white shadow"
                : "text-slate-600 hover:bg-white/60"
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("single")}
            className={`px-4 py-2 text-xs font-bold rounded-full transition-all cursor-pointer ${
              activeTab === "single"
                ? "bg-[#23225a] text-white shadow"
                : "text-slate-600 hover:bg-white/60"
            }`}
          >
            Single SKL
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("batch")}
            className={`px-4 py-2 text-xs font-bold rounded-full transition-all cursor-pointer ${
              activeTab === "batch"
                ? "bg-[#23225a] text-white shadow"
                : "text-slate-600 hover:bg-white/60"
            }`}
          >
            Batch SKL
          </button>
        </div>
      </div>

      {/* Forms Grid */}
      <div
        className={`grid gap-6 ${
          activeTab === "all"
            ? "grid-cols-1 lg:grid-cols-12"
            : "grid-cols-1 max-w-2xl mx-auto"
        }`}
      >
        {(activeTab === "all" || activeTab === "single") && (
          <div className={activeTab === "all" ? "lg:col-span-7" : "w-full"}>
            <UploadSKLForm />
          </div>
        )}
        {(activeTab === "all" || activeTab === "batch") && (
          <div className={activeTab === "all" ? "lg:col-span-5" : "w-full"}>
            <UploadBatchSKLForm />
          </div>
        )}
      </div>
    </div>
  );
}

