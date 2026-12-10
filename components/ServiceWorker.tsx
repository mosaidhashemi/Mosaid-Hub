"use client";

import { useEffect } from "react";

/** Meldet den Service Worker an (nur für „Teilen → Creative Hub“ mit Dateien auf Android). */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
