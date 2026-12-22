"use client";

import Link from "next/link";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconChevronLeft, IconDumbbell, IconX } from "./icons";
import { muscleColor, routineTile } from "@/lib/theme";
import type { LedgerDay } from "@/lib/ledger";

/* =====================================================================
   Cabeçalho de tela — cobalto profundo, título largo.
   (o nome "Band" fica por compatibilidade)
   ===================================================================== */
export function Band({
  title,
  eyebrow,
  back,
  backLabel = "Voltar",
  right,
  children,
  className = "",
  size = "lg",
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  back?: string;
  backLabel?: string;
  right?: ReactNode;
  children?: ReactNode;
  className?: string;
  size?: "lg" | "md";
}) {
  return (
    <header className={`deep deep-edge pt-safe px-5 pb-6 ${className}`}>
      <div className="flex min-h-11 items-center justify-between gap-3 pt-1">
        {back ? (
          <Link
            href={back}
            className="press -ml-2 inline-flex h-10 items-center gap-0.5 rounded-full pr-3.5 pl-1.5 text-[15px] font-semibold text-white/90 active:bg-white/10"
          >
            <IconChevronLeft size={22} strokeWidth={2.2} /> {backLabel}
          </Link>
        ) : (
          <p className="text-[14px] font-medium text-ice/80 first-letter:uppercase">{eyebrow}</p>
        )}
        {right}
      </div>
      {back && eyebrow && <p className="mt-3 text-[14px] font-medium text-ice/80">{eyebrow}</p>}
      {title !== "" && (
        <h1
          className={`t-display text-white ${size === "lg" ? "text-[34px]" : "text-[28px]"} ${back && !eyebrow ? "mt-3" : "mt-1.5"}`}
          style={{ textWrap: "balance" } as CSSProperties}
        >
          {title}
        </h1>
      )}
      {children}
    </header>
  );
}

export function BandAction({ onClick, href, children, label }: { onClick?: () => void; href?: string; children: ReactNode; label: string }) {
  const cls = "press grid h-10 w-10 place-items-center rounded-full bg-white/[0.09] text-white ring-1 ring-white/[0.08] ring-inset active:bg-white/15";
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
    <div className={`card ${className}`} style={style}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, action, sub }: { children: ReactNode; action?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-1">
      <div className="min-w-0">
        <h2 className="t-head text-[19px] leading-tight">{children}</h2>
        {sub && <p className="mt-0.5 text-[13.5px] text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="press shrink-0 text-[15px] font-semibold text-blue-ink active:opacity-60">
      {children}
    </Link>
  );
}

