"use client";

import { useEffect } from "react";
import { ensureSeed } from "@/lib/seed";

export function AppBoot() {
  useEffect(() => {
    ensureSeed().catch(console.error);
    // pede ao iOS pra não apagar os dados do app
    navigator.storage?.persist?.().catch(() => {});
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(console.error);
    }
  }, []);
  return null;
}
