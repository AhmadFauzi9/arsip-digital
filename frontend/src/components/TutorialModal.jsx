// src/components/TutorialModal.jsx
"use client";
import React from "react";
// Import CSS yang baru dibuat
import "@/styles/components/tutorial-modal.css";

export default function TutorialModal({
  isOpen,
  onClose,
  title = "Tutorial",
  mediaSrc, // URL Gambar/GIF
  targetUrl, // URL Website tujuan
}) {
  if (!isOpen) return null;

  return (
    <div className="tutorial-modal-overlay" onClick={onClose}>
      {/* stopPropagation agar klik di dalam konten tidak menutup modal */}
      <div
        className="tutorial-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="tutorial-close-btn" onClick={onClose}>
          &times;
        </button>

        <div className="tutorial-modal-header">
          <h3>{title}</h3>
        </div>

        <div className="tutorial-media-container">
          {mediaSrc ? (
            <img src={mediaSrc} alt="Panduan Visual" className="tutorial-img" />
          ) : (
            <p style={{ color: "#aaa" }}>Gambar panduan tidak tersedia.</p>
          )}
        </div>

        <p className="tutorial-description">
          Silakan ikuti panduan di atas. Klik tombol di bawah untuk membuka
          website kompresi.
        </p>

        {targetUrl && (
          <a
            href={targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="tutorial-action-btn"
            onClick={onClose}
          >
            Buka Website Kompresi &rarr;
          </a>
        )}
      </div>
    </div>
  );
}
