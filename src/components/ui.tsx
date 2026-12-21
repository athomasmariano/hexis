"use client";

import Link from "next/link";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconChevronLeft, IconDumbbell, IconX } from "./icons";
import { muscleColor } from "@/lib/theme";

/* ---------- Cabeçalho em faixa azul ---------- */
export function Band({
  title,
  eyebrow,
  back,
  backLabel = "Voltar",
  right,
  children,
  className = "",
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  back?: string;
  backLabel?: string;
  right?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`band pt-safe px-5 pb-7 ${className}`}>
      <div className="flex min-h-10 items-center justify-between gap-3 pt-1">
        {back ? (
          <Link href={back} className="press glass -ml-1 inline-flex h-9 items-center gap-0.5 rounded-full pr-3.5 pl-2 text-[14px] font-semibold text-white">
            <IconChevronLeft size={18} /> {backLabel}
          </Link>
        ) : (
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ice/80">{eyebrow}</p>
        )}
        {right}
      </div>
      {back && eyebrow && <p className="mt-4 text-[12px] font-semibold uppercase tracking-[0.14em] text-ice/80">{eyebrow}</p>}
      {title !== "" && (
        <h1 className={`font-display text-[32px] leading-[1.08] font-extrabold tracking-[-0.025em] text-white ${back && !eyebrow ? "mt-4" : "mt-1"}`}>{title}</h1>
      )}
      {children}
    </header>
  );
}

export function BandAction({ onClick, href, children, label }: { onClick?: () => void; href?: string; children: ReactNode; label: string }) {
  const cls = "press glass grid h-10 w-10 place-items-center rounded-full text-white";
  if (href)
    return (
      <Link href={href} aria-label={label} className={cls}>
        {children}
      </Link>
    );
  return (
    <button onClick={onClick} aria-label={label} className={cls}>
      {children}
    </button>
  );
}

/* ---------- Superfícies ---------- */
export function Card({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`rounded-[24px] bg-card shadow-card ${className}`} style={style}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-end justify-between px-1">
      <h2 className="font-display text-[19px] font-bold tracking-[-0.015em]">{children}</h2>
      {action}
    </div>
  );
}

/* ---------- Botões ---------- */
export function Button({
  children,
  onClick,
  variant = "primary",
  className = "",
  disabled,
  type = "button",
  size = "lg",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "dark" | "soft" | "white" | "glass" | "ghost" | "danger";
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  size?: "lg" | "md";
}) {
  const styles = {
    primary: "grad-royal text-white shadow-glow",
    dark: "bg-navy text-white shadow-float",
    soft: "bg-soft text-ink",
    white: "bg-white text-navy shadow-float",
    glass: "glass text-white",
    ghost: "bg-transparent text-royal",
    danger: "bg-danger-soft text-danger",
  }[variant];
  const sizes = size === "lg" ? "h-[54px] rounded-[18px] px-5 text-[16px]" : "h-11 rounded-[14px] px-4 text-[15px]";
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`press flex items-center justify-center gap-2 font-display font-bold tracking-[-0.01em] disabled:opacity-40 disabled:shadow-none ${sizes} ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/* ---------- Folha inferior (modal) ---------- */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  full,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  full?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open || typeof document === "undefined") return null;
  // portal no <body>: elementos animados com transform viram "contêiner" de position:fixed e prenderiam a folha
  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className="animate-fade absolute inset-0 bg-navy/45 backdrop-blur-[3px]" onClick={onClose} />
      <div
        className={`animate-sheet pb-safe absolute inset-x-0 bottom-0 mx-auto flex max-w-[520px] flex-col rounded-t-[32px] bg-bg text-ink shadow-float ${
          full ? "top-[max(calc(env(safe-area-inset-top)+10px),24px)]" : "max-h-[88dvh]"
        }`}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-ink/12" />
        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3">
          <div className="min-w-0">
            <h2 className="font-display text-[22px] font-extrabold tracking-[-0.02em]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[14px] text-muted">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="press grid h-9 w-9 shrink-0 place-items-center rounded-full bg-raised text-ink-2 shadow-card" aria-label="Fechar">
            <IconX size={17} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Controles ---------- */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  format,
}: {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (n: number) => string;
}) {
  const btn = "press grid h-8 w-8 place-items-center rounded-full bg-raised text-[18px] font-bold text-royal shadow-[0_1px_3px_rgba(10,22,48,0.12)] disabled:opacity-35";
  return (
    <div className="flex items-center gap-0.5 rounded-full bg-soft p-1">
      <button className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} aria-label="Diminuir">
        −
      </button>
      <span className="tabular min-w-[50px] text-center font-display text-[15px] font-bold">{format ? format(value) : value}</span>
      <button className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} aria-label="Aumentar">
        +
      </button>
    </div>
  );
}

export function Chip({ active, onClick, children, color }: { active: boolean; onClick: () => void; children: ReactNode; color?: string }) {
  return (
    <button
      onClick={onClick}
      className={`press flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-[7px] text-[14px] font-semibold transition-colors ${
        active ? "grad-royal text-white shadow-glow" : "bg-raised text-ink-2 shadow-card"
      }`}
    >
      {color && <span className="h-2 w-2 rounded-full" style={{ background: active ? "#fff" : color }} />}
      {children}
    </button>
  );
}

export function MuscleTag({ muscle, small }: { muscle: string; small?: boolean }) {
  const c = muscleColor(muscle);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${small ? "px-2 py-[3px] text-[11.5px]" : "px-2.5 py-1 text-[12.5px]"}`}
      style={{ background: `${c}1f`, color: `color-mix(in oklab, ${c} 72%, var(--color-ink))` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
      {muscle}
    </span>
  );
}

