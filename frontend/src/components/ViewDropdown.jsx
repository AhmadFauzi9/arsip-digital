// src/components/ViewDropdown.jsx
import React from "react";

export default function ViewDropdown({ item, onView }) {
  return (
    <div className="action-wrapper dropdown-hover-trigger">
      {/* Tombol Utama (Mata) */}
      <button className="btn-view" type="button">
        <img src="/icons/view-eye-black.svg" alt="View" />
      </button>

      {/* Menu Dropdown (Muncul saat Hover) */}
      <div className="custom-dropdown-menu">
        {/* Item: Ijazah Depan */}
        <button
          className={`dropdown-item ${
            !item.has_ijazah_depan ? "disabled" : ""
          }`}
          onClick={() => onView(item, "depan")}
          type="button"
        >
          <span
            className={`dot-indicator ${
              item.has_ijazah_depan ? "dot-green" : "dot-red"
            }`}
          ></span>
          Ijazah Depan
        </button>

        {/* Item: Transkrip */}
        <button
          className={`dropdown-item ${
            !item.has_ijazah_belakang ? "disabled" : ""
          }`}
          onClick={() => onView(item, "belakang")}
          type="button"
        >
          <span
            className={`dot-indicator ${
              item.has_ijazah_belakang ? "dot-green" : "dot-red"
            }`}
          ></span>
          Ijazah Belakang
        </button>

        {/* Divider */}
        <div className="dropdown-divider"></div>

        {/* Item: KK */}
        <button
          className={`dropdown-item ${!item.has_kk ? "disabled" : ""}`}
          onClick={() => onView(item, "kk")}
          type="button"
        >
          <span
            className={`dot-indicator ${item.has_kk ? "dot-green" : "dot-red"}`}
          ></span>
          Kartu Keluarga
        </button>
      </div>
    </div>
  );
}
