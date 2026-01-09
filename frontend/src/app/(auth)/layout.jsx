// frontend/src/app/(auth)/layout.jsx
import "@/styles/login.css";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AuthLayout({ children }) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  // Kalau masih login, jangan boleh lihat halaman auth (login/register)
  if (token) {
    redirect("/home");
  }

  return <div className="auth-wrapper">{children}</div>;
}
