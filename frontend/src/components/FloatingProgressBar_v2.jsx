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

  return (
    <div className={`floating-progress-container ${isCompleted ? "done" : ""}`}>
      {/* Header Area */}
      <div className="fp-header">
        <div className="fp-title-wrapper">
          <div className={`fp-icon-box ${isCompleted ? "success" : "active"}`}>
            {isCompleted ? (
              // Icon Check (Selesai)
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              // Icon Upload Cloud (Proses)
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            )}
          </div>
          <div className="fp-text-info">
            <span className="fp-title">
              {isCompleted ? "Upload Selesai" : "Mengunggah Batch"}
            </span>

            {/* EDIT: Subtitle hanya dirender jika isCompleted = true */}
            {/* Teks "Mohon jangan tutup halaman..." sudah dihapus */}
            {isCompleted && (
              <span className="fp-subtitle">
                {hasError ? "Selesai dengan peringatan" : "Semua file berhasil"}
              </span>
            )}
          </div>
        </div>

        {isCompleted && (
          <button className="fp-close-btn" onClick={onClose} aria-label="Close">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        )}
      </div>

      {/* Body Area */}
      <div className="fp-body">
        <div className="fp-progress-wrapper">
          <div className="fp-bar-info">
            <span className="fp-percentage-label">Progress</span>
            <span className="fp-percentage-value">{Math.round(progress)}%</span>
          </div>
          <div className="fp-bar-bg">
            <div
              className={`fp-bar-fill ${isCompleted ? "completed" : "active"}`}
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>

        {/* Stats Badges */}
        <div className="fp-stats-grid">
          <div className="fp-stat-badge total">
            <span className="label">Total</span>
            <span className="value">{stats.total}</span>
          </div>
          <div className="fp-stat-badge success">
            <span className="label">Sukses</span>
            <span className="value">{stats.sukses}</span>
          </div>
          <div className={`fp-stat-badge error ${hasError ? "has-error" : ""}`}>
            <span className="label">Gagal</span>
            <span className="value">{stats.gagal}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FloatingProgressBar;
// wes sip mantab
