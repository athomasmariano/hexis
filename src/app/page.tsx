"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, alive, getSettings } from "@/lib/db";
import { nextRoutine, startSession, getActiveSession } from "@/lib/workout";
import { fmtDuration, fmtVolume, greeting, startOfWeek } from "@/lib/format";
import { dailyLedger, todayIndex } from "@/lib/ledger";
import { Button, Card, DateTile, Empty, Ledger, MuscleTag, Plate, SectionTitle, TextLink, Ticks } from "@/components/ui";
import { GoalCard } from "@/components/goals";
import { ExerciseThumb } from "@/components/ExerciseMedia";
import { getActiveGoal, goalProgress, loadFinished, weekStreak } from "@/lib/stats";
import { IconChevronRight, IconFlame, IconPlay, IconPlus } from "@/components/icons";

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
    const ledger = dailyLedger(f, 9);
    return { goal, progress: goal ? goalProgress(goal, f) : null, streak: weekStreak(f, st.weeklyTarget), ledger, today: todayIndex(ledger) };
  }, []);
  const recentStats = useLiveQuery(async () => {
    const out: Record<string, { volume: number; sets: number }> = {};
    for (const s of (finished ?? []).slice(0, 4)) {
      const sets = (await db.sets.where("sessionId").equals(s.id).toArray()).filter((x) => alive(x) && x.done && x.kind !== "warmup");
      out[s.id] = { volume: sets.reduce((a, x) => a + (x.weight ?? 0) * (x.reps ?? 0), 0), sets: sets.length };
    }
    return out;
  }, [finished]);

  if (!routines || !finished || !settings) return <div className="deep deep-edge h-[420px]" />;

  const weekStart = startOfWeek();
  const weekSessions = finished.filter((s) => s.startedAt >= weekStart);
  const target = settings.weeklyTarget;
  const done = weekSessions.length;
  const left = Math.max(0, target - done);
  const streak = goalData?.streak ?? 0;

  const start = async (routineId?: string) => {
    const r = routineId ? routines.find((x) => x.id === routineId) : null;
    await startSession(r ?? null);
    router.push("/treino/");
  };

  const name = settings.name?.trim();
  const dateLabel = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }).replace("-feira", "");
  const suggestedIndex = suggested ? routines.findIndex((r) => r.id === suggested.id) : 0;
  const estMin = suggested ? Math.round(suggested.items.reduce((a, it) => a + it.sets * (it.restSec + 45), 0) / 60) : 0;
  const muscles = suggested ? [...new Set(suggested.items.map((it) => exercises?.get(it.exerciseId)?.muscle).filter(Boolean) as string[])] : [];
  const activeDone = (activeSets ?? []).filter((s) => s.done).length;
  const others = suggested ? routines.filter((r) => r.id !== suggested.id) : routines;

  return (
    <div className="pb-36">
      {/* ---------- Topo: a semana e a linha ---------- */}
      <header className="deep deep-edge pt-safe px-5 pb-5">
        <div className="flex min-h-11 items-center justify-between gap-3 pt-1">
          <p className="text-[14px] font-medium text-ice/80 first-letter:uppercase">{dateLabel}</p>
          <Link
            href="/ajustes/"
            aria-label="Ajustes"
            className="press t-head grid h-10 w-10 place-items-center rounded-full bg-white/[0.09] text-[16px] text-white ring-1 ring-inset ring-white/[0.08]"
          >
            {name ? name[0].toUpperCase() : "H"}
          </Link>
        </div>
        <h1 className="t-display mt-1.5 text-[34px] text-white">
          {greeting()}
          {name ? `, ${name}` : ""}
        </h1>

        <div className="mt-7 flex items-end justify-between gap-4">
          <div>
            <p className="t-num text-[62px] leading-[0.82] text-white">
              {done}
              <span className="text-ice/40">/{target}</span>
            </p>
            <p className="mt-2.5 text-[14.5px] font-medium text-ice/80">
              {left === 0 ? "Semana fechada. Respeito." : `${done === 1 ? "treino" : "treinos"} nesta semana · ${left === 1 ? "falta 1" : `faltam ${left}`}`}
            </p>
          </div>
          {streak > 0 && (
            <div className="pb-[3px] text-right">
              <p className="t-num flex items-center justify-end gap-1 text-[30px] leading-none text-white">
                <IconFlame size={20} strokeWidth={2.1} className="text-ice" />
                {streak}
              </p>
              <p className="mt-1.5 text-[13px] font-medium text-ice/70">{streak === 1 ? "semana na meta" : "semanas na meta"}</p>
            </div>
          )}
        </div>

        {goalData && (
          <div className="mt-5">
            <Ledger days={goalData.ledger} today={goalData.today} caption="Últimas 8 semanas" height={58} />
          </div>
        )}
      </header>

      <div className="space-y-8 px-4 pt-5">
        {/* ---------- Treino em andamento ---------- */}
        {active && (
          <Link href="/treino/" className="press block overflow-hidden rounded-[24px] bg-abyss p-5 text-white shadow-lift ring-1 ring-inset ring-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ice/70" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-ice" />
              </span>
              <p className="flex-1 text-[13.5px] font-medium text-ice/80">Treino em andamento</p>
              <span className="flex items-center gap-0.5 text-[14px] font-semibold text-white">
                Continuar <IconChevronRight size={17} strokeWidth={2.3} />
              </span>
            </div>
            <p className="t-display mt-3 text-[26px]" style={{ fontStretch: "108%" }}>
              {active.name}
            </p>
            <Ticks className="mt-4" total={activeSets?.length ?? 0} done={activeDone} />
            <p className="mt-2.5 text-[13px] font-medium text-ice/70">
              <span className="t-num text-[15px] text-white">{activeDone}</span> de {activeSets?.length ?? 0} séries feitas
            </p>
          </Link>
        )}

        {/* ---------- Próximo treino ---------- */}
        {routines.length === 0 ? (
          <Card>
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
            <section>
              <Card className="overflow-hidden">
                <div className="p-5 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <Plate index={suggestedIndex} size={30} />
                    <p className="flex-1 text-[14px] font-medium text-muted">Próximo treino</p>
                    <p className="text-[13.5px] font-medium text-muted">
                      ~<span className="t-num text-[16px] text-ink">{estMin}</span> min
                    </p>
                  </div>
                  <p className="t-display mt-2.5 text-[30px] !leading-[1.05]" style={{ fontStretch: "108%" }}>
                    {suggested.name}
                  </p>
                  {muscles.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {muscles.map((m) => (
                        <MuscleTag key={m} muscle={m} small />
                      ))}
                    </div>
                  )}
                </div>

                <ol className="mx-5 border-t border-line">
                  {suggested.items.slice(0, suggested.items.length > 4 ? 3 : 4).map((it) => {
                    const ex = exercises?.get(it.exerciseId);
                    return (
                      <li key={it.id} className="flex items-center gap-3 border-b border-line py-2 last:border-b-0">
                        <ExerciseThumb id={ex?.id} muscle={ex?.muscle} size={38} />
                        <span className="min-w-0 flex-1 truncate text-[15.5px] font-medium">{ex?.name ?? "—"}</span>
                        <span className="t-num shrink-0 text-[16px] text-ink-2">
                          {it.sets}
                          <span className="text-faint">×</span>
                          {it.repMin === it.repMax ? it.repMin : `${it.repMin}–${it.repMax}`}
                        </span>
                      </li>
                    );
                  })}
                  {suggested.items.length > 4 && (
                    <li className="py-2.5 text-[14px] font-medium text-muted">
                      e mais {suggested.items.length - 3} {suggested.items.length - 3 === 1 ? "exercício" : "exercícios"}
                    </li>
                  )}
                </ol>

                <div className="p-5 pt-3">
                  <Button className="w-full" onClick={() => start(suggested.id)}>
                    <IconPlay size={16} /> Começar treino
                  </Button>
                </div>
              </Card>

              <p className="mt-6 mb-2.5 px-1 text-[14px] font-medium text-muted">Ou treinar outra coisa</p>
              <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
                {others.map((r) => {
                  const i = routines.findIndex((x) => x.id === r.id);
                  return (
                    <button key={r.id} onClick={() => start(r.id)} className="press card flex w-[156px] shrink-0 flex-col items-start gap-3 p-3.5 text-left">
                      <Plate index={i} size={30} />
                      <span className="mt-auto block w-full">
                        <span className="t-head line-clamp-2 block text-[15.5px] leading-[1.2]">{r.name}</span>
                        <span className="block text-[12.5px] font-medium text-muted">{r.items.length} exercícios</span>
                      </span>
                    </button>
                  );
                })}
                <button
                  onClick={() => start()}
                  className="press flex w-[156px] shrink-0 flex-col items-start gap-3 rounded-[22px] border-[1.5px] border-dashed border-line-2 p-3.5 text-left"
                >
                  <span className="grid h-[30px] w-[30px] place-items-center rounded-[10px] bg-soft text-ink-2">
                    <IconPlus size={17} strokeWidth={2.3} />
                  </span>
                  <span className="mt-auto block">
                    <span className="t-head block text-[15.5px]">Treino livre</span>
                    <span className="block text-[12.5px] font-medium text-muted">Monte na hora</span>
                  </span>
                </button>
              </div>
            </section>
          )
        )}

        {/* ---------- Meta ---------- */}
        {goalData?.goal && goalData.progress && (
          <Link href="/progresso/" className="press block">
            <GoalCard goal={goalData.goal} progress={goalData.progress} compact />
          </Link>
        )}

        {/* ---------- Últimos treinos ---------- */}
        {finished.length > 0 && (
          <section>
            <SectionTitle action={<TextLink href="/progresso/">Ver tudo</TextLink>}>Últimos treinos</SectionTitle>
            <Card className="overflow-hidden">
              {finished.slice(0, 4).map((s, i) => {
                const st = recentStats?.[s.id];
                return (
                  <div key={s.id} className={`flex items-center gap-3.5 px-4 py-3 ${i ? "border-t border-line" : ""}`}>
                    <DateTile date={new Date(s.startedAt)} />
                    <div className="min-w-0 flex-1">
                      <p className="t-head truncate text-[16px]">{s.name}</p>
                      <p className="mt-0.5 text-[13px] font-medium text-muted">
                        {fmtDuration((s.endedAt ?? s.startedAt) - s.startedAt)} · {st?.sets ?? 0} séries
                      </p>
                    </div>
                    <p className="t-num text-[18px]">{fmtVolume(st?.volume ?? 0)}</p>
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
