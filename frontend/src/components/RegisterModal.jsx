"use client";

import React, { useState, useEffect } from "react";
import { api } from "@/utils/config";
import Modal from "@/components/Modal";
import "@/styles/components/modal-edit-berkas-siswa.css";

export default function RegisterModal({ isOpen, onClose, onSuccess }) {
  const [role, setRole] = useState("admin");
  const [loading, setLoading] = useState(false);
  const [jabatanList, setJabatanList] = useState([]);
  const [loadingJabatan, setLoadingJabatan] = useState(false);

  // State Form Lengkap
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",

    // Profil Umum
    nama_lengkap: "",
    tempat_lahir: "",
    tanggal_lahir: "",
    jenis_kelamin: "L",

    // Khusus Guru
    nip_niy: "",
    no_hp: "",
    jabatan_ids: [], // Array ID Jabatan

    // Khusus Siswa
    induk: "",
    nisn: "",
  });

  const [feedback, setFeedback] = useState({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
  });

  // Reset form saat modal dibuka
  useEffect(() => {
    if (isOpen) {
      setRole("admin");
      setFormData({
        username: "",
        email: "",
        password: "",
        confirmPassword: "",
        nama_lengkap: "",
        tempat_lahir: "",
        tanggal_lahir: "",
        jenis_kelamin: "L",
        nip_niy: "",
        no_hp: "",
        jabatan_ids: [],
        induk: "",
        nisn: "",
      });
      setFeedback({ isOpen: false, type: "info", title: "", message: "" });
    }
  }, [isOpen]);

  // Fetch master jabatan dari API saat role guru aktif
  useEffect(() => {
    if (isOpen && role === "guru") {
      setLoadingJabatan(true);
      fetch(api("/master/jabatan"), {
        headers: {
          Accept: "application/json",
          ...(typeof window !== "undefined" && localStorage.getItem("token")
            ? { Authorization: `Bearer ${localStorage.getItem("token")}` }
            : {}),
        },
      })
        .then((res) => {
          if (!res.ok) throw new Error("Gagal mengambil data jabatan");
          return res.json();
        })
        .then((data) => {
          const list = Array.isArray(data) ? data : data?.data || [];
          setJabatanList(list);
        })
        .catch((err) => {
          console.error("Gagal fetch master jabatan:", err);
          setJabatanList([]);
        })
        .finally(() => {
          setLoadingJabatan(false);
        });
    }
  }, [isOpen, role]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Handler khusus Checkbox Jabatan
  const handleJabatanChange = (id) => {
    setFormData((prev) => {
      const currentIds = prev.jabatan_ids;
      if (currentIds.includes(id)) {
        // Jika sudah ada, hapus (uncheck)
        return {
          ...prev,
          jabatan_ids: currentIds.filter((item) => item !== id),
        };
      } else {
        // Jika belum ada, tambah (check)
        return { ...prev, jabatan_ids: [...currentIds, id] };
      }
    });
  };

  const closeFeedback = () => {
    setFeedback((prev) => ({ ...prev, isOpen: false }));
    if (feedback.type === "success") {
      onClose();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // 1. Validasi Password
    if (formData.password !== formData.confirmPassword) {
      setFeedback({
        isOpen: true,
        type: "error",
        title: "Gagal",
        message: "Konfirmasi password tidak cocok.",
      });
      setLoading(false);
      return;
    }
    if (formData.password.length < 6) {
      setFeedback({
        isOpen: true,
        type: "error",
        title: "Gagal",
        message: "Password minimal 6 karakter.",
      });
      setLoading(false);
      return;
    }

    // 2. Susun Payload Sesuai Backend
    let payload = {
      role: role,
      password: formData.password,
    };

    if (role === "admin") {
      payload.name = formData.username;
      payload.email = formData.email;
    } else if (role === "guru") {
      payload.name = formData.username; // Login pakai username
      payload.email = "";

      // Data Profil Guru
      payload.nama_lengkap = formData.nama_lengkap;
      payload.tempat_lahir = formData.tempat_lahir;
      payload.tanggal_lahir = formData.tanggal_lahir;
      payload.jenis_kelamin = formData.jenis_kelamin;

      // Data Baru Guru
      payload.nip_niy = formData.nip_niy;
      payload.no_hp = formData.no_hp;
      payload.jabatan_ids = formData.jabatan_ids; // Kirim Array ID [1, 3]
    } else if (role === "siswa") {
      payload.name = formData.nisn; // Login pakai NISN
      payload.email = "";

      // Data Profil Siswa
      payload.nisn = formData.nisn;
      payload.induk = formData.induk;
      payload.nama_lengkap = formData.nama_lengkap;
      payload.tempat_lahir = formData.tempat_lahir;
      payload.tanggal_lahir = formData.tanggal_lahir;
      payload.jenis_kelamin = formData.jenis_kelamin;
    }

    try {
      const res = await fetch(api("/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await res.json();

      if (!res.ok) throw new Error(result.error || "Gagal mendaftarkan user.");

      setFeedback({
        isOpen: true,
        type: "success",
        title: "Berhasil",
        message: `User ${role.toUpperCase()} berhasil ditambahkan!`,
      });
      if (onSuccess) onSuccess();
    } catch (err) {
      setFeedback({
        isOpen: true,
        type: "error",
        title: "Gagal",
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="modal-overlay">
        <div className="custom-modal-content">
          <div className="modal-header">
            <h2>Tambah Akun</h2>
            <button onClick={onClose} className="modal-close-btn">
              &times;
            </button>
          </div>

          <div className="modal-body">
            <div className="modal-body-inner">
              <form className="edit-form" onSubmit={handleSubmit}>
                {/* PILIHAN ROLE */}
                <label>Pilih Role</label>
                <div className="custom-select-wrapper">
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    disabled={loading}
                    style={{
                      width: "100%",
                      padding: "8px",
                      borderRadius: "5px",
                      border: "1px solid #ccc",
                      fontSize: "1rem",
                      backgroundColor: "#fff",
                    }}
                  >
                    <option value="admin">Admin</option>
                    <option value="guru">Guru</option>
                    <option value="siswa">Siswa</option>
                  </select>
                </div>

                {/* ================= FORM ADMIN ================= */}
                {role === "admin" && (
                  <>
                    <label>Username</label>
                    <input
                      type="text"
                      placeholder="Admin"
                      value={formData.username}
                      onChange={(e) => handleChange("username", e.target.value)}
                      required
                      disabled={loading}
                    />

                    <label>Email</label>
                    <input
                      type="email"
                      placeholder="admin@example.com"
                      value={formData.email}
                      onChange={(e) => handleChange("email", e.target.value)}
                      required
                      disabled={loading}
                    />
                  </>
                )}

                {/* ================= FORM GURU ================= */}
                {role === "guru" && (
                  <>
                    <div
                      className="form-row"
                      style={{ display: "flex", gap: "10px" }}
                    >
                      <div style={{ flex: 1 }}>
                        <label>Username</label>
                        <input
                          placeholder="jipau"
                          type="text"
                          value={formData.username}
                          onChange={(e) =>
                            handleChange("username", e.target.value)
                          }
                          required
                          disabled={loading}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label>NIP / NIY</label>
                        <input
                          type="text"
                          placeholder="51005980040021"
                          value={formData.nip_niy}
                          onChange={(e) =>
                            handleChange("nip_niy", e.target.value)
                          }
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <label>Nama Lengkap + Gelar</label>
                    <input
                      type="text"
                      placeholder="Ahmad Fauzi, S.Pd"
                      value={formData.nama_lengkap}
                      onChange={(e) =>
                        handleChange("nama_lengkap", e.target.value)
                      }
                      required
                      disabled={loading}
                    />

                    <div
                      className="form-row"
                      style={{ display: "flex", gap: "10px" }}
                    >
                      <div style={{ flex: 1 }}>
                        <label>Tempat Lahir</label>
                        <input
                          placeholder="Banyuwangi"
                          type="text"
                          value={formData.tempat_lahir}
                          onChange={(e) =>
                            handleChange("tempat_lahir", e.target.value)
                          }
                          required
                          disabled={loading}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label>Tgl Lahir</label>
                        <input
                          style={{ flex: 1 }}
                          type="date"
                          value={formData.tanggal_lahir}
                          onChange={(e) =>
                            handleChange("tanggal_lahir", e.target.value)
                          }
                          required
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <div
                      className="form-row"
                      style={{ display: "flex", gap: "10px" }}
                    >
                      <div style={{ flex: 1 }}>
                        <label>Nomor Hp</label>
                        <input
                          type="text"
                          placeholder="085 xxx xxx xxx"
                          value={formData.no_hp}
                          onChange={(e) =>
                            handleChange("no_hp", e.target.value)
                          }
                          disabled={loading}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label>Jenis Kelamin</label>
                        <select
                          style={{ height: "35px" }}
                          value={formData.jenis_kelamin}
                          onChange={(e) =>
                            handleChange("jenis_kelamin", e.target.value)
                          }
                          disabled={loading}
                        >
                          <option value="L">Laki-laki</option>
                          <option value="P">Perempuan</option>
                        </select>
                      </div>
                    </div>

                    {/* MULTI SELECT JABATAN */}
                    <label>Jabatan / Tugas Tambahan</label>
                    <div className="radio-group">
                      <small style={{ color: "#666" }}>
                        * Bisa pilih lebih dari satu
                      </small>
                      {loadingJabatan ? (
                        <div style={{ padding: "8px 0", color: "#666", fontSize: "0.9rem" }}>
                          Memuat daftar jabatan...
                        </div>
                      ) : jabatanList.length === 0 ? (
                        <div style={{ padding: "8px 0", color: "#666", fontSize: "0.9rem" }}>
                          Tidak ada data jabatan tersedia.
                        </div>
                      ) : (
                        jabatanList.map((pos) => {
                          const id = pos.id ?? pos.ID;
                          const name = pos.nama_jabatan ?? pos.name;
                          return (
                            <label key={id} className="checkbox-label">
                              <input
                                type="checkbox"
                                checked={formData.jabatan_ids.includes(id)}
                                onChange={() => handleJabatanChange(id)}
                                disabled={loading}
                                style={{ marginRight: "8px", width: "auto" }}
                              />
                              {name}
                            </label>
                          );
                        })
                      )}
                    </div>
                  </>
                )}

                {/* ================= FORM SISWA ================= */}
                {role === "siswa" && (
                  <>
                    <div
                      className="form-row"
                      style={{ display: "flex", gap: "10px" }}
                    >
                      <div style={{ flex: 1 }}>
                        <label>No. Induk</label>
                        <input
                          type="text"
                          placeholder="Nomor Induk"
                          value={formData.induk}
                          onChange={(e) =>
                            handleChange("induk", e.target.value)
                          }
                          required
                          disabled={loading}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label>NISN (Untuk Login)</label>
                        <input
                          type="text"
                          placeholder="Nomor NISN"
                          value={formData.nisn}
                          onChange={(e) =>
                            handleChange(
                              "nisn",
                              e.target.value.replace(/\D/g, "")
                            )
                          }
                          maxLength={10}
                          required
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <label>Nama Lengkap (Sesuai Ijazah)</label>
                    <input
                      type="text"
                      placeholder="Nama Lengkap Siswa"
                      value={formData.nama_lengkap}
                      onChange={(e) =>
                        handleChange("nama_lengkap", e.target.value)
                      }
                      required
                      disabled={loading}
                    />

                    <div
                      className="form-row"
                      style={{ display: "flex", gap: "10px" }}
                    >
                      <div style={{ flex: 2 }}>
                        <label>Tempat Lahir</label>
                        <input
                          type="text"
                          value={formData.tempat_lahir}
                          onChange={(e) =>
                            handleChange("tempat_lahir", e.target.value)
                          }
                          required
                          disabled={loading}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label>Tgl Lahir</label>
                        <input
                          type="date"
                          value={formData.tanggal_lahir}
                          onChange={(e) =>
                            handleChange("tanggal_lahir", e.target.value)
                          }
                          required
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <label>Jenis Kelamin</label>
                    <select
                      style={{
                        height: "40px",
                        width: "100%",
                        padding: "0 10px",
                        borderRadius: "5px",
                        border: "1px solid #ccc",
                      }}
                      value={formData.jenis_kelamin}
                      onChange={(e) =>
                        handleChange("jenis_kelamin", e.target.value)
                      }
                      disabled={loading}
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </>
                )}

                {/* ================= PASSWORD ================= */}
                <div
                  className="form-row"
                  style={{ display: "flex", gap: "10px" }}
                >
                  <div style={{ flex: 1 }}>
                    <label>Password</label>
                    <input
                      type="password"
                      placeholder="Min 6 karakter"
                      value={formData.password}
                      onChange={(e) => handleChange("password", e.target.value)}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label>Ulangi Password</label>
                    <input
                      type="password"
                      placeholder="Konfirmasi"
                      value={formData.confirmPassword}
                      onChange={(e) =>
                        handleChange("confirmPassword", e.target.value)
                      }
                      required
                      disabled={loading}
                    />
                  </div>
                </div>
              </form>
            </div>
          </div>

          <div className="modal-footer">
            <button className="btn-cancel" onClick={onClose} disabled={loading}>
              Batal
            </button>
            <button
              className="btn-save"
              onClick={handleSubmit}
              disabled={loading}
            >
              {loading ? "Menyimpan..." : "Daftar"}
            </button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={feedback.isOpen}
        type={feedback.type}
        title={feedback.title}
        message={feedback.message}
        onClose={closeFeedback}
      />
    </>
  );
}
