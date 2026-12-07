import { db, alive, type Goal } from "./db";
import { goalProgress, loadFinished, setsVolume, weekStreak, type Finished } from "./stats";

export type AchievementIcon = "medal" | "flame" | "trophy" | "dumbbell" | "clock" | "target" | "spark" | "calendar";

export type Achievement = {
  id: string;
  title: string;
  desc: string;
  icon: AchievementIcon;
  current: number;
  goal: number;
  unlocked: boolean;
  unlockedAt?: number | null;
  /** texto do progresso, ex: "12 de 25 treinos" */
  progressLabel: string;
};

type Def = {
  id: string;
  title: string;
  desc: string;
  icon: AchievementIcon;
  goal: number;
  unit: (n: number) => string;
  /** número sem unidade, pro "19 de 25 treinos" */
  short?: (n: number) => string;
  /** valor acumulado ao longo do tempo: [data, valor] em ordem; o desbloqueio é a 1ª data em que valor >= meta */
  series: (c: Ctx) => [number, number][];
};

type Ctx = { f: Finished; prTimeline: number[]; target: number; goals: Goal[] };

const DAY = 86_400_000;

function cumulative(f: Finished, per: (sessionId: string) => number): [number, number][] {
  let acc = 0;
  return f.sessions.map((s) => {
    acc += per(s.id);
    return [s.startedAt, acc];
  });
}

/** Datas em que houve recorde de carga (a 1ª vez de cada exercício não conta) */
function prTimeline(f: Finished) {
  const best = new Map<string, number>();
  const out: number[] = [];
  for (const s of f.sessions) {
    const top = new Map<string, number>();
    for (const x of f.setsBySession.get(s.id) ?? []) top.set(x.exerciseId, Math.max(top.get(x.exerciseId) ?? 0, x.weight ?? 0));
    for (const [ex, w] of top) {
      const prev = best.get(ex);
      if (prev != null && w > prev) out.push(s.startedAt);
      if (prev == null || w > prev) best.set(ex, w);
    }
  }
  return out;
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
const tons = (kg: number) => `${(kg / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} t`;

const TRAINING = (goal: number, id: string, title: string, desc: string, icon: AchievementIcon = "medal"): Def => ({
  id,
  title,
  desc,
  icon,
  goal,
  unit: (n) => count(n, "treino", "treinos"),
  series: ({ f }) => f.sessions.map((s, i) => [s.startedAt, i + 1]),
});

const DEFS: Def[] = [
  TRAINING(1, "treinos-1", "Primeiro passo", "Finalize seu primeiro treino"),
  TRAINING(10, "treinos-10", "Dez de dez", "10 treinos finalizados"),
  TRAINING(25, "treinos-25", "Rotina", "25 treinos finalizados"),
  TRAINING(50, "treinos-50", "Hábito formado", "50 treinos finalizados", "flame"),
  TRAINING(100, "treinos-100", "Hexis", "100 treinos. Já faz parte de quem você é", "trophy"),
  ...[2, 4, 12].map<Def>((g) => ({
    id: `sequencia-${g}`,
    title: g === 2 ? "Constância" : g === 4 ? "Um mês sem falhar" : "Trimestre de ferro",
    desc: `${g} semanas seguidas batendo a meta semanal`,
    icon: "flame",
    goal: g,
    unit: (n) => count(n, "semana", "semanas"),
    series: ({ f, target }) => [[Date.now(), weekStreak(f, target)]],
  })),
  ...[1, 10, 25].map<Def>((g) => ({
    id: `recordes-${g}`,
    title: g === 1 ? "Novo patamar" : g === 10 ? "Colecionador" : "Quebra-recordes",
    desc: g === 1 ? "Bata seu primeiro recorde de carga" : `${g} recordes de carga batidos`,
    icon: "trophy",
    goal: g,
    unit: (n) => count(n, "recorde", "recordes"),
    series: ({ prTimeline }) => prTimeline.map((t, i) => [t, i + 1]),
  })),
  ...[10_000, 100_000, 500_000].map<Def>((g) => ({
    id: `volume-${g / 1000}t`,
    title: g === 10_000 ? "10 toneladas" : g === 100_000 ? "100 toneladas" : "500 toneladas",
    desc: `${tons(g)} levantadas no total`,
    icon: "dumbbell",
    goal: g,
    unit: tons,
    short: (n) => (n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }),
    series: ({ f }) => cumulative(f, (id) => setsVolume(f.setsBySession.get(id) ?? [])),
  })),
  {
    id: "series-1000",
    title: "Mil séries",
    desc: "1.000 séries registradas",
    icon: "spark",
    goal: 1000,
    unit: (n) => count(n, "série", "séries"),
    series: ({ f }) => cumulative(f, (id) => (f.setsBySession.get(id) ?? []).length),
  },
  {
    id: "madrugador",
    title: "Madrugador",
    desc: "Comece um treino antes das 7h",
    icon: "clock",
    goal: 1,
    unit: (n) => count(n, "treino", "treinos"),
    series: ({ f }) => cumulative(f, (id) => (new Date(f.sessions.find((s) => s.id === id)!.startedAt).getHours() < 7 ? 1 : 0)),
  },
  {
    id: "coruja",
    title: "Coruja",
    desc: "Comece um treino depois das 22h",
    icon: "clock",
    goal: 1,
    unit: (n) => count(n, "treino", "treinos"),
    series: ({ f }) => cumulative(f, (id) => (new Date(f.sessions.find((s) => s.id === id)!.startedAt).getHours() >= 22 ? 1 : 0)),
  },
  {
    id: "maratona",
    title: "Maratona",
    desc: "Um treino de 90 minutos ou mais",
    icon: "clock",
    goal: 1,
    unit: (n) => count(n, "treino", "treinos"),
    series: ({ f }) =>
      cumulative(f, (id) => {
        const s = f.sessions.find((x) => x.id === id)!;
        return (s.endedAt ?? s.startedAt) - s.startedAt >= 90 * 60_000 ? 1 : 0;
      }),
  },
  {
    id: "meta-cumprida",
    title: "Palavra cumprida",
    desc: "Termine uma meta batendo todas as semanas",
    icon: "target",
    goal: 1,
    unit: (n) => count(n, "meta", "metas"),
    series: ({ f, goals }) => {
      let n = 0;
      const out: [number, number][] = [];
      for (const g of goals) {
        const p = goalProgress(g, f);
        if (p.finished && p.weeks.every((w) => w.status === "met")) out.push([g.startDate + g.days * DAY, ++n]);
      }
      return out;
    },
  },
];

