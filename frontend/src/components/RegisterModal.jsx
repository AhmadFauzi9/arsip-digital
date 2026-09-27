"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { api } from "@/utils/config";
import Modal from "@/components/Modal";
import "@/styles/components/modal-edit-berkas-siswa.css";

export default function RegisterModal({ isOpen, onClose, onSuccess }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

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

  if (!isOpen || !mounted) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
          onClick={onClose}
        />

        {/* Dialog Content */}
        <div className="relative glass-card bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl max-w-lg w-full p-0 overflow-hidden border border-white/50 animate-in zoom-in-95 duration-200 z-10 max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#23225a] to-indigo-600 p-5 text-white flex items-center justify-between">
            <h2 className="text-lg font-bold text-white tracking-wide">Tambah Akun</h2>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white text-2xl leading-none cursor-pointer"
            >
              &times;
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-4 bg-white/90 backdrop-blur overflow-y-auto flex-1">
            <form id="registerForm" onSubmit={handleSubmit} className="space-y-4">
              {/* PILIHAN ROLE */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Pilih Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  disabled={loading}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                >
                  <option value="admin">Admin</option>
                  <option value="guru">Guru</option>
                  <option value="siswa">Siswa</option>
                </select>
              </div>

              {/* ================= FORM ADMIN ================= */}
              {role === "admin" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Username
                    </label>
                    <input
                      type="text"
                      placeholder="Admin"
                      value={formData.username}
                      onChange={(e) => handleChange("username", e.target.value)}
                      required
                      disabled={loading}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Email
                    </label>
                    <input
                      type="email"
                      placeholder="admin@example.com"
                      value={formData.email}
                      onChange={(e) => handleChange("email", e.target.value)}
                      required
                      disabled={loading}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                    />
                  </div>
                </>
              )}

              {/* ================= FORM GURU ================= */}
              {role === "guru" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Username
                      </label>
                      <input
                        placeholder="jipau"
                        type="text"
                        value={formData.username}
                        onChange={(e) =>
                          handleChange("username", e.target.value)
                        }
                        required
                        disabled={loading}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        NIP / NIY
                      </label>
                      <input
                        type="text"
                        placeholder="51005980040021"
                        value={formData.nip_niy}
                        onChange={(e) =>
                          handleChange("nip_niy", e.target.value)
                        }
                        disabled={loading}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Nama Lengkap + Gelar
                    </label>
                    <input
                      type="text"
                      placeholder="Ahmad Fauzi, S.Pd"
                      value={formData.nama_lengkap}
                      onChange={(e) =>
                        handleChange("nama_lengkap", e.target.value)
                      }
                      required
                      disabled={loading}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Tempat Lahir
                      </label>
                      <input
                        placeholder="Banyuwangi"
                        type="text"
                        value={formData.tempat_lahir}
                        onChange={(e) =>
                          handleChange("tempat_lahir", e.target.value)
                        }
                        required
                        disabled={loading}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Tgl Lahir
                      </label>
                      <input
                        type="date"
                        value={formData.tanggal_lahir}
                        onChange={(e) =>
                          handleChange("tanggal_lahir", e.target.value)
                        }
                        required
                        disabled={loading}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Nomor Hp
                      </label>
                      <input
                        type="text"
                        placeholder="085 xxx xxx xxx"
                        value={formData.no_hp}
                        onChange={(e) =>
                          handleChange("no_hp", e.target.value)
                        }
                        disabled={loading}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Jenis Kelamin
                      </label>
                      <select
                        value={formData.jenis_kelamin}
                        onChange={(e) =>
                          handleChange("jenis_kelamin", e.target.value)
                        }
                        disabled={loading}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      >
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                    </div>
                  </div>

                  {/* MULTI SELECT JABATAN */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Jabatan / Tugas Tambahan{" "}
                      <span className="text-slate-400 font-normal">
                        (*Bisa pilih lebih dari satu)
                      </span>
                    </label>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 max-h-36 overflow-y-auto">
                      {loadingJabatan ? (
                        <div className="text-xs text-slate-500">
                          Memuat daftar jabatan...
                        </div>
                      ) : jabatanList.length === 0 ? (
                        <div className="text-xs text-slate-500">
                          Tidak ada data jabatan tersedia.
                        </div>
                      ) : (
                        jabatanList.map((pos) => {
                          const id = pos.id ?? pos.ID;
                          const name = pos.nama_jabatan ?? pos.name;
                          return (
                            <label
                              key={id}
                              className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer hover:text-indigo-600"
                            >
                              <input
                                type="checkbox"
                                checked={formData.jabatan_ids.includes(id)}
                                onChange={() => handleJabatanChange(id)}
                                disabled={loading}
                                className="rounded text-violet-600 focus:ring-violet-400"
                              />
                              <span>{name}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* ================= FORM SISWA ================= */}
              {role === "siswa" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        No. Induk
                      </label>
                      <input
                        type="text"
                        placeholder="Nomor Induk"
                        value={formData.induk}
                        onChange={(e) =>
                          handleChange("induk", e.target.value)
                        }
                        required
                        disabled={loading}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        NISN (Untuk Login)
                      </label>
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Nama Lengkap (Sesuai Ijazah)
                    </label>
                    <input
                      type="text"
                      placeholder="Nama Lengkap Siswa"
                      value={formData.nama_lengkap}
                      onChange={(e) =>
                        handleChange("nama_lengkap", e.target.value)
                      }
                      required
                      disabled={loading}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Tempat Lahir
                      </label>
                      <input
                        type="text"
                        placeholder="Banyuwangi"
                        value={formData.tempat_lahir}
                        onChange={(e) =>
                          handleChange("tempat_lahir", e.target.value)
                        }
                        required
                        disabled={loading}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Tgl Lahir
                      </label>
                      <input
                        type="date"
                        value={formData.tanggal_lahir}
                        onChange={(e) =>
                          handleChange("tanggal_lahir", e.target.value)
                        }
                        required
                        disabled={loading}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Jenis Kelamin
                    </label>
                    <select
                      value={formData.jenis_kelamin}
                      onChange={(e) =>
                        handleChange("jenis_kelamin", e.target.value)
                      }
                      disabled={loading}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                </>
              )}

              {/* ================= PASSWORD ================= */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    placeholder="Min 6 karakter"
                    value={formData.password}
                    onChange={(e) => handleChange("password", e.target.value)}
                    required
                    disabled={loading}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Ulangi Password
                  </label>
                  <input
                    type="password"
                    placeholder="Konfirmasi"
                    value={formData.confirmPassword}
                    onChange={(e) =>
                      handleChange("confirmPassword", e.target.value)
                    }
                    required
                    disabled={loading}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-violet-400 focus:ring-4 focus:ring-violet-100 outline-none transition-all"
                  />
                </div>
              </div>
            </form>
          </div>

          {/* Footer */}
          <div className="bg-slate-50 p-4 flex justify-end gap-2 border-t border-slate-200">
            <button
              type="button"
              className="bg-white border border-slate-300 rounded-full px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-all cursor-pointer"
              onClick={onClose}
              disabled={loading}
            >
              Batal
            </button>
            <button
              type="submit"
              form="registerForm"
              className="bg-[#23225a] text-white rounded-full px-6 py-2 text-sm font-bold hover:bg-black transition-all cursor-pointer shadow-md disabled:opacity-50"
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
    </>,
    document.body
  );
}
