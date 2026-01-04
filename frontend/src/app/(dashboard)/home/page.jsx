// src/app/(dashboard)/home/page.jsx
"use client";

import { useEffect, useState } from "react";
import { useUser } from "@/context/UserContext";
import Icon from "@/components/ui/Icon";
import Breadcrumb from "@/components/ui/Breadcrumb";

export default function DashboardPage() {
  const { user, role, loading } = useUser();

  // --- Bagian JSX (UI) tidak berubah ---
  return (
    <div className="dashboard-body">
      <div className="container">
        <div className="card-header">
          <Icon
            src="/icons/home-alt.svg"
            alt="Home Icon"
            className="icon-title"
          />
          <div className="title">
            <h1>Home</h1>
            <Breadcrumb />
          </div>
        </div>

        <div className="card" id="dashboardContent">
          {loading ? (
            <p>Memuat data...</p>
          ) : user ? (
            <>
              <h2>
                Selamat Datang,{" "}
                {(user?.user?.name || user?.username || user?.email || "")
                  .toString()
                  .toUpperCase()}
                !
              </h2>
              {user?.role && <p>Role Anda: {user.role}</p>}
              {user.stats && (
                <div className="dashboard-stats">
                  {Object.entries(user.stats).map(([k, v]) => (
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
