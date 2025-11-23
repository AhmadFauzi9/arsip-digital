// frontend/src/app/layout.js
import "./globals.css";
import { Rubik } from "next/font/google";

// Import semua style global
import "@/styles/table.css";
import "@/styles/layout/base.css";
import "@/styles/form.css";
import "@/styles/components/button.css";
import "@/styles/print.css";
import "@/styles/style.css";

// ✅ Setup font Rubik (terbaik & performa optimal)
const rubik = Rubik({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-rubik",
  display: "swap", // hindari font flash
});

export const metadata = {
  title: "Arsip Digital",
  description: "Sistem Arsip Ijazah Digital Modern",
};

// ✅ Root layout hanya menangani font, global CSS, dan context global umum
export default function RootLayout({ children }) {
  return (
    <html lang="id" className={rubik.variable}>
      {/* Gunakan font rubik di seluruh body */}
      <body className={rubik.className}>{children}</body>
    </html>
  );
}
