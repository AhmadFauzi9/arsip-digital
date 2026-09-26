"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { api } from "@/utils/config";

// Import style Anda tetap sama
import "@/styles/style.css";
import "@/styles/login.css";
import "@/styles/form.css";

export default function LoginPage() {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();

  const descriptionText =
    "Arsip-Digital adalah sebuah aplikasi berbasis web yang dikembangkan untuk mengelola data dan dokumen akademik secara digital, dan aman dalam satu platform terintegrasi. Sistem ini dirancang untuk memudahkan proses pengarsipan ijazah, pengelolaan data siswa, hingga keperluan administrasi sekolah lainnya, dengan antarmuka modern dan alur kerja yang efisien.";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(""); // Reset pesan error setiap kali mencoba login

    try {
      const res = await fetch(api("/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim().toLowerCase(),
          password,
        }),
      });

      const result = await res.json().catch(() => null);

      if (!res.ok) {
        // Tampilkan pesan error yang dikirim dari API route
        const errMsg =
          result?.error ||
          result?.message ||
          `Login gagal dengan status ${res.status}`;
        setMessage(errMsg);
        return;
      }

      console.log("Login berhasil:", result.message);

      if (typeof window !== "undefined" && result.user) {
        if (result.token) {
          localStorage.setItem("token", result.token);
        }
        // Simpan role agar halaman lain bisa membacanya tanpa request ke server
        localStorage.setItem("role", result.user.role);

        // (Opsional) Simpan nama user untuk ditampilkan di dashboard
        localStorage.setItem("user_name", result.user.name);
      }

      const redirectUrl =
        new URLSearchParams(window.location.search).get("redirect") || "/home";
      router.push(redirectUrl);

      // Penting: router.refresh() untuk memastikan Server Components
      // di halaman tujuan merender ulang dengan status autentikasi yang benar.
      router.refresh();
    } catch (err) {
      console.error("Login error:", err);
      setMessage("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    }
  };

  // --- Bagian JSX (UI) tidak berubah ---
  return (
    <div className="wrapper login-body">
      <main className="content" id="mainContent">
        <div className="container-description">
          <div className="title-decoration">
            <h1 className="title-content">ARSIP DIGITAL</h1>
          </div>
          <div className="app-description">
            <p>{descriptionText}</p>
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
            <h2 className="welcome-title">Welcome Back</h2>
            <span>di aplikasi arsip digital MTs Al Amiriyyah Blokagung</span>
          </div>

          {message && (
            <div className="message error" style={{ display: "block" }}>
              {message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            <input
              type="text"
              placeholder="Username"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <div className="footer-login">
              <button type="submit">Login</button>
              {/* <span className="register-text">
                Belum punya akun? <a href="/register">Daftar</a>
              </span> */}
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
