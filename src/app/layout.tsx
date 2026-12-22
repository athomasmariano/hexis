import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";
import { TabBar } from "@/components/TabBar";
import { AppBoot } from "@/components/AppBoot";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Hexis",
  description: "Seu treino, repetição por repetição.",
  manifest: "/manifest.webmanifest",
  // "black-translucent": o app desenha por baixo da barra de status (texto branco sobre o azul-marinho)
  appleWebApp: { capable: true, title: "Hexis", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1636",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <AppBoot />
        {/* faixa fixa atrás da barra de status: mantém o relógio/bateria legíveis ao rolar */}
        <div aria-hidden className="status-strip pointer-events-none fixed inset-x-0 top-0 z-[60] h-[env(safe-area-inset-top)] bg-deep" />
        <main className="mx-auto max-w-[520px]">{children}</main>
        <TabBar />
      </body>
    </html>
  );
}