/* ---------- Números ---------- */
/** Número grande + rótulo pequeno embaixo. O número manda; o rótulo explica. */
export function Stat({
  label,
  value,
  unit,
  sub,
  size = 30,
  tone = "paper",
  className = "",
}: {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  sub?: ReactNode;
  size?: number;
  tone?: "paper" | "deep";
  className?: string;
}) {
  const dark = tone === "deep";
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="t-num truncate leading-none" style={{ fontSize: size }}>
        {value}
        {unit && <span className={`unit ml-1 text-[0.46em] ${dark ? "text-ice/70" : "text-muted"}`}>{unit}</span>}
      </p>
      <p className={`mt-1.5 truncate text-[13px] font-medium ${dark ? "text-ice/70" : "text-muted"}`}>{label}</p>
      {sub && <p className={`truncate text-[12px] font-medium ${dark ? "text-ice/50" : "text-faint"}`}>{sub}</p>}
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
  variant?: "primary" | "dark" | "soft" | "white" | "glass" | "ghost" | "danger" | "outline";
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  size?: "lg" | "md";
}) {
  const styles = {
    primary: "bg-blue text-white shadow-blue active:bg-blue-2",
    dark: "bg-deep text-white shadow-float",
    soft: "bg-soft text-ink active:bg-soft-2",
    white: "bg-white text-deep shadow-float",
    glass: "bg-white/[0.09] text-white ring-1 ring-inset ring-white/[0.1] active:bg-white/15",
    ghost: "bg-transparent text-blue-ink",
    danger: "bg-danger-soft text-danger",
    outline: "bg-card text-ink ring-1 ring-inset ring-line-2",
  }[variant];
  const sizes = size === "lg" ? "h-[56px] rounded-[17px] px-5 text-[16.5px]" : "h-11 rounded-[13px] px-4 text-[15px]";
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`press t-head flex items-center justify-center gap-2 !font-[680] tracking-[-0.005em] disabled:opacity-40 disabled:shadow-none ${sizes} ${styles} ${className}`}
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
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  // portal no <body>: elementos animados com transform viram "contêiner" de position:fixed e prenderiam a folha
  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true">
      <div className="animate-fade absolute inset-0 bg-[#050914]/55" onClick={onClose} />
      <div
        className={`animate-sheet pb-safe absolute inset-x-0 bottom-0 mx-auto flex max-w-[520px] flex-col rounded-t-[30px] bg-sheet text-ink shadow-float ${
          full ? "top-[max(calc(env(safe-area-inset-top)+10px),24px)]" : "max-h-[88dvh]"
        }`}
      >
        <div className="mx-auto mt-2 h-[5px] w-10 shrink-0 rounded-full bg-ink/15" />
        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-4">
          <div className="min-w-0 pt-0.5">
            <h2 className="t-display text-[24px] !leading-[1.1]" style={{ fontStretch: "110%" }}>
              {title}
            </h2>
            {subtitle && <p className="mt-1 text-[14px] leading-snug text-muted">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="press grid h-9 w-9 shrink-0 place-items-center rounded-full bg-soft text-ink-2" aria-label="Fechar">
            <IconX size={17} strokeWidth={2.3} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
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
  compact,
}: {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (n: number) => string;
  compact?: boolean;
}) {
  const btn = `press grid ${compact ? "h-8 w-8" : "h-9 w-9"} place-items-center rounded-full bg-raised text-ink shadow-card disabled:opacity-30 active:bg-soft-2`;
  return (
    <div className="flex items-center rounded-full bg-soft p-[3px]">
      <button className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} aria-label="Diminuir">
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <path d="M3 7h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      <span className={`t-num ${compact ? "min-w-[40px] text-[16px]" : "min-w-[52px] text-[18px]"} text-center`}>{format ? format(value) : value}</span>
      <button className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} aria-label="Aumentar">
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <path d="M3 7h8M7 3v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

export function Chip({ active, onClick, children, color }: { active: boolean; onClick: () => void; children: ReactNode; color?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`press flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-colors ${
        active ? "bg-ink text-bg" : "bg-card text-ink-2 shadow-card"
      }`}
    >
      {color && <span className="h-[7px] w-[7px] rounded-full" style={{ background: color }} />}
      {children}
    </button>
  );
}

/** Controle segmentado (abas). tone="deep" para usar sobre o cabeçalho escuro. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  tone = "paper",
}: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
  tone?: "paper" | "deep";
}) {
  const deep = tone === "deep";
  return (
    <div className={`grid gap-1 rounded-[15px] p-1 ${deep ? "bg-white/[0.08]" : "bg-soft"}`} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }} role="tablist">
      {options.map(([k, label]) => {
        const on = value === k;
        return (
          <button
            key={k}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(k)}
            className={`press h-10 rounded-[11px] text-[14px] font-semibold transition-colors ${
              on ? (deep ? "bg-white text-deep shadow-[0_2px_8px_rgba(0,0,0,0.25)]" : "bg-raised text-ink shadow-card") : deep ? "text-ice/75" : "text-muted"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40 ${on ? "bg-blue" : "bg-soft-2"}`}
    >
      <span
        className="absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_5px_rgba(0,0,0,0.22),0_0_0_0.5px_rgba(0,0,0,0.05)] transition-transform duration-300"
        style={{ transform: `translateX(${on ? 20 : 0}px)`, transitionTimingFunction: "var(--ease-spring)" }}
      />
    </button>
  );
}

export function MuscleTag({ muscle, small }: { muscle: string; small?: boolean }) {
  const c = muscleColor(muscle);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-soft font-semibold text-ink-2 ${small ? "h-6 px-2.5 text-[12px]" : "h-7 px-3 text-[13px]"}`}>
      <span className="h-[6px] w-[6px] rounded-full" style={{ background: c }} />
      {muscle}
    </span>
  );
}

/** Ícone do grupo muscular (quando o exercício não tem foto) */
export function MuscleBadge({ muscle, size = 40, dark }: { muscle?: string; size?: number; dark?: boolean }) {
  const c = muscleColor(muscle);
  const style = dark
    ? { background: `color-mix(in oklab, ${c} 30%, #0d1430)`, color: "#fff" }
    : { background: `color-mix(in oklab, ${c} 13%, var(--color-card))`, color: `color-mix(in oklab, ${c} 80%, var(--color-ink))` };
  return (
    <span className="grid shrink-0 place-items-center rounded-[14px]" style={{ width: size, height: size, ...style }} aria-hidden>
      <IconDumbbell size={Math.round(size * 0.48)} strokeWidth={2} />
    </span>
  );
}

