// src/components/TutorialModal.jsx
"use client";
import React, { useEffect, useMemo, useState } from "react";
// CSS utama (yang sudah ada & tampil bagus)
import "@/styles/components/tutorial-modal.css";
// ✅ CSS tambahan khusus preview/zoom (tanpa inline)
import "@/styles/components/tutorial-modal-zoom.css";

export default function TutorialModal({
  isOpen,
  onClose,
  title = "Tutorial",
  // ✅ Backward compatible: bisa pakai mediaSrc (single image) ATAU mediaItems (carousel)
  mediaSrc, // URL gambar/GIF (legacy)
  mediaItems, // [{ src: string, alt?: string }]
  targetUrl, // URL Website tujuan
}) {
  // ⚠️ Penting: Hooks HARUS dipanggil konsisten di setiap render.
  // Jangan return sebelum hooks dipanggil.

  const items = useMemo(() => {
    if (Array.isArray(mediaItems) && mediaItems.length > 0) return mediaItems;
    if (mediaSrc) return [{ src: mediaSrc, alt: "Panduan Visual" }];
    return [];
  }, [mediaItems, mediaSrc]);

  const [activeIndex, setActiveIndex] = useState(0);

  // ✅ State untuk preview ukuran asli (zoom)
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomItem, setZoomItem] = useState(null); // { src, alt }

  // Reset saat modal dibuka / konten berganti
  useEffect(() => {
    if (isOpen) setActiveIndex(0);
  }, [isOpen, items.length]);

  // Tutup zoom ketika modal ditutup
  useEffect(() => {
    if (!isOpen) {
      setIsZoomOpen(false);
      setZoomItem(null);
    }
  }, [isOpen]);

  // ESC: tutup zoom dulu, kalau zoom tidak terbuka baru tutup modal
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (isZoomOpen) {
          setIsZoomOpen(false);
          setZoomItem(null);
        } else {
          onClose?.();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isZoomOpen, onClose]);

  // Setelah hooks, baru boleh conditional return
  if (!isOpen) return null;

  const hasCarousel = items.length > 1;
  const safeLen = Math.max(items.length, 1);
  const activeItem = items[activeIndex] || null;

  const goPrev = () => setActiveIndex((i) => (i - 1 + safeLen) % safeLen);
  const goNext = () => setActiveIndex((i) => (i + 1) % safeLen);

  const openZoom = (item) => {
    if (!item?.src) return;
    setZoomItem({ src: item.src, alt: item.alt || "Panduan Visual" });
    setIsZoomOpen(true);
  };

  const closeZoom = () => {
    setIsZoomOpen(false);
    setZoomItem(null);
  };

  return (
    <>
      {/* ✅ Overlay zoom ukuran asli (di luar card/container) */}
      {isZoomOpen && zoomItem?.src && (
        <div className="tutorial-zoom-overlay" onClick={closeZoom}>
          <button
            type="button"
            className="tutorial-zoom-close-btn"
            aria-label="Tutup preview"
            onClick={closeZoom}
          >
            &times;
          </button>

          {/* stopPropagation agar klik pada gambar tidak menutup zoom */}
          <div
            className="tutorial-zoom-content"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={zoomItem.src}
              alt={zoomItem.alt}
              className="tutorial-zoom-img"
              draggable={false}
            />
          </div>
        </div>
      )}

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
            {activeItem ? (
              <img
                src={activeItem.src}
                alt={activeItem.alt || "Panduan Visual"}
                className="tutorial-img tutorial-img-zoomable"
                loading="lazy"
                onClick={() => openZoom(activeItem)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") openZoom(activeItem);
                }}
              />
            ) : (
              <p style={{ color: "#aaa" }}>Gambar panduan tidak tersedia.</p>
            )}
          </div>

          {hasCarousel && (
            <div
              className="tutorial-carousel-controls"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                marginTop: "10px",
                userSelect: "none",
              }}
            >
              <button
                type="button"
                onClick={goPrev}
                aria-label="Sebelumnya"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  border: "1px solid #ddd",
                  background: "#fff",
                  cursor: "pointer",
                }}
              >
                ‹
              </button>

              <div
                className="tutorial-carousel-dots"
                style={{ display: "flex", gap: 6, alignItems: "center" }}
              >
                {items.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      border: "1px solid #bbb",
                      background: idx === activeIndex ? "#111" : "#fff",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={goNext}
                aria-label="Berikutnya"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  border: "1px solid #ddd",
                  background: "#fff",
                  cursor: "pointer",
                }}
              >
                ›
              </button>
            </div>
          )}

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
    </>
  );
}
