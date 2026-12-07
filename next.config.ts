import type { NextConfig } from "next";

// As telas continuam pré-renderizadas (abrem offline pelo service worker).
// As rotas em /api/push rodam na Vercel e cuidam das notificações de descanso.
const nextConfig: NextConfig = {
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