/**
 * Calcula as conquistas. Uma vez desbloqueada, ela fica guardada (mesmo que a sequência quebre depois).
 * Retorna também as que foram desbloqueadas agora.
 */
export async function computeAchievements(opts: { persist?: boolean } = {}): Promise<{ list: Achievement[]; fresh: Achievement[] }> {
  const f = await loadFinished();
  const prefs = (await db.settings.get("prefs"))?.value as { weeklyTarget?: number } | undefined;
  const goals = (await db.goals.toArray()).filter(alive);
  const stored = ((await db.settings.get("achievements"))?.value as Record<string, number> | undefined) ?? {};
  const ctx: Ctx = { f, prTimeline: prTimeline(f), target: prefs?.weeklyTarget ?? 4, goals };
  const fresh: Achievement[] = [];
  const next = { ...stored };
  const list = DEFS.map((d) => {
    const series = d.series(ctx);
    const current = series.length ? Math.max(...series.map(([, v]) => v)) : 0;
    const hit = series.find(([, v]) => v >= d.goal);
    const unlocked = Boolean(stored[d.id]) || current >= d.goal;
    const a: Achievement = {
      id: d.id,
      title: d.title,
      desc: d.desc,
      icon: d.icon,
      current,
      goal: d.goal,
      unlocked,
      unlockedAt: stored[d.id] ?? (hit ? hit[0] : null),
      progressLabel: unlocked ? d.desc : `${(d.short ?? ((n: number) => n.toLocaleString("pt-BR")))(Math.min(current, d.goal))} de ${d.unit(d.goal)}`,
    };
    if (unlocked && !stored[d.id]) {
      next[d.id] = a.unlockedAt ?? Date.now();
      fresh.push(a);
    }
    return a;
  });
  // dentro de useLiveQuery não pode gravar; quem grava é o fim do treino
  if (opts.persist && fresh.length) await db.settings.put({ key: "achievements", value: next });
  return { list, fresh };
}
