// src/components/ui/Icon.jsx
import React from "react";

/**
 * Reusable Icon Component menggunakan teknik CSS Masking.
 * Memungkinkan SVG diwarnai menggunakan properti CSS 'color' atau 'text-xxxx' (Tailwind).
 * * @param {string} src - Path ke file SVG (contoh: "/icons/home.svg")
 * @param {string} className - Class tambahan untuk ukuran/warna (opsional)
 * @param {object} style - Inline style tambahan (opsional)
 */
const Icon = ({ src, className = "", style = {}, ...props }) => {
  return (
    <div
      className={`icon-mask ${className}`}
      style={{
        // Kita menyuntikkan URL gambar di sini karena sifatnya dinamis
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        ...style,
      }}
      {...props}
    />
  );
};

export default Icon;
