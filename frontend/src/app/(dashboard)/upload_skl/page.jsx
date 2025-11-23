// src/app/upload-skl/page.jsx
"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import UploadSKLForm from "@/components/arsip_skl/UploadSKLForm";
import UploadBatchSKLForm from "@/components/arsip_skl/UploadBatchSKLForm";
import { requiredLogin } from "@/utils/auth";

import "@/styles/upload-ijazah.css";

export default function UploadSKLPage() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    requiredLogin();
    const saved = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(saved);
  }, []);

  return (
    <div className="upload-ijazah">
      <div className="container">
        <UploadSKLForm />
        <UploadBatchSKLForm />
      </div>
    </div>
  );
}
