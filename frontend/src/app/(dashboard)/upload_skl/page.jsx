// src/app/upload-skl/page.jsx
"use client";

import { useEffect, useState } from "react";
import UploadSKLForm from "@/components/arsip_skl/UploadSKLForm";
import UploadBatchSKLForm from "@/components/arsip_skl/UploadBatchSKLForm";

import "@/styles/upload-ijazah.css";
import "@/styles/form.css";

export default function UploadSKLPage() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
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
