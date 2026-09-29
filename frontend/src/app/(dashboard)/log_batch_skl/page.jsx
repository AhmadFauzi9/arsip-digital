// src/app/(dashboard)/log_batch_skl/page.jsx
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import LogUploadedSKLPage from "../log_upload_skl/page";

export default function LogBatchSKLRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/log_upload_skl");
  }, [router]);

  return <LogUploadedSKLPage />;
}
