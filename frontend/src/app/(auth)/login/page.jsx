"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { api } from "@/utils/config";

// Import styles
import "@/styles/style.css";
import "@/styles/login.css";
import "@/styles/form.css";

export default function LoginPage() {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [isCooldown, setIsCooldown] = useState(false);
  const router = useRouter();

  const descriptionText =
    "Arsip-Digital adalah sebuah aplikasi berbasis web yang dikembangkan untuk mengelola data dan dokumen akademik secara digital, dan aman dalam satu platform terintegrasi. Sistem ini dirancang untuk memudahkan proses pengarsipan ijazah, pengelolaan data siswa, hingga keperluan administrasi sekolah lainnya, dengan antarmuka modern dan alur kerja yang efisien.";

  // Countdown effect for Rate Limit
  useEffect(() => {
    if (cooldown <= 0) {
      setIsCooldown(false);
      return;
    }
    const timer = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          setIsCooldown(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || isCooldown) return;

    setMessage("");
    setLoading(true);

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
        const rawErrMsg =
          result?.error ||
          result?.message ||
          `Login gagal dengan status ${res.status}`;

        const lowerMsg = String(rawErrMsg).toLowerCase();
        const isRateLimited =
          res.status === 429 ||
          lowerMsg.includes("terlalu banyak") ||
          lowerMsg.includes("batas") ||
          lowerMsg.includes("limit") ||
          lowerMsg.includes("coba lagi dalam") ||
          lowerMsg.includes("blokir");

        if (isRateLimited) {
          const matchSeconds = rawErrMsg.match(/\d+/);
          const parsedSeconds = matchSeconds
            ? parseInt(matchSeconds[0], 10)
            : 60;
          const detik = parsedSeconds > 0 ? parsedSeconds : 60;
          setCooldown(detik);
          setIsCooldown(true);
          setMessage(
            `Terlalu banyak percobaan. Coba lagi dalam ${detik} detik.`,
          );
        } else {
          setMessage(rawErrMsg);
        }
        setLoading(false);
        return;
      }

      console.log("Login berhasil:", result.message);

      if (typeof window !== "undefined" && result.user) {
        if (result.token) {
          localStorage.setItem("token", result.token);
        }
        localStorage.setItem("role", result.user.role);
        localStorage.setItem("user_name", result.user.name);
      }

      const redirectUrl =
        new URLSearchParams(window.location.search).get("redirect") || "/home";
      router.push(redirectUrl);
      router.refresh();
    } catch (err) {
      console.error("Login error:", err);
      setMessage("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col md:flex-row rounded-3xl overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.5)] border border-white/10">
      {/* Bagian Kiri: Glassmorphism Dark Navy Branding (Sesuai Referensi Visual) */}
      <div className="md:w-[62%] bg-gradient-to-br from-[#23225a] via-[#121929] to-[#612c91] p-8 md:p-12 flex flex-col justify-between text-white relative overflow-hidden">
        {/* Glow ambient background belakang logo (Diubah ke Ungu) */}
        <div className="absolute top-10 left-10 w-72 h-72 rounded-full bg-purple-500/20 blur-3xl pointer-events-none animate-pulse duration-10000" />

        <div className="relative z-10">
          {/* MODERN & SOLID ANIMATED TYPOGRAPHY LOGO */}
          <div className="select-none mb-4">
            {/* Teks ARSIP (Gradien Ungu Terang ke Neon Purple + Glow Ungu) */}
            <h1 className="text-5xl md:text-7xl font-black tracking-wider leading-none text-transparent bg-clip-text bg-gradient-to-b from-purple-200 via-purple-400 to-fuchsia-500 drop-shadow-[0_4px_25px_rgba(168,85,247,0.6)]">
              ARSIP
            </h1>

            {/* Teks DIGITAL (Warna Ungu Muda Transparan) */}
            <div className="mt-0 pt-0 flex items-center justify-between max-w-sm md:max-w-md">
              <span className="text-3xl md:text-6xl font-Regular tracking-[0.35em] text-purple-200/90 uppercase transition-all duration-300 hover:tracking-[0.45em]">
                DIGITAL
              </span>
            </div>

            {/* Garis Pembatas Glowing (Gradien & Shadow Ungu) */}
            <div className="relative mt-3 w-full max-w-sm md:max-w-md h-[3px] bg-gradient-to-r from-purple-400 via-fuchsia-500/80 to-transparent rounded-full shadow-[0_0_12px_rgba(168,85,247,0.8)] overflow-hidden">
              {/* Animasi Sinar Bergerak / Shimmer Light */}
              <div className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/80 to-transparent animate-[shimmer_2.5s_infinite]" />
            </div>
          </div>

          {/* Deskripsi Aplikasi */}
          <p className="text-slate-300/80 text-sm leading-relaxed font-normal max-w-md pt-2">
            {descriptionText}
          </p>
        </div>

        {/* Bawah: Medsos SVG + Nama Sekolah + Garis Aksen Ungu */}
        <div className="relative z-10 mt-10 flex items-center gap-3">
          <div className="w-1 h-10 bg-purple-400 rounded-full shadow-[0_0_8px_rgba(168,85,247,0.6)]" />
          <div className="space-y-1">
            <Image
              src="/icons/medsos.svg"
              width={130}
              height={30}
              alt="Medsos MTs Al Amiriyyah"
              className="brightness-0 invert opacity-90 hover:opacity-100 transition-all drop-shadow"
            />
            <div className="text-xs font-medium text-slate-300 tracking-wide">
              MTs Al Amiriyyah Blokagung
            </div>
          </div>
        </div>
      </div>

      {/* Bagian Kanan: Form Card Login Terintegrasi */}
      <div className="md:w-[38%] bg-white/95 backdrop-blur-2xl p-8 md:p-10 flex flex-col justify-center">
        <div className="flex flex-col items-center text-center space-y-2 mb-6">
          <div className="flex items-center gap-4 mb-2">
            <Image
              src="/logos/yayasan.png"
              width={52}
              height={52}
              alt="yayasan"
              className="drop-shadow"
            />
            <Image
              src="/logos/mtsa.png"
              width={52}
              height={52}
              alt="mtsa"
              className="drop-shadow"
            />
          </div>
          <h2 className="text-2xl font-extrabold text-[#1a233a] tracking-tight">
            Welcome Back
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            MTs Al Amiriyyah Blokagung
          </p>
        </div>

        {message && !isCooldown && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold text-center animate-in fade-in">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="text"
              placeholder="Username"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isCooldown || loading}
              required
              className="w-full px-4 py-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 outline-none transition-all disabled:opacity-50"
            />
          </div>
          <div>
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isCooldown || loading}
              required
              className="w-full px-4 py-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 outline-none transition-all disabled:opacity-50"
            />
          </div>
          <button
            type="submit"
            disabled={loading || isCooldown}
            className={`w-full mt-4 bg-gradient-to-r from-[#1a233a] to-indigo-600 text-white rounded-full py-3.5 text-sm font-bold shadow-[0_8px_24px_rgba(26,35,58,0.3)] transition-all cursor-pointer ${
              loading || isCooldown
                ? "opacity-60 cursor-not-allowed"
                : "hover:shadow-[0_12px_32px_rgba(26,35,58,0.4)] hover:-translate-y-0.5"
            }`}
          >
            {isCooldown
              ? `Coba lagi dalam ${cooldown}s`
              : loading
                ? "Memuat..."
                : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}
