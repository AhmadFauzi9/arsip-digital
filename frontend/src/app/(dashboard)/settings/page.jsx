// FILE: frontend/src/app/(dashboard)/settings/page.jsx
"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import Modal from "@/components/Modal";
import StorageSelector from "@/components/StorageSelector";
import MasterKelas from "@/components/MasterKelas";
import MasterTahun from "@/components/MasterTahun";
import AccessManager from "@/components/AccessManager";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import Breadcrumb from "@/components/ui/Breadcrumb";

import "@/styles/settings.css";

export default function SettingsPage() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [storageType, setStorageType] = useState("");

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

  useEffect(() => {
    const savedCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(savedCollapsed);
  }, []);

  useEffect(() => {
    async function fetchSettings() {
      setLoading(true);
      try {
        const res = await makeAuthenticatedRequest(api("/settings/"), {
          method: "GET",
        });

        let settingsArr = [];
        if (Array.isArray(res)) settingsArr = res;
        else if (res && Array.isArray(res.settings)) settingsArr = res.settings;
        else if (res && Array.isArray(res.data)) settingsArr = res.data;
        else if (res && typeof res === "object") {
          const maybeArray = Object.values(res).find((v) => Array.isArray(v));
          if (maybeArray) settingsArr = maybeArray;
        }

        const storage = settingsArr.find(
          (s) =>
            (s.key && s.key.toLowerCase() === "storage_type") ||
            (s.Key && String(s.Key).toLowerCase() === "storage_type")
        );
        if (storage) {
          const val = storage.value ?? storage.Value ?? storage.Value;
          setStorageType(val || "");
        }
      } catch (err) {
        console.warn("⚠️ Gagal fetch settings awal:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchSettings();
  }, []);

  return (
    <div className="settings-body">
      <div className="container">
        <div className="card-header">
          <img
            src="https://img.icons8.com/material-outlined/48/settings.png"
            alt="Settings icon"
            className="icons"
          />
          <div className="title">
            <h1>Settings</h1>
            <Breadcrumb />
          </div>
        </div>

        <div className="card">
          <MasterKelas
            onSuccess={showSuccess}
            onError={showError}
            apiPrefix="/master"
          />
          <MasterTahun
            onSuccess={showSuccess}
            onError={showError}
            apiPrefix="/master"
          />

          <StorageSelector
            initialValue={storageType}
            onSaved={(val) => {
              setStorageType(val);
              showSuccess("Jenis penyimpanan berhasil diperbarui.");
            }}
            onError={showError}
          />

          {/* SECTION: Add Access */}
          <AccessManager onSuccess={showSuccess} onError={showError} />
        </div>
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
