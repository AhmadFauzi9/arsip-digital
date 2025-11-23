// src/app/upload-ijazah/page.jsx
"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import UploadForm from "@/components/arsip_ijazah/UploadIjazahForm";
import UploadBatchForm from "@/components/arsip_ijazah/UploadBatchForm";

import "@/styles/upload-ijazah.css";

export default function UploadIjazahPage() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("sidebarCollapsed") === "true";
    setIsSidebarCollapsed(saved);
  }, []);

  return (
    <div className="upload-ijazah">
      <div className="container">
        <UploadForm />
        <UploadBatchForm />
      </div>
    </div>
  );
}
