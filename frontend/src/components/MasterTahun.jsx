// src/components/MasterTahun.jsx
"use client";

import React, { useEffect, useState } from "react";
import { makeAuthenticatedRequest, api } from "@/utils/auth";
import Modal, { safeOpenModal, safeCloseModal } from "./Modal";

const tahunRegex = /^\d{4}-\d{4}$/;

export default function MasterTahunSection({ onSuccess, onError }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newTahun, setNewTahun] = useState("");
  const [saving, setSaving] = useState(false);

  const [modalState, setModalState] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: null,
  });

  // hanya 1 entri edit aktif { [id]: "value" }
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
      errorMessage = err.message || "Tahun sudah terdaftar.";
      safeOpenModal("error", errorMessage, "Gagal Menambahkan/Mengubah Tahun");
      return;
    }

    console.error("API error:", err);
    onError?.(err);
  };

  async function fetchList() {
    setLoading(true);
    try {
      const res = await makeAuthenticatedRequest(api("/master/tahun"), {
        method: "GET",
      });

      let arr = [];
      if (Array.isArray(res)) arr = res;
      else if (Array.isArray(res?.data)) arr = res.data;
      else if (Array.isArray(res?.tahun)) arr = res.tahun;
      else if (typeof res === "object") {
        const maybeArray = Object.values(res).find((v) => Array.isArray(v));
        if (maybeArray) arr = maybeArray;
      }

      arr = arr.map((it, index) => ({
        id: it.id ?? it.ID ?? it.Id ?? index + 1,
        nama_tahun: (it.NamaTahun ?? it.nama_tahun ?? it.nama) || "",
      }));

      setItems(arr);
    } catch (err) {
      handleError(err, "Gagal memuat daftar tahun.");
    } finally {
      setLoading(false);
    }
  }

  async function addTahun(e) {
    e.preventDefault();
    const candidate = newTahun.trim().replace(/\//g, "-").toUpperCase();

    if (!tahunRegex.test(candidate)) {
      safeOpenModal(
        "error",
        "Format tahun tidak valid. Gunakan YYYY-YYYY.",
        "Format Salah"
      );
      return;
    }

    const [aStr, bStr] = candidate.split("-");
    const a = parseInt(aStr, 10);
    const b = parseInt(bStr, 10);
    if (!(b === a + 1)) {
      safeOpenModal(
        "error",
        "Tahun kedua harus merupakan tahun pertama + 1.",
        "Format Tahun Salah"
      );
      return;
    }

    const isDuplicate = items.some(
      (item) => item.nama_tahun.toUpperCase() === candidate
    );
    if (isDuplicate) {
      safeOpenModal(
        "error",
        `Tahun ${candidate} sudah terdaftar.`,
        "Gagal Menambahkan Tahun"
      );
      return;
    }

    setSaving(true);
    try {
      const payload = { nama_tahun: candidate };
      await makeAuthenticatedRequest(api("/master/tahun"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await fetchList();
      setNewTahun("");
      onSuccess?.("Tahun berhasil ditambahkan");
    } catch (err) {
      handleError(err, "Gagal menambahkan tahun. Mohon coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(it) {
    setEditMap({ [it.id]: it.nama_tahun });
  }

  function cancelEdit() {
    setEditMap({});
  }

  const handleEditChange = (id, value) => {
    setEditMap({ [id]: value });
  };

  async function saveEdit(id) {
    const newValue = editMap[id]?.trim().replace(/\//g, "-").toUpperCase();
    if (!newValue) return;

    const original = items.find((it) => it.id === id);
    if (!original) return;

    if (newValue === original.nama_tahun.toUpperCase()) {
      cancelEdit();
      return;
    }

    if (!tahunRegex.test(newValue)) {
      safeOpenModal(
        "error",
        "Format tahun tidak valid. Gunakan YYYY-YYYY.",
        "Format Salah"
      );
      return;
    }

    const [aStr, bStr] = newValue.split("-");
    const a = parseInt(aStr, 10);
    const b = parseInt(bStr, 10);
    if (!(b === a + 1)) {
      safeOpenModal(
        "error",
        "Tahun kedua harus merupakan tahun pertama + 1.",
        "Format Tahun Salah"
      );
      return;
    }

    const isDuplicate = items.some(
      (it) => it.id !== id && it.nama_tahun.toUpperCase() === newValue
    );
    if (isDuplicate) {
      safeOpenModal(
        "error",
        `Tahun ${newValue} sudah terdaftar.`,
        "Gagal Mengubah Tahun"
      );
      return;
    }

    try {
      const payload = { nama_tahun: newValue };
      await makeAuthenticatedRequest(api(`/master/tahun/${id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await fetchList();
      cancelEdit();
      onSuccess?.("Tahun berhasil diperbarui");
    } catch (err) {
      handleError(err, "Gagal memperbarui tahun. Mohon coba lagi.");
    }
  }

  async function deleteTahun(id) {
    const nama = items.find((it) => it.id === id)?.nama_tahun || "";
    safeOpenModal(
      "confirm",
      `Apakah Anda yakin ingin menghapus tahun ${nama}?`,
      "Konfirmasi Hapus",
      async () => {
        safeCloseModal();
        try {
          await makeAuthenticatedRequest(api(`/master/tahun/${id}`), {
            method: "DELETE",
          });
          setItems((prev) => prev.filter((it) => it.id !== id));
          onSuccess?.("Tahun dihapus");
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
          <h2>Master Tahun Angkatan</h2>
          <span>
            Setting nama untuk filter tahun kelulusan. Contoh: 2024-2025,
            2025-2026, dst.
          </span>
        </div>

        <form id="formTahun" onSubmit={addTahun}>
          <input
            type="text"
            placeholder="Contoh: 2024-2025"
            className="form-control"
            value={newTahun}
            onChange={(e) => setNewTahun(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-success"
            disabled={saving || !newTahun}
          >
            {saving ? "Menyimpan..." : "Tambah"}
          </button>
        </form>

        {loading ? (
          <p>Loading tahun...</p>
        ) : items.length === 0 ? (
          <p>Tidak ada data tahun.</p>
        ) : (
          <table className="table table-sm">
            <thead>
              <tr>
                <th>No</th>
                <th>Tahun</th>
                <th colSpan="2">Aksi</th>
              </tr>
            </thead>
            <tbody className="tahunList">
              {items.map((it, idx) => {
                const isEditing = editMap[it.id] !== undefined;
                return (
                  <tr key={`tahun-${it.id}`}>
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
                        it.nama_tahun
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
                            onClick={() => deleteTahun(it.id)}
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
