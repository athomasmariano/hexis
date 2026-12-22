"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/* Ícones das abas: traço quando inativo; com preenchimento suave quando ativo. */
type TabIcon = (p: { on: boolean }) => React.ReactElement;
const sw = (on: boolean) => (on ? 2.1 : 1.8);

const Hoje: TabIcon = ({ on }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw(on)} strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 10.2 12 3.8l8 6.4V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19Z" fill={on ? "currentColor" : "none"} fillOpacity={0.22} />
    <path d="M9.5 20.5v-5.5h5v5.5" />
  </svg>
);
const Fichas: TabIcon = ({ on }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw(on)} strokeLinecap="round" strokeLinejoin="round">
    <rect x="4.5" y="3.5" width="15" height="17" rx="3" fill={on ? "currentColor" : "none"} fillOpacity={0.22} />
    <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4" />
  </svg>
);
const Progresso: TabIcon = ({ on }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw(on)} strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="11" width="4" height="9" rx="1.6" fill={on ? "currentColor" : "none"} fillOpacity={0.22} />
    <rect x="10" y="4" width="4" height="16" rx="1.6" fill={on ? "currentColor" : "none"} fillOpacity={0.22} />
    <rect x="16" y="8" width="4" height="12" rx="1.6" fill={on ? "currentColor" : "none"} fillOpacity={0.22} />
  </svg>
);
const Ajustes: TabIcon = ({ on }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw(on)} strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2.4" fill={on ? "currentColor" : "none"} fillOpacity={0.22} />
    <circle cx="9" cy="17" r="2.4" fill={on ? "currentColor" : "none"} fillOpacity={0.22} />
  </svg>
);

const TABS = [
  { href: "/", label: "Hoje", Icon: Hoje },
  { href: "/fichas/", label: "Fichas", Icon: Fichas },
  { href: "/progresso/", label: "Progresso", Icon: Progresso },
  { href: "/ajustes/", label: "Ajustes", Icon: Ajustes },
];

/** Barra de abas flutuante em cobalto profundo */
export function TabBar() {
  const path = usePathname() || "/";
  if (path.startsWith("/treino") || path.startsWith("/fichas/editar")) return null;
  const norm = path.endsWith("/") ? path : path + "/";
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 pb-[max(calc(env(safe-area-inset-bottom)-6px),12px)]">
      <div className="pointer-events-auto mx-auto flex h-[64px] w-[calc(100%-28px)] max-w-[420px] items-stretch rounded-[24px] bg-deep/[0.96] p-1.5 shadow-float ring-1 ring-inset ring-white/[0.07] backdrop-blur-xl">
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
              aria-current={active ? "page" : undefined}
              className={`press relative flex flex-1 flex-col items-center justify-center gap-[3px] rounded-[18px] transition-colors duration-200 ${
                active ? "bg-white/[0.09] text-white" : "text-ice/50 active:text-ice/80"
              }`}
            >
              <Icon on={active} />
              <span className="text-[10.5px] font-semibold tracking-[0.01em]">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