export function IconTile({ children, gradient = "var(--color-blue)", size = 34 }: { children: ReactNode; gradient?: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-[10px] text-white" style={{ background: gradient, width: size, height: size }}>
      {children}
    </span>
  );
}

/* ---------- Estado vazio ---------- */
export function Empty({ title, text, action, dark }: { title: string; text: string; action?: ReactNode; dark?: boolean }) {
  return (
    <div className="px-7 pt-9 pb-8 text-center">
      <EmptyArt dark={dark} />
      <p className={`t-head mt-5 text-[20px] ${dark ? "text-white" : ""}`}>{title}</p>
      <p className={`mx-auto mt-1.5 max-w-[290px] text-[15px] leading-snug ${dark ? "text-ice/70" : "text-muted"}`}>{text}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

/** A linha de marcas, com a próxima ainda em aberto: "a próxima é sua". */
function EmptyArt({ dark }: { dark?: boolean }) {
  const hs = [18, 30, 22, 40, 26, 46];
  const on = dark ? "#ffffff" : "var(--color-blue)";
  const dim = dark ? "rgba(255,255,255,0.18)" : "var(--color-soft-2)";
  return (
    <svg width="132" height="64" viewBox="0 0 132 64" className="mx-auto" aria-hidden>
      {hs.map((h, i) => (
        <rect key={i} x={6 + i * 17} y={60 - h} width="8" height={h} rx="4" style={{ fill: i < 4 ? dim : on, opacity: i < 4 ? 1 : i === 4 ? 0.55 : 1 }} />
      ))}
      <rect x={6 + 6 * 17 + 0.75} y={4.75} width="18.5" height="54.5" rx="9.25" fill="none" strokeWidth="1.5" strokeDasharray="3 4" style={{ stroke: on }} />
      <path d={`M${6 + 6 * 17 + 10} 25v14M${6 + 6 * 17 + 3} 32h14`} strokeWidth="2" strokeLinecap="round" style={{ stroke: on }} />
    </svg>
  );
}

/* ---------- Anel de progresso ---------- */
export function Ring({
  value,
  size = 64,
  stroke = 7,
  track = "rgba(255,255,255,0.14)",
  color = "#ffffff",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  track?: string;
  color?: string;
  children?: ReactNode;
  id?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: track }} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          style={{ stroke: color, transition: "stroke-dashoffset 0.6s var(--ease-out)" }}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

/* ---------- Data em bloco (dia + semana) ---------- */
export function DateTile({ date, active }: { date: Date; active?: boolean }) {
  return (
    <span className={`flex h-[50px] w-[46px] shrink-0 flex-col items-center justify-center rounded-[14px] ${active ? "bg-blue text-white" : "bg-soft"}`}>
      <span className={`text-[10.5px] font-semibold ${active ? "text-white/80" : "text-muted"}`}>
        {date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}
      </span>
      <span className="t-num text-[20px] leading-none">{date.getDate()}</span>
    </span>
  );
}

/** "Placa" da ficha: a letra (A, B, C…) num quadrado sólido */
export function Plate({ index, size = 44 }: { index: number; size?: number }) {
  return (
    <span
      className="t-display grid shrink-0 place-items-center text-white"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        background: routineTile(Math.max(0, index)),
        fontSize: size * 0.5,
        fontStretch: "118%",
        lineHeight: 1,
        boxShadow: "inset 0 -2px 0 rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.16)",
      }}
    >
      {String.fromCharCode(65 + Math.max(0, index))}
    </span>
  );
}

