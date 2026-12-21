"use client";

import type { Achievement, AchievementIcon } from "@/lib/achievements";
import { Ring } from "./ui";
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

/** Medalha: desbloqueada = disco azul brilhante; bloqueada = cinza com anel de progresso */
export function Medal({ a, size = 68, dark }: { a: Achievement; size?: number; dark?: boolean }) {
  const Icon = ICONS[a.icon];
  if (a.unlocked)
    return (
      <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
        <span className="absolute inset-0 rounded-full bg-[conic-gradient(from_200deg,#8cc4ff,#2f6bff,#1438a6,#5aa9ff,#8cc4ff)] shadow-glow" />
        <span className="absolute inset-[4px] rounded-full bg-gradient-to-br from-[#3d7bff] to-[#0d2353]" />
        <span className="absolute inset-[4px] rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.35),transparent_55%)]" />
        <span className="relative text-white">
          <Icon size={Math.round(size * 0.42)} strokeWidth={2} />
        </span>
      </span>
    );
  return (
    <Ring value={a.current / a.goal} size={size} stroke={4} track={dark ? "rgba(255,255,255,0.1)" : "var(--color-line)"} id={`m-${a.id}`}>
      <span className={`grid place-items-center rounded-full ${dark ? "bg-white/[0.06] text-ice/40" : "bg-soft text-muted/70"}`} style={{ width: size - 14, height: size - 14 }}>
        {a.current > 0 ? <Icon size={Math.round(size * 0.34)} strokeWidth={1.9} /> : <IconLock size={Math.round(size * 0.3)} />}
      </span>
    </Ring>
  );
}
