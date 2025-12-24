---
sidebar_position: 57
title: Context Upload (Monitoring Batch Global)
sidebar_label: UploadContext.jsx
slug: Arsip-Digital/frontend/src/context/UploadContext
---

## 🎯 Peran File Ini

<Highlight>**File Path:** `frontend/src/context/UploadContext.jsx`</Highlight>

`UploadContext.jsx` adalah **sistem monitoring global** untuk upload batch (Ijazah / SKL).

Komponen yang memulai batch (misalnya `UploadBatchForm.jsx`) cukup memanggil:

- `startMonitoring(batchId, type)`

Setelah itu:

- polling dilakukan di background oleh context
- progress ditampilkan melalui `FloatingProgressBar`
- hasil akhir ditampilkan via `Modal`
- halaman arsip otomatis di-refresh melalui event custom:
  - `reloadArsipIjazah` atau `reloadArsipSKL`

---

## 🧩 API Context

Provider menyediakan:

- `startMonitoring(batchId, type = "ijazah")`

Hook:

- `useUpload()`

---

## 🔁 Mekanisme Polling

- Interval berjalan setiap **2 detik**.
- Endpoint ditentukan berdasarkan `type`:

| type     | Endpoint                        |
| -------- | ------------------------------- |
| `ijazah` | `/ijazah/batch_status/:batchId` |
| `skl`    | `/skl/batch_status/:batchId`    |

Request dilakukan via `makeAuthenticatedRequest(api(endpoint), { method: "GET" })`.

Response dipetakan ke state:

- `percentage` ⟵ `response.percentage`
- `status` ⟵ `response.status`
- `stats.sukses` ⟵ `files_sukses`
- `stats.gagal` ⟵ `files_gagal`
- `stats.total` ⟵ `total_files`

Jika `response.status === "completed"`:

- polling berhenti
- `handleCompletion(response, type)` dipanggil

---

## ✅ Saat Selesai: Trigger Refresh + Modal Hasil

`handleCompletion(...)`:

1. Dispatch event:

- `reloadArsipSKL` jika `type === "skl"`
- `reloadArsipIjazah` jika selain itu

2. Tampilkan modal:

- jika `gagal > 0` → warning + arahan cek menu log
- jika `gagal === 0` → success

---

## 🧯 Handling Error / Expired Batch

Jika polling mendapat `404` (batch id tidak ditemukan / expired):

- polling dihentikan
- progress bar disembunyikan

---

## 🖼️ UI yang Dirender oleh Provider

Provider merender UI global:

- `<FloatingProgressBar ... />`
- `<Modal ... />`

Jadi consumer hanya perlu memanggil `startMonitoring()`.

---

## ✅ Full Code (Sumber Utuh)

```jsx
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
    type: "ijazah", // Default type 'ijazah' | 'skl'
  });

  const [resultModal, setResultModal] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
  });

  const pollingRef = useRef(null);

  // --- LOGIKA POLLING (Updated: Terima parameter 'type') ---
  const startMonitoring = (batchId, type = "ijazah") => {
    // Reset state & Tampilkan Bar
    setProgressState({
      isVisible: true,
      percentage: 0,
      status: "processing",
      stats: { sukses: 0, gagal: 0, total: 0 },
      batchId: batchId,
      type: type, // Simpan tipe upload
    });

    if (pollingRef.current) clearInterval(pollingRef.current);

    pollingRef.current = setInterval(async () => {
      try {
        // Tentukan endpoint berdasarkan tipe
        const endpoint =
          type === "skl"
            ? `/skl/batch_status/${batchId}`
            : `/ijazah/batch_status/${batchId}`;

        const response = await makeAuthenticatedRequest(api(endpoint), {
          method: "GET",
        });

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
          handleCompletion(response, type);
        }
      } catch (error) {
        console.error(`Global polling error (${type}):`, error);
        // 404 handling
        if (error?.response?.status === 404) {
          clearInterval(pollingRef.current);
          setProgressState((prev) => ({ ...prev, isVisible: false }));
        }
      }
    }, 2000);
  };

  const handleCompletion = (response, type) => {
    const sukses = response.files_sukses || 0;
    const gagal = response.files_gagal || 0;

    // >>> TRIGGER EVENT REFRESH BERDASARKAN TIPE <<<
    if (typeof window !== "undefined") {
      if (type === "skl") {
        window.dispatchEvent(new CustomEvent("reloadArsipSKL"));
      } else {
        window.dispatchEvent(new CustomEvent("reloadArsipIjazah"));
      }
    }
    // ==============================================

    const logMenuName = type === "skl" ? "Log Upload SKL" : "Log Upload Ijazah";

    if (gagal > 0) {
      setResultModal({
        isOpen: true,
        type: "warning",
        title: `Upload ${type.toUpperCase()} Selesai (Ada Gagal)`,
        message: `Proses selesai.\n\n✅ Sukses: ${sukses}\n❌ Gagal: ${gagal}\n\nDetail file yang gagal (biasanya karena Duplikat NISN) dapat dilihat di menu **${logMenuName}**.`,
      });
    } else {
      setResultModal({
        isOpen: true,
        type: "success",
        title: `Upload ${type.toUpperCase()} Berhasil`,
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

  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  return (
    <UploadContext.Provider value={{ startMonitoring }}>
      {children}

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
```
