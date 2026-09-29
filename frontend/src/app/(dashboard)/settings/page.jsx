// FILE: frontend/src/app/(dashboard)/settings/page.jsx
"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import AccessManager from "@/components/AccessManager";
import Breadcrumb from "@/components/ui/Breadcrumb";
import Icon from "@/components/ui/Icon";

export default function SettingsPage() {
  const [modal, setModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  const openModal = (type, message, title = "", onConfirm = null) => {
    setModal({ isOpen: true, type, title, message, onConfirm });
  };
  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false, onConfirm: null }));

  const showSuccess = (msg) => openModal("info", msg, "Berhasil");
  const showError = (err) =>
    openModal("error", err?.message || err.toString(), "Kesalahan");

  return (
    <div>
      {/* HEADER */}
      <div className="glass-card bg-white/80 backdrop-blur-xl rounded-2xl p-4 flex justify-between items-center shadow-sm border border-white/50 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Icon
              src="/icons/settings-white.svg"
              className="w-5 h-5 text-white"
              alt="Settings"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Settings</h1>
            <Breadcrumb />
          </div>
        </div>
      </div>

      {/* MAIN CARD: Add Access */}
      <div className="glass-card p-6 sm:p-8 rounded-2xl border border-white/40 bg-white/70 backdrop-blur-xl shadow-sm">
        <AccessManager onSuccess={showSuccess} onError={showError} />
      </div>

      <Modal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={closeModal}
        onConfirm={async () => {
          try {
            if (modal.onConfirm) await modal.onConfirm();
          } finally {
            closeModal();
          }
        }}
      />
    </div>
  );
}
