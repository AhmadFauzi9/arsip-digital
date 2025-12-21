// src/app/register/page.jsx
"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { api } from "@/utils/config";
// HAPUS import getAuth karena kita cek manual ke localStorage
// import { getAuth } from "@/utils/auth";

import "@/styles/style.css";
import "@/styles/login.css";
import "@/styles/form.css";

export default function RegisterPage() {
  const router = useRouter();

  // State untuk cek izin akses
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // --- 1. CEK OTORITAS SAAT LOAD (LOGIKA BARU) ---
  useEffect(() => {
    // Ambil ROLE langsung dari localStorage (bukan token)
    // Middleware sudah memastikan user punya Cookie Login yang valid sebelum sampai sini.
    const role =
      typeof window !== "undefined" ? localStorage.getItem("role") : null;

    if (!role) {
      // Jika role hilang dari localStorage (misal clear cache), lempar ke login
      // agar localStorage di-set ulang.
      router.push("/login");
      return;
    }

    // IZINKAN HANYA SUPERUSER ATAU ADMIN
    if (role === "superuser" || role === "admin") {
      setIsAuthorized(true);
    } else {
      alert(
        "AKSES DITOLAK: Hanya Superuser atau Admin yang boleh mendaftarkan akun baru."
      );
      router.push("/home");
    }

    setIsCheckingAuth(false);
  }, [router]);

  // State Form
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "siswa",
  });

  const [message, setMessage] = useState({ type: "", text: "" });
  const [isLoading, setIsLoading] = useState(false);

  // Handle Input Change
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (formData.password !== formData.confirmPassword) {
      setMessage({ type: "error", text: "Konfirmasi password tidak cocok." });
      return;
    }

    if (formData.password.length < 6) {
      setMessage({ type: "error", text: "Password minimal 6 karakter." });
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch(api("/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          role: formData.role,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Gagal mendaftarkan akun.");
      }

      setMessage({
        type: "success",
        text: "Registrasi Berhasil! Silakan daftarkan user berikutnya.",
      });

      // Reset Form tapi JANGAN redirect ke login
      setFormData({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
        role: "siswa",
      });
    } catch (err) {
      console.error("Register Error:", err);
      setMessage({ type: "error", text: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  // Tampilkan loading screen dengan layout yang SAMA PERSIS dengan Login/Register
  if (isCheckingAuth) {
    return (
      <div className="wrapper login-body">
        <main className="content" id="mainContent">
          <div className="container-description">
            <div className="title-decoration">
              <h1 className="title-content">ARSIP DIGITAL</h1>
            </div>
            <div className="app-description">
              <p>
                Arsip-Digital adalah sebuah aplikasi berbasis web yang
                dikembangkan untuk mengelola data dan dokumen akademik secara
                digital, dan aman dalam satu platform terintegrasi. Sistem ini
                dirancang untuk memudahkan proses pengarsipan ijazah,
                pengelolaan data siswa, hingga keperluan administrasi sekolah
                lainnya, dengan antarmuka modern dan alur kerja yang efisien.
              </p>
              <p className="medsos">
                <Image
                  src="/icons/medsos.svg"
                  width={20}
                  height={20}
                  alt="medsos"
                  className="medsosIcon"
                />
                MTs Al Amiriyyah Blokagung
              </p>
            </div>
          </div>

          {/* Bagian Kanan: Tampilkan Animasi/Pesan Loading */}
          <div className="container-login" style={{ justifyContent: "center" }}>
            <div className="welcome-description">
              <div className="logo">
                <Image
                  src="/logos/yayasan.png"
                  width={60}
                  height={60}
                  alt="yayasan"
                />
                <Image
                  src="/logos/mtsa.png"
                  width={60}
                  height={60}
                  alt="mtsa"
                />
              </div>
              <h2 className="welcome-title">Mohon Tunggu</h2>
              <span style={{ display: "block", marginTop: "10px" }}>
                Memeriksa Izin Akses...
              </span>
            </div>

            {/* Loading Spinner */}
            <div
              style={{
                margin: "20px 0",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  border: "4px solid #f3f3f3",
                  borderTop: "4px solid #2b5a9e", // Warna biru sesuai tema
                  borderRadius: "50%",
                  animation: "spin 1s linear infinite",
                }}
              ></div>
              <style jsx>{`
                @keyframes spin {
                  0% {
                    transform: rotate(0deg);
                  }
                  100% {
                    transform: rotate(360deg);
                  }
                }
              `}</style>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Jika tidak punya izin (dan belum ter-redirect), jangan tampilkan apa-apa
  if (!isAuthorized) {
    return null;
  }

  return (
    <div className="wrapper login-body">
      <main className="content" id="mainContent">
        <div className="container-description">
          <div className="title-decoration">
            <h1 className="title-content">ARSIP DIGITAL</h1>
          </div>
          <div className="app-description">
            <p>
              Arsip-Digital adalah sebuah aplikasi berbasis web yang
              dikembangkan untuk mengelola data dan dokumen akademik secara
              digital, dan aman dalam satu platform terintegrasi. Sistem ini
              dirancang untuk memudahkan proses pengarsipan ijazah, pengelolaan
              data siswa, hingga keperluan administrasi sekolah lainnya, dengan
              antarmuka modern dan alur kerja yang efisien.
            </p>
            <p className="medsos">
              <Image
                src="/icons/medsos.svg"
                width={20}
                height={20}
                alt="medsos"
                className="medsosIcon"
              />
              MTs Al Amiriyyah Blokagung
            </p>
          </div>
        </div>

        {/* Bagian Kanan */}
        <div className="container-login">
          <div className="welcome-description">
            <div className="logo">
              <Image
                src="/logos/yayasan.png"
                width={60}
                height={60}
                alt="yayasan"
              />
              <Image src="/logos/mtsa.png" width={60} height={60} alt="mtsa" />
            </div>
            <h2 className="welcome-title">Register</h2>
            <span>Input data pengguna baru</span>
          </div>

          {message.text && (
            <div
              className={`message ${
                message.type === "error" ? "error" : "success"
              }`}
              style={{
                display: "block",
                backgroundColor:
                  message.type === "error" ? "#fee2e2" : "#dcfce7",
                color: message.type === "error" ? "#991b1b" : "#166534",
                padding: "10px",
                borderRadius: "6px",
                marginBottom: "15px",
                fontSize: "0.9rem",
                border:
                  message.type === "error"
                    ? "1px solid #fca5a5"
                    : "1px solid #86efac",
              }}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            <input
              type="text"
              name="name"
              placeholder="Username / Nama"
              value={formData.name}
              onChange={handleChange}
              required
            />

            <input
              type="email"
              name="email"
              placeholder="Email Aktif"
              value={formData.email}
              onChange={handleChange}
            />

            <div className="custom-select-wrapper">
              <label
                style={{
                  textAlign: "left",
                  margin: "5px 0 0 3px",
                }}
              >
                Daftar Sebagai:
              </label>
              <select
                name="role"
                value={formData.role}
                onChange={handleChange}
                required
                style={{
                  width: "100%",
                  padding: "8px 5px",
                  marginTop: "5px",
                  borderRadius: "5px",
                  border: "1px solid #ccc",
                  backgroundColor: "#fff",
                }}
              >
                <option value="siswa">Siswa</option>
                <option value="guru">Guru</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <input
              type="password"
              name="password"
              placeholder="Password"
              value={formData.password}
              onChange={handleChange}
              required
            />

            <input
              type="password"
              name="confirmPassword"
              placeholder="Ulangi Password"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
            />

            <div className="footer-login" style={{ marginTop: "10px" }}>
              <button
                style={{ margin: "0 12px 0 0" }}
                type="submit"
                disabled={isLoading}
              >
                {isLoading ? "Memproses..." : "Daftar"}
              </button>
              {/* Tombol kembali ke dashboard */}
              <button
                type="button"
                onClick={() => router.push("/home")}
                style={{ margin: "0 12px 0 0", background: "#64748b" }}
              >
                Dashboard
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
