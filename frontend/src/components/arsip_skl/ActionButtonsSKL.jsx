// FILE: src/components/ActionButtonsSKL.jsx
"use client";

import React from "react";
import { getAuthToken } from "@/utils/auth";
import { resetFiltersAndDom } from "@/utils/filterAndSort";
import {
  safeOpenModal,
  safeCloseModal,
  buatPesanModal,
} from "@/components/Modal";
import { useUser } from "@/context/UserContext";

export default function ActionButtonsSKL({
  item,
  context = "archive",
  onActionSuccess = () => {},
}) {
  const { user, role, loading } = useUser();
  const storageTypeVal = item.StorageType || item.storage_type || "";

  const handleDetail = async (it) => {
    const token = getAuthToken();
    const filename = encodeURIComponent(it.NamaFile || "skl.pdf");
    window.open(`/api/skl/view/${it.ID}/${filename}?auth=${token}`, "_blank");
  };

  const handleDownload = async (it) => {
    const token = getAuthToken();
    const res = await fetch(`/api/skl/download/${it.ID}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    const dispo = res.headers.get("Content-Disposition") || "";
    let filename = "skl.pdf";
    const utf8Match = dispo.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match && utf8Match[1]) filename = decodeURIComponent(utf8Match[1]);
    else {
      const plainMatch = dispo.match(/filename="([^"]+)"/i);
      if (plainMatch && plainMatch[1]) filename = plainMatch[1];
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleTrash = async (it) => {
    const token = getAuthToken();
    const res = await fetch(`/api/skl/delete/${it.ID}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
  };

  const handleRestore = async (it) => {
    const token = getAuthToken();
    const res = await fetch(`/api/skl/restore/${it.ID}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
  };

  const handlePermanentDelete = async (it) => {
    const token = getAuthToken();
    const res = await fetch(`/api/skl/delete/permanent/${it.ID}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
  };

  const handleEdit = (it) => {
    // dispatch custom event so parent page can open edit modal (keeps parity dengan ArsipIjazahPage)
    window.dispatchEvent(new CustomEvent("openEditSKL", { detail: it }));
  };

  // reusable async wrapper (sama pola dengan ActionButtons.jsx)
  const handleAsyncAction = async (
    loadingMessage,
    actionPromise,
    successModal,
    triggerSuccessCallback = true
  ) => {
    try {
      safeOpenModal("loading", loadingMessage);
      await actionPromise;
      safeCloseModal();
      if (triggerSuccessCallback) {
        resetFiltersAndDom();
        try {
          onActionSuccess();
        } catch (e) {
          console.warn("onActionSuccess error:", e);
        }
      }
      if (successModal)
        safeOpenModal("info", successModal.message, successModal.title);
    } catch (err) {
      safeCloseModal();
      safeOpenModal(
        "error",
        err?.message || "Terjadi kesalahan.",
        "Peringatan"
      );
    }
  };

  if (context === "trash") {
    return (
      <td className="btn-action">
        <button
          title="Restore"
          className="btn-restore"
          onClick={() =>
            safeOpenModal(
              "confirm",
              buatPesanModal("Pulihkan data", item.NamaSiswa, " ?"),
              "Konfirmasi",
              async () => {
                try {
                  safeOpenModal("loading", "Memulihkan...");
                  await handleRestore(item);
                  safeCloseModal();
                  resetFiltersAndDom();
                  onActionSuccess();
                  safeOpenModal(
                    "info",
                    "Data berhasil dipulihkan.",
                    "Berhasil"
                  );
                } catch (err) {
                  safeCloseModal();
                  safeOpenModal(
                    "error",
                    err?.message || "Data gagal dipulihkan.",
                    "Peringatan"
                  );
                }
              }
            )
          }
          data-id={item.ID}
        >
          <img src="/icons/restore-green.svg" alt="Restore" />
        </button>

        <button
          title="Permanent Delete"
          className="btn-delete"
          onClick={() =>
            safeOpenModal(
              "confirm",
              buatPesanModal("Hapus permanen ", item.NamaSiswa, " ?"),
              "Konfirmasi",
              async () => {
                try {
                  safeOpenModal("loading", "Menghapus permanen...");
                  await handlePermanentDelete(item);
                  safeCloseModal();
                  resetFiltersAndDom();
                  onActionSuccess();
                  safeOpenModal(
                    "info",
                    "Data berhasil dihapus permanen.",
                    "Berhasil"
                  );
                } catch (err) {
                  safeCloseModal();
                  safeOpenModal(
                    "error",
                    err?.message || "Gagal menghapus permanen.",
                    "Peringatan"
                  );
                }
              }
            )
          }
          data-id={item.ID}
        >
          <img src="/icons/delete-red.svg" alt="Delete Permanent" />
        </button>
      </td>
    );
  }

  // default archive actions
  return (
    <td className="btn-action">
      {/* VIEW */}
      <button
        title="View"
        className="btn-view"
        onClick={async () => {
          try {
            safeOpenModal("loading", "Membuka file...");
            await handleDetail(item);
            safeCloseModal();
          } catch (err) {
            safeCloseModal();
            safeOpenModal(
              "error",
              err?.message || "Gagal membuka file.",
              "Peringatan"
            );
          }
        }}
        data-id={item.ID}
        data-file={item.DriveFileID}
        data-storage={storageTypeVal}
        data-link={item.LinkDrive || ""}
      >
        <img src="/icons/view-eye-black.svg" alt="View" />
      </button>

      {/* EDIT */}
      <button
        title="Edit"
        className="btn-edit"
        onClick={() => handleEdit(item)}
        data-id={item.ID}
      >
        <img src="/icons/edit-blue.svg" alt="Edit" />
      </button>

      {/* DOWNLOAD */}
      <button
        title="Download"
        className="btn-download"
        onClick={async () => {
          try {
            await handleAsyncAction(
              "Sedang menyiapkan file.",
              handleDownload(item),
              { message: "File berhasil diunduh.", title: "Berhasil" },
              false
            );
          } catch (err) {
            /* handled inside wrapper */
          }
        }}
        data-id={item.ID}
        data-file={item.DriveFileID}
        data-storage={storageTypeVal}
        data-link={item.LinkDrive || ""}
      >
        <img src="/icons/download-green.svg" alt="Download" />
      </button>

      {/* DELETE */}
      {(role === "superuser" || role === "admin") && (
        <button
          title="Delete"
          className="btn-delete"
          onClick={() =>
            safeOpenModal(
              "confirm",
              buatPesanModal("Yakin hapus data", item.NamaSiswa, " ?"),
              "Konfirmasi",
              async () => {
                try {
                  safeOpenModal("loading", "Memindahkan ke trash...");
                  await handleTrash(item);
                  resetFiltersAndDom();
                  onActionSuccess();
                  safeOpenModal(
                    "info",
                    buatPesanModal(
                      "Data",
                      item.NamaSiswa,
                      " berhasil dihapus."
                    ),
                    "Berhasil"
                  );
                } catch (err) {
                  safeOpenModal(
                    "error",
                    err?.message || "Gagal memindahkan arsip.",
                    "Peringatan"
                  );
                }
              }
            )
          }
          data-id={item.ID}
          data-file={item.DriveFileID}
          data-storage={storageTypeVal}
          data-link={item.LinkDrive || ""}
        >
          <img src="/icons/delete-red.svg" alt="Delete" />
        </button>
      )}
    </td>
  );
}
