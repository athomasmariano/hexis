"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChart, IconGear, IconHome, IconList } from "./icons";

const TABS = [
  { href: "/", label: "Hoje", Icon: IconHome },
  { href: "/fichas/", label: "Fichas", Icon: IconList },
  { href: "/progresso/", label: "Progresso", Icon: IconChart },
  { href: "/ajustes/", label: "Ajustes", Icon: IconGear },
];

/** Barra de abas flutuante, em vidro escuro */
export function TabBar() {
  const path = usePathname() || "/";
  if (path.startsWith("/treino") || path.startsWith("/fichas/editar")) return null;
  const norm = path.endsWith("/") ? path : path + "/";
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 pb-[max(env(safe-area-inset-bottom),12px)]">
      <div className="pointer-events-auto mx-auto flex w-[calc(100%-32px)] max-w-[440px] items-center justify-between rounded-[26px] bg-navy/92 p-1.5 shadow-float ring-1 ring-white/[0.08] backdrop-blur-xl">
        {TABS.map(({ href, label, Icon }) => {
          const detail = norm.startsWith("/exercicios/detalhe") || norm.startsWith("/conquistas");
          const active =
            href === "/"
              ? norm === "/"
              : norm.startsWith(href) || (href === "/fichas/" && norm.startsWith("/exercicios") && !detail) || (href === "/progresso/" && detail);
          return (
            <Link
              key={href}
              href={href}
              className={`press flex h-[52px] flex-1 flex-col items-center justify-center gap-[3px] rounded-[20px] transition-colors ${
                active ? "grad-royal text-white shadow-glow" : "text-ice/55"
              }`}
            >
              <Icon size={21} strokeWidth={active ? 2.3 : 1.9} />
              <span className="font-display text-[10.5px] font-bold tracking-wide">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
