// frontend/src/app/layout.js
import "./globals.css";
import { Rubik } from "next/font/google";

import "@/styles/table.css";
import "@/styles/layout/base.css";
import "@/styles/form.css";
import "@/styles/components/button.css";
import "@/styles/print.css";
import "@/styles/style.css";

const rubik = Rubik({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-rubik",
  display: "swap",
});

export const metadata = {
  title: "Arsip Digital",
  description: "Sistem Arsip Ijazah Digital Modern",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={rubik.variable}>
      <body className={rubik.className}>{children}</body>
    </html>
  );
}
