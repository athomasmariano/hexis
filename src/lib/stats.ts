import { db, alive, counts, type Goal, type Session, type SetLog } from "./db";
import { startOfWeek } from "./format";

const DAY = 86_400_000;
const WEEK = 7 * DAY;

/** 1RM estimado (fórmula de Epley). Com 1 repetição, é a própria carga. */
export const e1rm = (weight: number, reps: number) => (reps <= 0 ? 0 : reps === 1 ? weight : weight * (1 + reps / 30));

export type Finished = { sessions: Session[]; setsBySession: Map<string, SetLog[]> };

/** Sessões finalizadas (mais antigas primeiro) + séries feitas de cada uma */
export async function loadFinished(): Promise<Finished> {
  const sessions = (await db.sessions.toArray()).filter((s) => alive(s) && s.endedAt).sort((a, b) => a.startedAt - b.startedAt);
  const ids = new Set(sessions.map((s) => s.id));
  const setsBySession = new Map<string, SetLog[]>();
  for (const s of await db.sets.toArray()) {
    if (!alive(s) || !s.done || !counts(s) || !ids.has(s.sessionId)) continue;
    const arr = setsBySession.get(s.sessionId) ?? [];
    arr.push(s);
    setsBySession.set(s.sessionId, arr);
  }
  return { sessions, setsBySession };
}

export const setsVolume = (sets: SetLog[]) => sets.reduce((a, s) => a + (s.weight ?? 0) * (s.reps ?? 0), 0);

// ---------- Por exercício ----------
export type ExercisePoint = {
  sessionId: string;
  date: number;
  topWeight: number;
  topReps: number;
  bestE1rm: number;
  volume: number;
  sets: SetLog[];
};

export function exerciseHistory(f: Finished, exerciseId: string): ExercisePoint[] {
  const out: ExercisePoint[] = [];
  for (const s of f.sessions) {
    const sets = (f.setsBySession.get(s.id) ?? []).filter((x) => x.exerciseId === exerciseId).sort((a, b) => a.idx - b.idx);
    if (!sets.length) continue;
    let top = sets[0];
    for (const x of sets) if ((x.weight ?? 0) > (top.weight ?? 0) || ((x.weight ?? 0) === (top.weight ?? 0) && (x.reps ?? 0) > (top.reps ?? 0))) top = x;
    out.push({
      sessionId: s.id,
      date: s.startedAt,
      topWeight: top.weight ?? 0,
      topReps: top.reps ?? 0,
      bestE1rm: Math.max(...sets.map((x) => e1rm(x.weight ?? 0, x.reps ?? 0))),
      volume: setsVolume(sets),
      sets,
    });
  }
  return out;
}

export type ExRecord = {
  exerciseId: string;
  weight: number;
  reps: number;
  date: number;
  e1rm: number;
  sessions: number;
  lastDate: number;
};

/** Melhor marca de cada exercício que já foi treinado */
export function allRecords(f: Finished): ExRecord[] {
  const ids = new Set<string>();
  for (const sets of f.setsBySession.values()) for (const s of sets) ids.add(s.exerciseId);
  const out: ExRecord[] = [];
  for (const id of ids) {
    const h = exerciseHistory(f, id);
    if (!h.length) continue;
    let best = h[0];
    for (const p of h) if (p.topWeight > best.topWeight || (p.topWeight === best.topWeight && p.topReps > best.topReps)) best = p;
    out.push({
      exerciseId: id,
      weight: best.topWeight,
      reps: best.topReps,
      date: best.date,
      e1rm: Math.max(...h.map((p) => p.bestE1rm)),
      sessions: h.length,
      lastDate: h[h.length - 1].date,
    });
  }
  return out.sort((a, b) => b.lastDate - a.lastDate);
}

export type NewPR = { exerciseId: string; kind: "carga" | "1rm"; value: number; reps?: number; previous: number };

/** Recordes batidos numa sessão, comparando com tudo que veio antes dela */
export async function detectPRs(sessionId: string): Promise<NewPR[]> {
  const f = await loadFinished();
  const session = f.sessions.find((s) => s.id === sessionId);
  if (!session) return [];
  const before: Finished = { sessions: f.sessions.filter((s) => s.startedAt < session.startedAt), setsBySession: f.setsBySession };
  const mine = f.setsBySession.get(sessionId) ?? [];
  const out: NewPR[] = [];
  for (const exerciseId of new Set(mine.map((s) => s.exerciseId))) {
    const prev = exerciseHistory(before, exerciseId);
    if (!prev.length) continue; // primeira vez não conta como recorde
    const sets = mine.filter((s) => s.exerciseId === exerciseId);
    const prevTop = Math.max(...prev.map((p) => p.topWeight));
    const prevE = Math.max(...prev.map((p) => p.bestE1rm));
    const top = sets.reduce((a, s) => ((s.weight ?? 0) > (a.weight ?? 0) ? s : a), sets[0]);
    const bestE = Math.max(...sets.map((s) => e1rm(s.weight ?? 0, s.reps ?? 0)));
    if ((top.weight ?? 0) > prevTop) out.push({ exerciseId, kind: "carga", value: top.weight ?? 0, reps: top.reps ?? 0, previous: prevTop });
    else if (bestE > prevE + 0.05) out.push({ exerciseId, kind: "1rm", value: bestE, previous: prevE });
  }
  return out;
}

