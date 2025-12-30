import { useState, useRef } from "react";
// --- KOMPONEN INTERNAL PINTAR (Smart Wrapper) ---
const SmartDropdownWrapper = ({
  iconSrc,
  altText,
  btnClass,
  children,
  title,
}) => {
  const [isDropUp, setIsDropUp] = useState(false);
  const wrapperRef = useRef(null);

  const checkPosition = () => {
    if (wrapperRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom;

      // Jika ruang di bawah kurang dari 180px, ubah ke mode 'drop-up' (muncul ke atas)
      if (spaceBelow < 180) {
        setIsDropUp(true);
      } else {
        setIsDropUp(false);
      }
    }
  };

  return (
    <div
      className="action-wrapper dropdown-hover-trigger"
      ref={wrapperRef}
      onMouseEnter={checkPosition} // Cek posisi saat mouse masuk
    >
      <button className={btnClass} title={title}>
        <img src={iconSrc} alt={altText} />
      </button>

      {/* Tambahkan class 'drop-up' jika state isDropUp true */}
      <div className={`custom-dropdown-menu ${isDropUp ? "drop-up" : ""}`}>
        {children}
      </div>
    </div>
  );
};

export default SmartDropdownWrapper;
