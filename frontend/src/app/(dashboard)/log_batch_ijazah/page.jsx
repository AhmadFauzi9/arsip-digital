// src/app/(dashboard)/log_batch_ijazah/page.jsx
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import LogUploadedPage from "../log_upload_ijazah/page";

export default function LogBatchIjazahRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/log_upload_ijazah");
  }, [router]);

  return <LogUploadedPage />;
}