/* =====================================================================
   A LINHA — assinatura do Hexis.
   Uma marca por dia. Semanas passadas viram um código de barras fino
   (altura = séries feitas); a semana atual abre em sete colunas legíveis.
   ===================================================================== */
const WEEK_LETTERS = ["S", "T", "Q", "Q", "S", "S", "D"];

export function Ledger({
  days,
  today,
  tone = "deep",
  height = 64,
  stampToday,
  caption,
}: {
  caption?: ReactNode;
  days: LedgerDay[];
  today: number;
  tone?: "deep" | "paper";
  height?: number;
  /** anima a marca de hoje entrando (tela de treino concluído) */
  stampToday?: boolean;
}) {
  const deep = tone === "deep";
  const max = Math.max(12, ...days.map((d) => d.sets));
  const past = days.slice(0, -7);
  const week = days.slice(-7);
  const weekStart = days.length - 7;
  const weeks: LedgerDay[][] = [];
  for (let i = 0; i < past.length; i += 7) weeks.push(past.slice(i, i + 7));
  const onC = deep ? "#ffffff" : "var(--color-blue)";
  const offC = deep ? "rgba(255,255,255,0.16)" : "var(--color-soft-2)";
  const trackC = deep ? "rgba(255,255,255,0.08)" : "var(--color-soft)";
  const h = (d: LedgerDay) => (d.sets > 0 ? 0.34 + 0.66 * Math.min(1, d.sets / max) : 0);

  return (
    <div className="flex items-start gap-3" aria-hidden>
      {/* histórico */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div className="flex items-end justify-between" style={{ height }}>
        {weeks.map((w, wi) => (
          <div key={wi} className="flex h-full items-end gap-[2px]">
            {w.map((d, di) => {
              const v = h(d);
              return (
                <span
                  key={di}
                  className="block w-[2px] rounded-full"
                  style={{ height: v ? `${v * 100}%` : 3, background: v ? onC : offC, opacity: v ? 0.5 + 0.5 * ((wi + 1) / weeks.length) : 1 }}
                />
              );
            })}
          </div>
        ))}
      </div>
      {caption && <p className={`text-[10.5px] font-medium ${deep ? "text-ice/45" : "text-faint"}`}>{caption}</p>}
      </div>
      {/* semana atual */}
      <div className="flex shrink-0 flex-col gap-1.5">
        <div className="flex items-end gap-[6px]" style={{ height }}>
          {week.map((d, i) => {
            const idx = weekStart + i;
            const isToday = idx === today;
            const future = idx > today;
            const v = h(d);
            return (
              <span
                key={i}
                className="relative block h-full w-[13px] overflow-hidden rounded-full"
                style={{
                  background: future ? "transparent" : trackC,
                  boxShadow: isToday ? `inset 0 0 0 1.5px ${onC}` : future ? `inset 0 0 0 1px ${offC}` : undefined,
                }}
              >
                {v > 0 && (
                  <span
                    className={`absolute inset-x-0 bottom-0 block rounded-full ${stampToday && isToday ? "tick-in" : ""}`}
                    style={{ height: `${Math.max(v, 0.42) * 100}%`, background: onC, animationDelay: stampToday ? "350ms" : undefined }}
                  />
                )}
              </span>
            );
          })}
        </div>
        <div className="flex gap-[6px]">
          {WEEK_LETTERS.map((l, i) => (
            <span
              key={i}
              className={`w-[13px] text-center text-[10.5px] font-semibold ${
                weekStart + i === today ? (deep ? "text-white" : "text-ink") : deep ? "text-ice/45" : "text-faint"
              }`}
            >
              {l}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Segmentos de progresso (um por série) — a mesma linguagem de marcas, em linha */
export function Ticks({ total, done, tone = "deep", className = "" }: { total: number; done: number; tone?: "deep" | "paper"; className?: string }) {
  const deep = tone === "deep";
  if (!total) return <div className={`h-[5px] rounded-full ${deep ? "bg-white/10" : "bg-soft"} ${className}`} />;
  return (
    <div className={`flex h-[5px] gap-[3px] ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className="block h-full flex-1 rounded-full transition-colors duration-300"
          style={{ background: i < done ? (deep ? "#ffffff" : "var(--color-blue)") : deep ? "rgba(255,255,255,0.13)" : "var(--color-soft-2)" }}
        />
      ))}
    </div>
  );
}
