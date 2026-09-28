// src/components/ui/Breadcrumb.jsx
"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/ui/Icon";

/**
 * Fungsi pembantu untuk mengubah slug menjadi Teks Judul
 * Contoh: "berkas_siswa" -> "Berkas Siswa", "2024-2025" -> "2024 2025"
 */
const formatLabel = (slug) => {
  return slug
    .replace(/-/g, " ") // Ganti dash dengan spasi
    .replace(/_/g, " ") // Ganti underscore dengan spasi
    .replace(/\b\w/g, (char) => char.toUpperCase()); // Huruf kapital di awal kata
};

const Breadcrumb = ({
  items, // OPSI 1: Manual (jika diisi, otomatis mati)
  homeElement = {
    label: "Beranda",
    href: "/home",
    icon: "/icons/home-alt.svg",
  }, // Item pertama default
  rename = {}, // OPSI: Dictionary untuk mengganti nama path tertentu. Contoh: { "arsip": "Data Arsip" }
  omitRoot = false, // Opsi untuk menyembunyikan elemen home
}) => {
  // Kita butuh usePathname untuk membaca URL browser
  const pathname = usePathname();

  // Logika Utama: Menghasilkan breadcrumb items
  const breadcrumbItems = useMemo(() => {
    // 1. Jika user memberikan 'items' manual, gunakan itu (Mode Manual)
    if (items) return items;

    // 2. Mode Otomatis: Generate dari URL
    // Cek apakah pathname ada (untuk safety rendering)
    if (!pathname) return [];

    // Pecah path: "/berkas_siswa/arsip" -> ["", "berkas_siswa", "arsip"]
    const segments = pathname.split("/").filter((item) => item !== "");

    // Mulai array dengan Home Element (jika tidak di-omit)
    const crumbList = omitRoot ? [] : [homeElement];

    // Loop setiap segmen untuk membuat link
    let currentLink = "";

    segments.forEach((segment) => {
      currentLink += `/${segment}`;

      // Cek apakah segmen ini punya nama khusus di props 'rename'
      // Jika tidak, format otomatis (hilangkan underscore, dll)
      // DecodeURI untuk menangani spasi di URL (misal: %20)
      const decodedSegment = decodeURIComponent(segment);
      const label = rename[segment] || formatLabel(decodedSegment);

      crumbList.push({
        label: label,
        href: currentLink,
        icon: null, // Sub-path biasanya tidak butuh icon
      });
    });

    return crumbList;
  }, [items, pathname, rename, homeElement, omitRoot]);

  // Jika list kosong, jangan render apa-apa
  if (!breadcrumbItems.length) return null;

  return (
    <nav className="breadcrumb-nav text-xs" aria-label="Breadcrumb">
      <ol className="breadcrumb-list flex flex-wrap items-center p-0 m-0 list-none">
        {breadcrumbItems.map((item, index) => {
          const isLast = index === breadcrumbItems.length - 1;

          return (
            <li
              key={index}
              className={`breadcrumb-item flex items-center ${isLast ? "active" : ""}`}
            >
              {/* Separator: Tampilkan jika bukan item pertama */}
              {index > 0 && (
                <span className="breadcrumb-separator text-slate-400 font-medium mx-1.5 select-none">
                  /
                </span>
              )}

              {isLast ? (
                // Item Terakhir: Teks mati (bukan link)
                <span
                  className="breadcrumb-link current text-violet-700 font-semibold cursor-default"
                  aria-current="page"
                >
                  {item.label}
                </span>
              ) : (
                // Item Link Navigasi
                <Link
                  href={item.href}
                  className="breadcrumb-link text-slate-500 hover:text-violet-600 font-medium transition-colors inline-flex items-center"
                >
                  {/* Khusus item pertama, cek jika ada icon */}
                  {index === 0 && item.icon ? (
                    <Icon src={item.icon} className="icon-breadcrumb-home w-3.5 h-3.5" />
                  ) : (
                    item.label
                  )}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumb;