/** Pequeno ícone redondo com a inicial do grupo muscular, na cor dele */
export function MuscleBadge({ muscle, size = 40, dark }: { muscle?: string; size?: number; dark?: boolean }) {
  const c = muscleColor(muscle);
  const style = dark
    ? { background: `linear-gradient(140deg, ${c}, ${c}80)`, color: "#fff" }
    : { background: `linear-gradient(140deg, ${c}2e, ${c}12)`, color: `color-mix(in oklab, ${c} 75%, var(--color-ink))` };
  return (
    <span className="grid shrink-0 place-items-center rounded-[14px]" style={{ width: size, height: size, ...style }} aria-hidden>
      <IconDumbbell size={Math.round(size * 0.5)} strokeWidth={2.1} />
    </span>
  );
}

export function IconTile({ children, gradient = "linear-gradient(140deg,#1d4fd8,#5aa9ff)" }: { children: ReactNode; gradient?: string }) {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] text-white" style={{ background: gradient }}>
      {children}
    </span>
  );
}

/* ---------- Estado vazio com ilustração ---------- */
export function Empty({ title, text, action, dark }: { title: string; text: string; action?: ReactNode; dark?: boolean }) {
  return (
    <div className="px-7 py-9 text-center">
      <EmptyArt />
      <p className={`mt-4 font-display text-[20px] font-extrabold tracking-[-0.02em] ${dark ? "text-white" : ""}`}>{title}</p>
      <p className={`mx-auto mt-1.5 max-w-[300px] text-[15px] leading-snug ${dark ? "text-ice/70" : "text-muted"}`}>{text}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

function EmptyArt() {
  return (
    <svg width="112" height="88" viewBox="0 0 112 88" className="mx-auto" aria-hidden>
      <defs>
        <linearGradient id="ea-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5aa9ff" />
          <stop offset="1" stopColor="#1d4fd8" />
        </linearGradient>
        <radialGradient id="ea-r" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#2f6bff" stopOpacity="0.18" />
          <stop offset="1" stopColor="#2f6bff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="56" cy="44" rx="56" ry="44" fill="url(#ea-r)" />
      <rect x="18" y="26" width="12" height="36" rx="5" fill="url(#ea-g)" />
      <rect x="82" y="26" width="12" height="36" rx="5" fill="url(#ea-g)" />
      <rect x="8" y="33" width="9" height="22" rx="4" fill="#cfe2ff" />
      <rect x="95" y="33" width="9" height="22" rx="4" fill="#cfe2ff" />
      <rect x="30" y="40" width="52" height="8" rx="4" style={{ fill: "var(--color-ink)" }} />
      <circle cx="56" cy="14" r="3" fill="#5aa9ff" />
      <circle cx="74" cy="8" r="2" fill="#cfe2ff" />
      <circle cx="38" cy="10" r="2" fill="#cfe2ff" />
    </svg>
  );
}

/* ---------- Anel de progresso ---------- */
export function Ring({
  value,
  size = 64,
  stroke = 7,
  track = "rgba(255,255,255,0.14)",
  children,
  id = "ring",
}: {
  value: number;
  size?: number;
  stroke?: number;
  track?: string;
  children?: ReactNode;
  id?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8cc4ff" />
            <stop offset="1" stopColor="#2f6bff" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: track }} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: "stroke-dashoffset 0.5s cubic-bezier(0.2,0.8,0.2,1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

/* ---------- Data em bloco (dia + mês) ---------- */
export function DateTile({ date }: { date: Date }) {
  return (
    <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[15px] bg-tint">
      <span className="font-display text-[17px] leading-none font-extrabold text-ink">{date.getDate()}</span>
      <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-royal">
        {date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
      </span>
    </span>
  );
}
