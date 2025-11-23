// src/app/(dashboard)/home/page.jsx

"use client";

import { useEffect, useState } from "react";
import { makeAuthenticatedRequest } from "@/utils/auth";
import { api } from "@/utils/config";

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function fetchData() {
      setLoading(true);
      try {
        // makeAuthenticatedRequest tetap digunakan sebagai wrapper yang baik
        // untuk menangani error dan parsing JSON.
        // Meskipun untuk request ke API internal Next.js, token dikirim via cookie
        // secara otomatis, fungsi ini tetap berguna.
        const result = await makeAuthenticatedRequest(api("/dashboard"), {
          method: "GET",
        });
        if (!mounted) return;
        setData(result || null);
      } catch (err) {
        console.error("Gagal load dashboard:", err);
        setData(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchData();
    return () => {
      mounted = false;
    };
  }, []);

  // --- Bagian JSX (UI) tidak berubah ---
  return (
    <div className="dashboard-body">
      <div className="container">
        <div className="card-header">
          <img
            src="/icons/dashboard-black.svg"
            alt="Dashboard Icon"
            className="icon"
          />
          <h1>Dashboard</h1>
        </div>

        <div className="card" id="dashboardContent">
          {loading ? (
            <p>Memuat data...</p>
          ) : data ? (
            <>
              <h2>
                Selamat Datang,{" "}
                {(data?.user?.name || data?.username || data?.email || "")
                  .toString()
                  .toUpperCase()}
                !
              </h2>
              {data?.role && <p>Role Anda: {data.role}</p>}
              {data.stats && (
                <div className="dashboard-stats">
                  {Object.entries(data.stats).map(([k, v]) => (
                    <div key={k} className="badge">
                      {k}: {v}
                    </div>
                  ))}
                </div>
              )}
              <p>Ini adalah data dari API dashboard.</p>
            </>
          ) : (
            <p>Tidak ada data dashboard.</p>
          )}
        </div>
      </div>
    </div>
  );
}
