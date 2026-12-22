import type { Finished } from "./stats";
import { startOfWeek } from "./format";

const DAY = 86_400_000;

export type LedgerDay = { t: number; sets: number; sessions: number };

/**
 * A "linha" do Hexis: um dia por marca, das últimas `weeks` semanas até o domingo desta semana.
 * Cada dia guarda quantas séries de trabalho foram feitas (é a altura da marca).
 */
export function dailyLedger(f: Finished, weeks = 12, now = Date.now()): LedgerDay[] {
  const end = startOfWeek(now) + 7 * DAY;
  const start = end - weeks * 7 * DAY;
  const days: LedgerDay[] = Array.from({ length: weeks * 7 }, (_, i) => ({ t: start + i * DAY, sets: 0, sessions: 0 }));
  for (const s of f.sessions) {
    if (s.startedAt < start || s.startedAt >= end) continue;
    // índice pelo calendário local (DST não desloca o dia)
    const d = new Date(s.startedAt);
    d.setHours(12, 0, 0, 0);
    const i = Math.round((d.getTime() - (start + DAY / 2)) / DAY);
    if (i < 0 || i >= days.length) continue;
    days[i].sets += (f.setsBySession.get(s.id) ?? []).length;
    days[i].sessions += 1;
  }
  return days;
}

/** posição de hoje dentro da linha */
export function todayIndex(days: LedgerDay[], now = Date.now()) {
  for (let i = days.length - 1; i >= 0; i--) if (now >= days[i].t) return i;
  return -1;
}
