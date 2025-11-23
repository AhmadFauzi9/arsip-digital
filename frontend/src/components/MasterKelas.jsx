// src/components/MasterKelas.jsx
"use client";

import React, { useEffect, useState } from "react";
import { makeAuthenticatedRequest, api } from "@/utils/auth";
import Modal, { safeOpenModal, safeCloseModal } from "./Modal";

export default function MasterKelasSection({ onSuccess, onError }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newKelas, setNewKelas] = useState("");
  const [saving, setSaving] = useState(false);

  const [modalState, setModalState] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // hanya 1 entri editMap aktif: { [id]: "value" }
  const [editMap, setEditMap] = useState({});

  useEffect(() => {
    Modal.initializeHelpers(setModalState);
    fetchList();
  }, []);

  const handleError = (err, defaultMessage) => {
    let errorMessage = defaultMessage;
    const errString = JSON.stringify(err).toLowerCase();

    if (
      errString.includes("conflict") ||
      errString.includes("duplicate") ||
      errString.includes("already exists")
    ) {
      errorMessage = err.message || "Nama kelas sudah terdaftar.";
      safeOpenModal("error", errorMessage, "Gagal Menambahkan/Mengubah Kelas");
      return;
    }

    console.error("API error:", err);
    onError?.(err);
  };

  async function fetchList() {
    setLoading(true);
    try {
      const res = await makeAuthenticatedRequest(api("/master/kelas"), {
        method: "GET",
      });

      let arr = [];
      if (Array.isArray(res)) arr = res;
      else if (Array.isArray(res?.data)) arr = res.data;
      else if (typeof res === "object") {
        const maybeArray = Object.values(res).find((v) => Array.isArray(v));
        if (maybeArray) arr = maybeArray;
      }

      arr = arr.map((it, index) => ({
        id: it.id ?? it.ID ?? it.Id ?? Number(it.id) ?? index + 1, // fallback aman
        nama_kelas: (it.NamaKelas ?? it.nama_kelas ?? it.nama) || "",
      }));

      setItems(arr);
    } catch (err) {
      console.error("fetch master kelas error:", err);
      onError?.(err);
    } finally {
      setLoading(false);
    }
  }

  async function addKelas(e) {
    e.preventDefault();
    const namaKelasBaru = newKelas.trim().toUpperCase();
    if (!namaKelasBaru) return;

    const isDuplicate = items.some(
      (item) => item.nama_kelas.toUpperCase() === namaKelasBaru
    );
    if (isDuplicate) {
      safeOpenModal(
        "error",
        `Kelas ${namaKelasBaru} sudah terdaftar.`,
        "Gagal Menambahkan Kelas"
      );
      return;
    }

    setSaving(true);
    try {
      const payload = { nama_kelas: namaKelasBaru };
      await makeAuthenticatedRequest(api("/master/kelas"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await fetchList();
      setNewKelas("");
      onSuccess?.("Kelas berhasil ditambahkan");
    } catch (err) {
      handleError(err, "Gagal menambahkan kelas. Mohon coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(it) {
    // hanya aktifkan 1 editMap
    setEditMap({ [it.id]: it.nama_kelas });
  }

  function cancelEdit() {
    setEditMap({});
  }

  const handleEditChange = (id, value) => {
    setEditMap({ [id]: value });
  };

  async function saveEdit(id) {
    const newValue = editMap[id]?.trim().toUpperCase();
    if (!newValue) return;

    const original = items.find((it) => it.id === id);
    if (!original) return;

    if (newValue === original.nama_kelas.toUpperCase()) {
      cancelEdit();
      return;
    }

    const isDuplicate = items.some(
      (it) => it.id !== id && it.nama_kelas.toUpperCase() === newValue
    );
    if (isDuplicate) {
      safeOpenModal(
        "error",
        `Kelas ${newValue} sudah terdaftar.`,
        "Gagal Mengubah Kelas"
      );
      return;
    }

    try {
      const payload = { nama_kelas: newValue };
      await makeAuthenticatedRequest(api(`/master/kelas/${id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await fetchList();
      cancelEdit();
      onSuccess?.("Kelas berhasil diperbarui");
    } catch (err) {
      handleError(err, "Gagal memperbarui kelas. Mohon coba lagi.");
    }
  }

  async function deleteKelas(id) {
    const nama = items.find((it) => it.id === id)?.nama_kelas || "";
    safeOpenModal(
      "confirm",
      `Apakah Anda yakin ingin menghapus kelas ${nama}?`,
      "Konfirmasi Hapus",
      async () => {
        safeCloseModal();
        try {
          await makeAuthenticatedRequest(api(`/master/kelas/${id}`), {
            method: "DELETE",
          });
          setItems((prev) => prev.filter((it) => it.id !== id));
          onSuccess?.("Kelas dihapus");
        } catch (err) {
          onError?.(err);
        }
      }
    );
  }

  return (
    <>
      <section className="master-section">
        <div className="card-header">
          <h2>Master Kelas</h2>
          <span>
            Setting nama untuk filter kelas. Contoh: 9A, 9B, XII MIPA 1, XII IPS
            2, dsb.
          </span>
        </div>

        <form id="formKelas" onSubmit={addKelas}>
          <input
            type="text"
            placeholder="Nama kelas baru (misal: XII MIPA 1)"
            className="form-control"
            value={newKelas}
            onChange={(e) => setNewKelas(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-success"
            disabled={saving || !newKelas}
          >
            {saving ? "Menyimpan..." : "Tambah"}
          </button>
        </form>

        {loading ? (
          <p>Loading kelas...</p>
        ) : items.length === 0 ? (
          <p>Tidak ada data kelas.</p>
        ) : (
          <table className="table table-sm">
            <thead>
              <tr>
                <th>No</th>
                <th>Kelas</th>
                <th colSpan="2">Aksi</th>
              </tr>
            </thead>
            <tbody className="kelasList">
              {items.map((it, idx) => {
                const isEditing = editMap[it.id] !== undefined;
                return (
                  <tr key={`kelas-${it.id}`}>
                    <td>{idx + 1}</td>
                    <td>
                      {isEditing ? (
                        <input
                          type="text"
                          className="form-control"
                          value={editMap[it.id]}
                          onChange={(e) =>
                            handleEditChange(it.id, e.target.value)
                          }
                        />
                      ) : (
                        it.nama_kelas
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            className="btn-edit"
                            onClick={() => saveEdit(it.id)}
                            disabled={saving}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn-cancel-table"
                            onClick={() => cancelEdit()}
                            disabled={saving}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn-edit"
                            onClick={() => startEdit(it)}
                            disabled={Object.keys(editMap).length > 0}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => deleteKelas(it.id)}
                            disabled={saving}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <Modal
        isOpen={modalState.isOpen}
        type={modalState.type}
        title={modalState.title}
        message={modalState.message}
        onClose={safeCloseModal}
        onConfirm={modalState.onConfirm}
      />
    </>
  );
}
