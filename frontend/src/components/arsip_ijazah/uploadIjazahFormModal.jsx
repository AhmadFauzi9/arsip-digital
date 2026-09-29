// frontend/src/components/arsip_ijazah/uploadIjazahFormModal.jsx
"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import UploadIjazahForm from "@/components/arsip_ijazah/UploadIjazahForm";
import UploadBatchForm from "@/components/arsip_ijazah/UploadBatchForm";

function stopPropagation(e) {
  e.stopPropagation();
}

export function UploadSatuanIjazahModal({ isOpen, onClose, onSuccess }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  const formId = "form-upload-ijazah-single";

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#0f172a]/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className="relative glass-card bg-white/95 backdrop-blur-xl rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.25)] border border-white/60 max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 z-10"
        onClick={stopPropagation}
      >
        <div className="bg-gradient-to-r from-[#23225a] to-indigo-600 p-5 text-white flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-wide">
            Upload Single Ijazah
          </h2>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white text-2xl leading-none cursor-pointer"
          >
            &times;
          </button>
        </div>

        <div className="p-4 space-y-4 bg-white/90 backdrop-blur overflow-y-auto flex-1">
          <UploadIjazahForm
            inModal
            formId={formId}
            onClose={onClose}
            onSuccess={onSuccess}
          />
        </div>

        <div className="bg-slate-50 p-4 flex justify-end gap-2.5 border-t border-slate-200">
          <button
            type="button"
            className="bg-white border border-slate-300 rounded-full px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-all cursor-pointer"
            onClick={onClose}
          >
            Batal
          </button>
          <button
            type="submit"
            form={formId}
            className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-full px-6 py-2 text-sm font-bold shadow-[0_8px_20px_rgba(79,70,229,0.3)] hover:shadow-[0_12px_28px_rgba(79,70,229,0.4)] hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            Upload
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function UploadBatchIjazahModal({ isOpen, onClose, onSuccess }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  const formId = "form-upload-ijazah-batch";

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#0f172a]/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className="relative glass-card bg-white/95 backdrop-blur-xl rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.25)] border border-white/60 max-w-xl w-full max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 z-10"
        onClick={stopPropagation}
      >
        <div className="bg-gradient-to-r from-[#23225a] to-indigo-600 p-5 text-white flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-wide">
            Upload Batch Ijazah
          </h2>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white text-2xl leading-none cursor-pointer"
          >
            &times;
          </button>
        </div>

        <div className="p-4 space-y-4 bg-white/90 backdrop-blur overflow-y-auto flex-1">
          <UploadBatchForm
            inModal
            formId={formId}
            onClose={onClose}
            onSuccess={onSuccess}
          />
        </div>

        <div className="bg-slate-50 p-4 flex justify-end gap-2.5 border-t border-slate-200">
          <button
            type="button"
            className="bg-white border border-slate-300 rounded-full px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-all cursor-pointer"
            onClick={onClose}
          >
            Batal
          </button>
          <button
            type="submit"
            form={formId}
            className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-full px-6 py-2 text-sm font-bold shadow-[0_8px_20px_rgba(79,70,229,0.3)] hover:shadow-[0_12px_28px_rgba(79,70,229,0.4)] hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            Upload
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
