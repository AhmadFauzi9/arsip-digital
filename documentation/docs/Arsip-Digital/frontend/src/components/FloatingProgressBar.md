---
sidebar_position: 54
title: Floating Progress Bar Upload Batch
sidebar_label: FloatingProgressBar.jsx
slug: Arsip-Digital/frontend/src/components/FloatingProgressBar
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/components/FloatingProgressBar.jsx`</Highlight>

`FloatingProgressBar.jsx` adalah komponen UI “melayang” untuk menampilkan **progres upload batch**.

Komponen ini **presentational-only**: menerima state dari parent/context (misalnya `UploadContext`) dan menampilkan:
- status proses
- persentase progres
- statistik total/sukses/gagal
- tombol close (muncul saat proses selesai)

---

## 🧾 Props

| Prop | Tipe | Default |
|---|---|---|
| `isVisible` | boolean | - |
| `progress` | number | `0` |
| `status` | string | `"Processing"` |
| `stats` | object | `{sukses:0,gagal:0,total:0}` |
| `onClose` | function | - |

---

## 🎨 State Visual

- `active`: masih proses
- `success`: selesai dan `gagal === 0`
- `warning`: selesai tapi ada gagal (`stats.gagal > 0`)

---

## ✅ Full Code (Sumber Utuh)

~~~jsx
// src/components/FloatingProgressBar.jsx
import React from "react";
import "@/styles/components/floating-progress.css";

const FloatingProgressBar = ({
  isVisible,
  progress = 0,
  status = "Processing",
  stats = { sukses: 0, gagal: 0, total: 0 },
  onClose,
}) => {
  if (!isVisible) return null;

  const isCompleted = status === "completed" || progress === 100;
  const hasError = stats.gagal > 0;

  // Tentukan state visual (active, success, error)
  let visualState = "active";
  if (isCompleted) visualState = hasError ? "warning" : "success";

  return (
    <div className={`fp-card ${visualState}`}>
      {/* Top Row: Status Text & Percentage/Close */}
      <div className="fp-header">
        <div className="fp-status-text">
          {/* Pulsing Dot Indicator */}
          <span className="fp-status-dot"></span>
          <span className="fp-label">
            {isCompleted
              ? hasError
                ? "Selesai (Ada Gagal)"
                : "Upload Berhasil"
              : "Mengunggah..."}
          </span>
        </div>

        <div className="fp-action">
          {!isCompleted ? (
            <span className="fp-percent">{Math.round(progress)}%</span>
          ) : (
            <button
              className="fp-close-btn"
              onClick={onClose}
              aria-label="Close"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Middle: Gradient Progress Bar */}
      <div className="fp-track">
        <div className="fp-fill" style={{ width: `${progress}%` }}>
          {/* Efek kilau (shimmer) lewat CSS */}
          <div className="fp-shimmer"></div>
        </div>
      </div>

      {/* Bottom: Minimalist Stats Grid */}
      <div className="fp-stats">
        <div className="fp-stat-item">
          <span className="fp-stat-val">{stats.total}</span>
          <span className="fp-stat-lbl">Total</span>
        </div>
        <div className="fp-stat-item success">
          <span className="fp-stat-val">{stats.sukses}</span>
          <span className="fp-stat-lbl">Sukses</span>
        </div>
        <div className={`fp-stat-item ${hasError ? "error" : ""}`}>
          <span className="fp-stat-val">{stats.gagal}</span>
          <span className="fp-stat-lbl">Gagal</span>
        </div>
      </div>
    </div>
  );
};

export default FloatingProgressBar;

~~~
