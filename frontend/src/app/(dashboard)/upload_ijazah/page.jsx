// src/app/upload-ijazah/page.jsx
// NOTE:
// Menu navigasi Upload Ijazah sudah dipindahkan ke toolbar di halaman Arsip Ijazah.
// Halaman ini dipertahankan untuk backward-compatibility (kalau ada link lama),
// dan akan mengarahkan pengguna ke halaman Arsip Ijazah.

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function UploadIjazahPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/arsip_ijazah");
  }, [router]);

  return null;
}