// ---------- Tempo ----------
export type WeekBucket = { start: number; volume: number; sessions: number };

export function weeklyBuckets(f: Finished, weeks = 8): WeekBucket[] {
  const current = startOfWeek();
  const out: WeekBucket[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = current - i * WEEK;
    const end = start + WEEK;
    const ss = f.sessions.filter((s) => s.startedAt >= start && s.startedAt < end);
    out.push({ start, sessions: ss.length, volume: ss.reduce((a, s) => a + setsVolume(f.setsBySession.get(s.id) ?? []), 0) });
  }
  return out;
}

/** Semanas seguidas batendo a meta semanal. A semana atual entra quando já foi batida. */
export function weekStreak(f: Finished, target: number) {
  const current = startOfWeek();
  const count = (start: number) => f.sessions.filter((s) => s.startedAt >= start && s.startedAt < start + WEEK).length;
  let streak = count(current) >= target ? 1 : 0;
  for (let w = current - WEEK; ; w -= WEEK) {
    if (count(w) >= target) streak++;
    else break;
    if (streak > 520) break;
  }
  return streak;
}

export function trainedDaysInMonth(f: Finished, year: number, month: number) {
  const days = new Set<number>();
  for (const s of f.sessions) {
    const d = new Date(s.startedAt);
    if (d.getFullYear() === year && d.getMonth() === month) days.add(d.getDate());
  }
  return days;
}

// ---------- Metas ----------
export type GoalWeek = { index: number; start: number; end: number; target: number; done: number; status: "met" | "missed" | "current" | "future" };

export type GoalProgress = {
  day: number;
  days: number;
  weeks: GoalWeek[];
  done: number;
  needed: number;
  finished: boolean;
  success: boolean;
  currentWeek?: GoalWeek;
};

export function goalProgress(goal: Goal, f: Finished, now = Date.now()): GoalProgress {
  const start = new Date(goal.startDate);
  start.setHours(0, 0, 0, 0);
  const s0 = start.getTime();
  const end = s0 + goal.days * DAY;
  const weeks: GoalWeek[] = [];
  for (let i = 0; i * 7 < goal.days; i++) {
    const ws = s0 + i * WEEK;
    const we = Math.min(ws + WEEK, end);
    const len = Math.round((we - ws) / DAY);
    const target = len >= 7 ? goal.perWeek : Math.max(1, Math.round((goal.perWeek * len) / 7));
    const done = f.sessions.filter((s) => s.startedAt >= ws && s.startedAt < we).length;
    const status: GoalWeek["status"] = we <= now ? (done >= target ? "met" : "missed") : ws <= now ? "current" : "future";
    weeks.push({ index: i, start: ws, end: we, target, done, status });
  }
  const done = weeks.reduce((a, w) => a + Math.min(w.done, w.target), 0);
  const needed = weeks.reduce((a, w) => a + w.target, 0);
  const finished = now >= end;
  return {
    day: Math.min(goal.days, Math.max(1, Math.floor((now - s0) / DAY) + 1)),
    days: goal.days,
    weeks,
    done,
    needed,
    finished,
    success: weeks.every((w) => w.status === "met" || (w.status === "current" && w.done >= w.target)) && finished,
    currentWeek: weeks.find((w) => w.status === "current"),
  };
}

export async function getActiveGoal() {
  return (await db.goals.toArray()).filter((g) => alive(g) && g.active).sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;
}

/** Séries feitas por grupo muscular nos últimos N dias (aquecimento já fica de fora em loadFinished) */
export function muscleSets(f: Finished, muscleOf: Map<string, string>, days = 7, now = Date.now()) {
  const out: Record<string, number> = {};
  const from = now - days * DAY;
  for (const s of f.sessions) {
    if (s.startedAt < from) continue;
    for (const x of f.setsBySession.get(s.id) ?? []) {
      const m = muscleOf.get(x.exerciseId);
      if (m) out[m] = (out[m] ?? 0) + 1;
    }
  }
  return out;
}
