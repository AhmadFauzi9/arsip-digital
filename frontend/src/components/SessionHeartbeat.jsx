// src/components/SessionHeartbeat.jsx
"use client";

import { useEffect } from "react";

export default function SessionHeartbeat() {
  useEffect(() => {
    const ping = () => {
      fetch("/api/session/ping", { method: "GET", cache: "no-store" }).catch(
        () => {}
      );
    };

    ping(); // sekali saat mount
    const id = setInterval(ping, 5 * 60 * 1000); // tiap 5 menit

    return () => clearInterval(id);
  }, []);

  return null;
}
