import type { NextConfig } from "next";

// Fase 1: app 100% estático (roda offline, sem servidor).
// Na fase 3 (notificações push) removemos o `output: "export"` pra ligar as rotas de API na Vercel.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
