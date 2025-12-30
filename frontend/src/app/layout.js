// frontend/src/app/layout.js
import "./globals.css";
import { Rubik } from "next/font/google";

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
