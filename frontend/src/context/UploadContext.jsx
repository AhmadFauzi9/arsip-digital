// src/context/UploadContext.jsx
"use client";

import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
} from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";
import FloatingProgressBar from "@/components/FloatingProgressBar";
import Modal from "@/components/Modal";

const UploadContext = createContext();

export const UploadProvider = ({ children }) => {
  // --- STATE GLOBAL ---
  const [progressState, setProgressState] = useState({
    isVisible: false,
    percentage: 0,
    status: "idle",
    stats: { sukses: 0, gagal: 0, total: 0 },
    batchId: null,
  });

  // === DUMMY Untuk Setting Style ===
  // const [progressState, setProgressState] = useState({
  //   isVisible: true, // <--- UBAH JADI TRUE (Agar muncul terus)
  //   percentage: 65, // <--- ISI ANGKA CONTOH (Misal 65%)
  //   status: "processing", // <--- STATUS PROCESSING
  //   stats: { sukses: 30, gagal: 2, total: 50 }, // <--- DATA DUMMY
  //   batchId: "test_batch",
  // });

  const [resultModal, setResultModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
  });

  const pollingRef = useRef(null);

  // --- LOGIKA POLLING ---
  const startMonitoring = (batchId) => {
    // Reset state & Tampilkan Bar
    setProgressState({
      isVisible: true,
      percentage: 0,
      status: "processing",
      stats: { sukses: 0, gagal: 0, total: 0 },
      batchId: batchId,
    });

    if (pollingRef.current) clearInterval(pollingRef.current);

    pollingRef.current = setInterval(async () => {
      try {
        const response = await makeAuthenticatedRequest(
          api(`/ijazah/batch_status/${batchId}`),
          { method: "GET" }
        );

        setProgressState((prev) => ({
          ...prev,
          percentage: response.percentage || 0,
          status: response.status,
          stats: {
            sukses: response.files_sukses || 0,
            gagal: response.files_gagal || 0,
            total: response.total_files || 0,
          },
        }));

        if (response.status === "completed") {
          clearInterval(pollingRef.current);
          handleCompletion(response);
        }
      } catch (error) {
        console.error("Global polling error:", error);
        if (error?.response?.status === 404) {
          clearInterval(pollingRef.current);
          setProgressState((prev) => ({ ...prev, isVisible: false }));
        }
      }
    }, 2000);
  };

  const handleCompletion = (response) => {
    const sukses = response.files_sukses || 0;
    const gagal = response.files_gagal || 0;

    // Sembunyikan progress bar setelah delay sedikit (opsional)
    // setProgressState(prev => ({ ...prev, isVisible: false }));

    if (gagal > 0) {
      setResultModal({
        isOpen: true,
        type: "warning",
        title: "Upload Selesai (Ada Gagal)",
        message: `Proses selesai.\n\n✅ Sukses: ${sukses}\n❌ Gagal: ${gagal}\n\nDetail file yang gagal (biasanya karena Duplikat NISN) dapat dilihat di menu **Log Upload Ijazah**.`,
      });
    } else {
      setResultModal({
        isOpen: true,
        type: "success",
        title: "Upload Berhasil",
        message: `Selesai! ${sukses} file berhasil diunggah.`,
      });
    }
  };

  const closeProgressBar = () => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    setProgressState((prev) => ({ ...prev, isVisible: false }));
  };

  const closeResultModal = () => {
    setResultModal((prev) => ({ ...prev, isOpen: false }));
  };

  // Cleanup saat browser refresh/tutup tab
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  return (
    <UploadContext.Provider value={{ startMonitoring }}>
      {children}

      {/* --- KOMPONEN UI GLOBAL --- */}
      {/* Ini akan selalu muncul di atas halaman manapun */}

      <FloatingProgressBar
        isVisible={progressState.isVisible}
        progress={progressState.percentage}
        status={progressState.status}
        stats={progressState.stats}
        onClose={closeProgressBar}
      />

      <Modal
        isOpen={resultModal.isOpen}
        type={resultModal.type}
        title={resultModal.title}
        message={resultModal.message}
        onClose={closeResultModal}
      />
    </UploadContext.Provider>
  );
};

export const useUpload = () => useContext(UploadContext);
