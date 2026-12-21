"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, alive, getSettings } from "@/lib/db";
import { nextRoutine, startSession, getActiveSession } from "@/lib/workout";
import { fmtDuration, fmtVolume, greeting, startOfWeek } from "@/lib/format";
import { routineTile } from "@/lib/theme";
import { Band, Button, Card, DateTile, Empty, MuscleTag, Ring, SectionTitle } from "@/components/ui";
import { GoalCard } from "@/components/goals";
import { getActiveGoal, goalProgress, loadFinished, weekStreak } from "@/lib/stats";
import { IconChevronRight, IconClock, IconFlame, IconPlay, IconPlus } from "@/components/icons";

const WEEK = ["S", "T", "Q", "Q", "S", "S", "D"];

export default function Hoje() {
  const router = useRouter();
  const settings = useLiveQuery(() => getSettings(), []);
  const active = useLiveQuery(async () => (await getActiveSession()) ?? null, []);
  const activeSets = useLiveQuery(
    async () => (active ? (await db.sets.where("sessionId").equals(active.id).toArray()).filter(alive) : []),
    [active?.id],
  );
  const routines = useLiveQuery(async () => (await db.routines.orderBy("order").toArray()).filter(alive), []);
  const suggested = useLiveQuery(() => nextRoutine(), []);
  const exercises = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), []);
  const finished = useLiveQuery(
    async () => (await db.sessions.toArray()).filter((s) => alive(s) && s.endedAt).sort((a, b) => b.startedAt - a.startedAt),
    [],
  );
  const goalData = useLiveQuery(async () => {
    const [goal, f, st] = await Promise.all([getActiveGoal(), loadFinished(), getSettings()]);
    return { goal, progress: goal ? goalProgress(goal, f) : null, streak: weekStreak(f, st.weeklyTarget) };
  }, []);
  const recentStats = useLiveQuery(async () => {
    const out: Record<string, { volume: number; sets: number }> = {};
    for (const s of (finished ?? []).slice(0, 4)) {
      const sets = (await db.sets.where("sessionId").equals(s.id).toArray()).filter((x) => alive(x) && x.done && x.kind !== "warmup");
      out[s.id] = { volume: sets.reduce((a, x) => a + (x.weight ?? 0) * (x.reps ?? 0), 0), sets: sets.length };
    }
    return out;
  }, [finished]);

  if (!routines || !finished || !settings) return <div className="band h-[300px]" />;

  const weekStart = startOfWeek();
  const weekSessions = finished.filter((s) => s.startedAt >= weekStart);
  const trainedDays = new Set(weekSessions.map((s) => (new Date(s.startedAt).getDay() + 6) % 7));
  const today = (new Date().getDay() + 6) % 7;
  const target = settings.weeklyTarget;
  const left = Math.max(0, target - weekSessions.length);

  const start = async (routineId?: string) => {
    const r = routineId ? routines.find((x) => x.id === routineId) : null;
    await startSession(r ?? null);
    router.push("/treino/");
  };

  const name = settings.name?.trim();
  const dateLabel = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const suggestedIndex = suggested ? routines.findIndex((r) => r.id === suggested.id) : 0;
  const estMin = suggested
    ? Math.round(suggested.items.reduce((a, it) => a + it.sets * (it.restSec + 45), 0) / 60)
    : 0;
  const muscles = suggested
    ? [...new Set(suggested.items.map((it) => exercises?.get(it.exerciseId)?.muscle).filter(Boolean) as string[])]
    : [];
  const activeDone = (activeSets ?? []).filter((s) => s.done).length;

  return (
    <div className="pb-36">
      <Band
        eyebrow={dateLabel}
        right={
          <Link href="/ajustes/" aria-label="Ajustes" className="press glass grid h-10 w-10 place-items-center rounded-full font-display text-[16px] font-extrabold text-white">
            {name ? name[0].toUpperCase() : "H"}
          </Link>
        }
        title={
          name ? (
            <>
              {greeting()},<br />
              <span className="grad-text">{name}</span>
            </>
          ) : (
            greeting()
          )
        }
        className="pb-[72px]"
      >
        {/* Semana */}
        <div className="glass mt-6 rounded-[24px] p-4">
          <div className="flex items-center gap-4">
            <Ring value={weekSessions.length / target} size={66} stroke={7} id="week-ring">
              <span className="font-display text-[17px] font-extrabold tabular">
                {weekSessions.length}
                <span className="text-[12px] text-ice/60">/{target}</span>
              </span>
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 font-display text-[16px] font-bold">
                <IconFlame size={17} className="text-sky" /> Sua semana
              </p>
              <p className="mt-0.5 text-[14px] leading-snug text-ice/70">
                {left === 0 ? "Meta da semana batida. Respeito." : `Faltam ${left} ${left === 1 ? "treino" : "treinos"} pra sua meta de ${target}.`}
              </p>
              {(goalData?.streak ?? 0) > 0 && (
                <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-sky/15 px-2.5 py-0.5 text-[12px] font-bold text-sky">
                  {goalData!.streak} {goalData!.streak === 1 ? "semana seguida" : "semanas seguidas"}
                </p>
              )}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1">
            {WEEK.map((d, i) => {
              const done = trainedDays.has(i);
              const isToday = i === today;
              return (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <span
                    className={`grid h-9 w-9 place-items-center rounded-full font-display text-[13px] font-bold transition-all ${
                      done
                        ? "bg-white text-royal shadow-[0_6px_16px_-6px_rgba(140,196,255,0.9)]"
                        : isToday
                          ? "border-[1.5px] border-sky text-white"
                          : "bg-white/[0.07] text-ice/45"
                    }`}
                  >
                    {done ? "✓" : d}
                  </span>
                  {isToday && <span className="h-1 w-1 rounded-full bg-sky" />}
                </div>
              );
            })}
          </div>
        </div>
      </Band>

      <div className="relative -mt-12 space-y-6 px-4">
        {active && (
          <Link href="/treino/" className="press grad-hero animate-rise block overflow-hidden rounded-[26px] p-5 text-white shadow-float">
            <div className="flex items-center gap-3">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky/80" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-sky" />
              </span>
              <p className="flex-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-ice/80">Treino em andamento</p>
              <IconChevronRight className="text-ice/80" />
            </div>
            <p className="mt-2 font-display text-[26px] font-extrabold tracking-[-0.02em]">{active.name}</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky to-white"
                style={{ width: `${activeSets?.length ? (activeDone / activeSets.length) * 100 : 0}%` }}
              />
            </div>
            <p className="mt-2 text-[13px] text-ice/75">
              {activeDone} de {activeSets?.length ?? 0} séries · toque pra continuar
            </p>
          </Link>
        )}

        {routines.length === 0 ? (
          <Card className="animate-rise">
            <Empty
              title="Monte sua primeira ficha"
              text="Crie seus treinos A, B, C com exercícios, séries e descanso. Depois é só dar play."
              action={
                <Link href="/fichas/editar/">
                  <Button>
                    <IconPlus size={20} strokeWidth={2.4} /> Criar ficha
                  </Button>
                </Link>
              }
            />
          </Card>
        ) : (
          !active &&
          suggested && (
            <Card className="animate-rise overflow-hidden">
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-tint px-3 py-1 text-[11.5px] font-bold uppercase tracking-[0.12em] text-royal">Próximo treino</span>
                  <span
                    className="grid h-10 w-10 place-items-center rounded-[13px] font-display text-[18px] font-extrabold text-white shadow-glow"
                    style={{ background: routineTile(suggestedIndex) }}
                  >
                    {String.fromCharCode(65 + Math.max(0, suggestedIndex))}
                  </span>
                </div>
                <p className="mt-3 font-display text-[28px] leading-tight font-extrabold tracking-[-0.025em]">{suggested.name}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] font-medium text-muted">
                  <span>{suggested.items.length} exercícios</span>
                  <span>{suggested.items.reduce((a, i) => a + i.sets, 0)} séries</span>
                  <span className="flex items-center gap-1">
                    <IconClock size={15} /> ~{estMin} min
                  </span>
                </div>
                {muscles.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {muscles.map((m) => (
                      <MuscleTag key={m} muscle={m} small />
                    ))}
                  </div>
                )}

                <ol className="mt-4 space-y-0.5 rounded-[18px] bg-soft/70 p-2">
                  {suggested.items.slice(0, 5).map((it, i) => (
                    <li key={it.id} className="flex items-center gap-3 rounded-[12px] px-2 py-2">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-raised font-display text-[12px] font-bold text-royal shadow-card">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{exercises?.get(it.exerciseId)?.name ?? "—"}</span>
                      <span className="tabular shrink-0 font-display text-[13.5px] font-bold text-ink-2">
                        {it.sets}×{it.repMin === it.repMax ? it.repMin : `${it.repMin}–${it.repMax}`}
                      </span>
                    </li>
                  ))}
                  {suggested.items.length > 5 && (
                    <li className="px-2 py-1.5 text-[13.5px] font-medium text-muted">+ {suggested.items.length - 5} exercícios</li>
                  )}
                </ol>

                <Button className="mt-5 w-full" onClick={() => start(suggested.id)}>
                  <IconPlay size={17} /> Começar treino
                </Button>
              </div>
              <div className="border-t border-line bg-soft/40 px-5 py-3.5">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">Ou treinar</p>
                <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
                  {routines
                    .filter((r) => r.id !== suggested.id)
                    .map((r) => (
                      <button key={r.id} onClick={() => start(r.id)} className="press shrink-0 rounded-full bg-raised px-4 py-2 text-[14px] font-semibold text-ink-2 shadow-card">
                        {r.name}
                      </button>
                    ))}
                  <button onClick={() => start()} className="press shrink-0 rounded-full border-[1.5px] border-dashed border-royal/35 px-4 py-2 text-[14px] font-semibold text-royal">
                    Treino livre
                  </button>
                </div>
              </div>
            </Card>
          )
        )}

        {goalData?.goal && goalData.progress && (
          <Link href="/progresso/" className="animate-rise block" style={{ animationDelay: "40ms" }}>
            <GoalCard goal={goalData.goal} progress={goalData.progress} compact />
          </Link>
        )}

        {finished.length > 0 && (
          <section className="animate-rise" style={{ animationDelay: "80ms" }}>
            <SectionTitle
              action={
                <Link href="/progresso/" className="text-[15px] font-semibold text-royal">
                  Ver tudo
                </Link>
              }
            >
              Últimos treinos
            </SectionTitle>
            <Card className="overflow-hidden">
              {finished.slice(0, 4).map((s, i) => {
                const st = recentStats?.[s.id];
                const d = new Date(s.startedAt);
                return (
                  <div key={s.id} className={`flex items-center gap-3.5 px-4 py-3.5 ${i ? "border-t border-line" : ""}`}>
                    <DateTile date={d} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-semibold">{s.name}</p>
                      <p className="text-[13px] text-muted">
                        {fmtDuration((s.endedAt ?? s.startedAt) - s.startedAt)} · {st?.sets ?? 0} séries
                      </p>
                    </div>
                    <p className="tabular font-display text-[15px] font-extrabold tracking-[-0.01em]">{fmtVolume(st?.volume ?? 0)}</p>
                  </div>
                );
              })}
            </Card>
          </section>
        )}
      </div>
    </div>
  );
}
