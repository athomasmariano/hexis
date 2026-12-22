"use client";

import type { Achievement, AchievementIcon } from "@/lib/achievements";
import { IconCalendar, IconClock, IconDumbbell, IconFlame, IconLock, IconMedal, IconSpark, IconTarget, IconTrophy } from "./icons";

const ICONS: Record<AchievementIcon, (p: { size?: number; strokeWidth?: number }) => React.ReactElement> = {
  medal: IconMedal,
  flame: IconFlame,
  trophy: IconTrophy,
  dumbbell: IconDumbbell,
  clock: IconClock,
  target: IconTarget,
  spark: IconSpark,
  calendar: IconCalendar,
};

/* Hexágono com cantos arredondados (a medalha do Hexis). Ponta pra cima. */
function hexPath(cx: number, cy: number, r: number, round: number) {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  let d = "";
  pts.forEach((p, i) => {
    const prev = pts[(i + 5) % 6];
    const next = pts[(i + 1) % 6];
    const k = round / r;
    const a = [p[0] + (prev[0] - p[0]) * k, p[1] + (prev[1] - p[1]) * k];
    const b = [p[0] + (next[0] - p[0]) * k, p[1] + (next[1] - p[1]) * k];
    d += `${i ? "L" : "M"}${a[0].toFixed(2)} ${a[1].toFixed(2)} Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)} `;
  });
  return d + "Z";
}

/** Medalha hexagonal. Desbloqueada: azul sólido com relevo. Bloqueada: contorno com o progresso correndo pela borda. */
export function Medal({ a, size = 68, dark }: { a: Achievement; size?: number; dark?: boolean }) {
  const Icon = ICONS[a.icon];
  const S = 100;
  const outer = hexPath(50, 50, 47, 9);
  const inner = hexPath(50, 50, 38, 7);
  const uid = `m${a.id.replace(/[^a-z0-9]/gi, "")}${dark ? "d" : ""}`;

  if (a.unlocked)
    return (
      <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${S} ${S}`} width={size} height={size} className="absolute inset-0" aria-hidden>
          <defs>
            <linearGradient id={`${uid}-o`} x1="0" y1="0" x2="0.6" y2="1">
              <stop offset="0" stopColor="#7ea2ff" />
              <stop offset="0.55" stopColor="#2f5ff5" />
              <stop offset="1" stopColor="#1534a8" />
            </linearGradient>
            <linearGradient id={`${uid}-i`} x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0" stopColor="#3f6dff" />
              <stop offset="1" stopColor="#13287f" />
            </linearGradient>
          </defs>
          <path d={outer} fill={`url(#${uid}-o)`} />
          <path d={inner} fill={`url(#${uid}-i)`} />
          <path d={inner} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
          <path d="M22 30 Q50 14 78 30" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <span className="relative text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]">
          <Icon size={Math.round(size * 0.38)} strokeWidth={2} />
        </span>
      </span>
    );

  const pct = Math.max(0, Math.min(1, a.current / a.goal));
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${S} ${S}`} width={size} height={size} className="absolute inset-0" aria-hidden>
        <path d={outer} style={{ fill: dark ? "rgba(255,255,255,0.04)" : "var(--color-soft)" }} />
        <path d={outer} fill="none" strokeWidth="5" style={{ stroke: dark ? "rgba(255,255,255,0.08)" : "var(--color-line-2)" }} />
        {pct > 0 && (
          <path
            d={outer}
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${pct * 100} 100`}
            style={{ stroke: dark ? "#7ea2ff" : "var(--color-blue)" }}
          />
        )}
      </svg>
      <span className={`relative ${dark ? "text-ice/40" : "text-faint"}`}>
        {a.current > 0 ? <Icon size={Math.round(size * 0.34)} strokeWidth={1.9} /> : <IconLock size={Math.round(size * 0.3)} />}
      </span>
    </span>
  );
}
