// src/components/ModalManager.jsx
"use client";

import React, { useState, useEffect } from "react";
import Modal from "@/components/Modal";

export default function ModalManager({ children }) {
  const [modalConfig, setModalConfig] = useState(null);

  useEffect(() => {
    Modal.initializeHelpers(setModalConfig);
  }, []);

  const handleClose = () => setModalConfig(null);

  const isOpen = !!modalConfig;

  return (
    <>
      {/* Tampilkan semua children dari RootLayout */}
      {children}

      {/* Tampilkan Komponen Modal */}
      <Modal
        isOpen={isOpen}
        type={modalConfig?.type}
        title={modalConfig?.title}
        message={modalConfig?.message}
        onConfirm={modalConfig?.onConfirm}
        onClose={handleClose}
      />
    </>
  );
}
