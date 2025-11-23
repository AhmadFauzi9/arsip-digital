// src/app/(auth)/layout.jsx
import "@/styles/login.css";

export default function AuthLayout({ children }) {
  return <div className="auth-wrapper">{children}</div>;
}
