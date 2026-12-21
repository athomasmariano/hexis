"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getSettings } from "@/lib/db";
import { fmtDuration, fmtKg, fmtVolume } from "@/lib/format";
import { allRecords, getActiveGoal, goalProgress, loadFinished, muscleSets, setsVolume, trainedDaysInMonth, weekStreak, weeklyBuckets } from "@/lib/stats";
import { BodyMap } from "@/components/BodyMap";
import { Medal } from "@/components/Medal";
import { ShareCard } from "@/components/ShareCard";
import { computeAchievements } from "@/lib/achievements";
import { BarChart } from "@/components/charts";
import { GoalCard, GoalSheet } from "@/components/goals";
import { BodyTab } from "@/components/body";
import { Band, Card, DateTile, Empty, MuscleBadge, SectionTitle } from "@/components/ui";
import { ExerciseThumb } from "@/components/ExerciseMedia";
import { IconCalendar, IconChevronDown, IconChevronLeft, IconChevronRight, IconFlame, IconImage, IconTarget, IconTrophy } from "@/components/icons";

type Tab = "resumo" | "exercicios" | "corpo" | "historico";

export default function Progresso() {
  const [tab, setTab] = useState<Tab>("resumo");
  const data = useLiveQuery(async () => {
    const [f, settings, goal, exercises] = await Promise.all([loadFinished(), getSettings(), getActiveGoal(), db.exercises.toArray()]);
    return { f, settings, goal, exercises: new Map(exercises.map((e) => [e.id, e])) };
  }, []);

  if (!data) return <div className="band h-[300px]" />;
  const { f, settings, goal, exercises } = data;

  const totalVolume = f.sessions.reduce((a, s) => a + setsVolume(f.setsBySession.get(s.id) ?? []), 0);
  const totalTime = f.sessions.reduce((a, s) => a + ((s.endedAt ?? s.startedAt) - s.startedAt), 0);

  return (
    <div className="pb-36">
      <Band eyebrow="Sua evolução" title="Progresso" className="pb-6">
        <div className="mt-5 grid grid-cols-3 gap-2">
          <BandStat label="Treinos" value={String(f.sessions.length)} accent />
          <BandStat label="Volume" value={fmtVolume(totalVolume)} />
          <BandStat label="Tempo" value={fmtDuration(totalTime)} />
        </div>
        <div className="glass mt-4 grid grid-cols-4 gap-1 rounded-[18px] p-1">
          {(
            [
              ["resumo", "Resumo"],
              ["exercicios", "Exercícios"],
              ["corpo", "Corpo"],
              ["historico", "Histórico"],
            ] as [Tab, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`press h-10 rounded-[14px] font-display text-[13.5px] font-bold transition-colors ${tab === k ? "bg-white text-navy shadow-card" : "text-ice/70"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </Band>

      <div className="px-4 pt-5">
        {tab === "resumo" && <Resumo f={f} target={settings.weeklyTarget} goal={goal} exercises={exercises} />}
        {tab === "exercicios" && <Exercicios f={f} exercises={exercises} />}
        {tab === "corpo" && <BodyTab />}
        {tab === "historico" && <Historico f={f} exercises={exercises} />}
      </div>
    </div>
  );
}

/* ---------------- Resumo ---------------- */
function Resumo({ f, target, goal, exercises }: { f: Awaited<ReturnType<typeof loadFinished>>; target: number; goal: Awaited<ReturnType<typeof getActiveGoal>>; exercises: Map<string, { muscle: string }> }) {
  const [goalSheet, setGoalSheet] = useState(false);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const weeks = useMemo(() => weeklyBuckets(f, 8), [f]);
  const streak = weekStreak(f, target);
  const trained = trainedDaysInMonth(f, month.y, month.m);
  const progress = goal ? goalProgress(goal, f) : null;

  const shift = (d: number) =>
    setMonth(({ y, m }) => {
      const nm = m + d;
      return { y: y + Math.floor(nm / 12), m: ((nm % 12) + 12) % 12 };
    });

  const endGoal = async () => {
    if (!goal || !confirm(progress?.finished ? "Arquivar esta meta?" : "Encerrar esta meta antes do fim?")) return;
    await db.goals.update(goal.id, { active: false, updatedAt: Date.now() });
  };

  return (
    <div className="space-y-6">
      {/* Meta */}
      <section className="animate-rise">
        <SectionTitle>Meta</SectionTitle>
        {goal && progress ? (
          <GoalCard goal={goal} progress={progress} onEnd={endGoal} />
        ) : (
          <button onClick={() => setGoalSheet(true)} className="press flex w-full items-center gap-4 rounded-[24px] border-[1.5px] border-dashed border-royal/40 bg-tint/50 p-5 text-left">
            <span className="grad-royal grid h-12 w-12 shrink-0 place-items-center rounded-[16px] text-white shadow-glow">
              <IconTarget size={24} />
            </span>
            <div>
              <p className="font-display text-[17px] font-extrabold tracking-[-0.015em] text-ink">Criar uma meta</p>
              <p className="text-[13.5px] leading-snug text-muted">Ex: 30 dias treinando pelo menos 4x por semana</p>
            </div>
          </button>
        )}
        <GoalSheet open={goalSheet} onClose={() => setGoalSheet(false)} />
      </section>

      {/* Constância */}
      <section className="animate-rise grid grid-cols-2 gap-2.5" style={{ animationDelay: "60ms" }}>
        <Card className="p-4">
          <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-tint text-royal">
            <IconFlame size={19} />
          </span>
          <p className="tabular mt-3 font-display text-[30px] leading-none font-extrabold tracking-[-0.03em]">{streak}</p>
          <p className="mt-1 text-[13px] leading-snug font-medium text-muted">{streak === 1 ? "semana seguida" : "semanas seguidas"} batendo {target}x</p>
        </Card>
        <Card className="p-4">
          <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-tint text-royal">
            <IconCalendar size={19} />
          </span>
          <p className="tabular mt-3 font-display text-[30px] leading-none font-extrabold tracking-[-0.03em]">{trainedDaysInMonth(f, new Date().getFullYear(), new Date().getMonth()).size}</p>
          <p className="mt-1 text-[13px] leading-snug font-medium text-muted">dias treinados neste mês</p>
        </Card>
      </section>

      <AchievementsPreview />

      {/* Mapa muscular */}
      <section className="animate-rise" style={{ animationDelay: "80ms" }}>
        <SectionTitle>Mapa muscular</SectionTitle>
        <Card className="p-4">
          <p className="mb-1 text-[13px] text-muted">Séries por músculo nos últimos 7 dias</p>
          <BodyMap sets={muscleSets(f, new Map([...exercises].map(([id, e]) => [id, e.muscle])))} />
        </Card>
      </section>

      {/* Calendário */}
      <section className="animate-rise" style={{ animationDelay: "100ms" }}>
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => shift(-1)} className="press grid h-9 w-9 place-items-center rounded-full bg-soft text-ink-2" aria-label="Mês anterior">
              <IconChevronLeft size={18} />
            </button>
            <p className="font-display text-[16px] font-extrabold tracking-[-0.01em]">
              {(() => {
                const t = new Date(month.y, month.m, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
                return t.charAt(0).toUpperCase() + t.slice(1);
              })()}
            </p>
            <button onClick={() => shift(1)} className="press grid h-9 w-9 place-items-center rounded-full bg-soft text-ink-2" aria-label="Próximo mês">
              <IconChevronRight size={18} />
            </button>
          </div>
          <Calendar y={month.y} m={month.m} trained={trained} />
          <p className="mt-3 text-center text-[13px] font-medium text-muted">
            {trained.size} {trained.size === 1 ? "dia treinado" : "dias treinados"}
          </p>
        </Card>
      </section>

      {/* Volume semanal */}
      <section className="animate-rise" style={{ animationDelay: "140ms" }}>
        <SectionTitle>Volume por semana</SectionTitle>
        <Card className="p-4 pt-3">
          <p className="mb-1 text-[13px] text-muted">Carga × repetições somadas · últimas 8 semanas · toque numa barra</p>
          <BarChart
            data={weeks.map((w, i) => {
              const d = new Date(w.start);
              return {
                key: String(w.start),
                label: i === weeks.length - 1 ? "Atual" : `${d.getDate()}/${d.getMonth() + 1}`,
                value: Math.round(w.volume),
                title: i === weeks.length - 1 ? "Esta semana" : `Semana de ${d.getDate()}/${d.getMonth() + 1}`,
                caption: `${w.sessions} ${w.sessions === 1 ? "treino" : "treinos"}`,
              };
            })}
            format={fmtVolume}
            emptyText="Finalize treinos pra ver seu volume aqui"
          />
        </Card>
      </section>
    </div>
  );
}

function Calendar({ y, m, trained }: { y: number; m: number; trained: Set<number> }) {
  const first = new Date(y, m, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const today = new Date();
  const isThisMonth = today.getFullYear() === y && today.getMonth() === m;
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <div>
      <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-bold uppercase tracking-wide text-muted">
        {["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1.5">
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const done = trained.has(d);
          const isToday = isThisMonth && d === today.getDate();
          // liga dias treinados consecutivos na mesma semana
          const prevDone = done && trained.has(d - 1) && (i % 7) !== 0;
          const nextDone = done && trained.has(d + 1) && (i % 7) !== 6;
          return (
            <div key={i} className="relative grid h-10 place-items-center">
              {(prevDone || nextDone) && (
                <span
                  className="absolute top-1/2 h-8 -translate-y-1/2 bg-tint"
                  style={{ left: prevDone ? 0 : "50%", right: nextDone ? 0 : "50%" }}
                />
              )}
              <span
                className={`relative grid h-9 w-9 place-items-center rounded-full font-display text-[14px] font-bold ${
                  done ? "grad-royal text-white shadow-glow" : isToday ? "border-[1.5px] border-royal text-royal" : "text-ink-2"
                }`}
              >
                {d}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Exercícios / recordes ---------------- */
function Exercicios({ f, exercises }: { f: Awaited<ReturnType<typeof loadFinished>>; exercises: Map<string, { name: string; muscle: string }> }) {
  const records = useMemo(() => allRecords(f), [f]);
  if (!records.length)
    return (
      <Card>
        <Empty title="Sem recordes ainda" text="Cada exercício que você registrar ganha gráfico de evolução e recorde pessoal." />
      </Card>
    );
  return (
    <section>
      <SectionTitle>Recordes pessoais</SectionTitle>
      <p className="-mt-1 mb-3 px-1 text-[13.5px] text-muted">Toque num exercício pra ver a evolução.</p>
      <div className="space-y-2.5">
        {records.map((r, i) => {
          const ex = exercises.get(r.exerciseId);
          return (
            <Link
              key={r.exerciseId}
              href={`/exercicios/detalhe/?id=${r.exerciseId}`}
              className="press animate-rise flex items-center gap-3.5 rounded-[22px] bg-card p-4 shadow-card"
              style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
            >
              <ExerciseThumb id={r.exerciseId} muscle={ex?.muscle} size={48} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-[16px] font-bold tracking-[-0.01em]">{ex?.name ?? "—"}</p>
                <p className="text-[13px] text-muted">
                  {r.sessions} {r.sessions === 1 ? "sessão" : "sessões"} · 1RM est. {fmtKg(r.e1rm)} kg
                </p>
              </div>
              <div className="text-right">
                <p className="flex items-center justify-end gap-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-royal">
                  <IconTrophy size={13} /> Recorde
                </p>
                <p className="tabular font-display text-[16px] font-extrabold">
                  {fmtKg(r.weight)} kg <span className="text-[13px] font-bold text-muted">× {r.reps}</span>
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- Histórico ---------------- */
function Historico({ f, exercises }: { f: Awaited<ReturnType<typeof loadFinished>>; exercises: Map<string, { name: string; muscle: string }> }) {
  const [open, setOpen] = useState<string | null>(null);
  const [share, setShare] = useState<string | null>(null);
  const sessions = [...f.sessions].reverse();
  if (!sessions.length)
    return (
      <Card>
        <Empty title="Ainda sem treinos" text="Quando você finalizar o primeiro treino, ele aparece aqui." />
      </Card>
    );
  return (
    <div className="space-y-2.5">
      {sessions.map((s, idx) => {
        const sets = f.setsBySession.get(s.id) ?? [];
        const isOpen = open === s.id;
        return (
          <Card key={s.id} className="animate-rise overflow-hidden" style={{ animationDelay: `${Math.min(idx, 6) * 35}ms` }}>
            <button onClick={() => setOpen(isOpen ? null : s.id)} className="flex w-full items-center gap-3.5 p-4 text-left">
              <DateTile date={new Date(s.startedAt)} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-[16px] font-bold tracking-[-0.01em]">{s.name}</p>
                <p className="text-[13px] text-muted">
                  {fmtDuration((s.endedAt ?? s.startedAt) - s.startedAt)} · {sets.length} séries
                </p>
              </div>
              <div className="text-right">
                <p className="tabular font-display text-[15px] font-extrabold">{fmtVolume(setsVolume(sets))}</p>
                <IconChevronDown size={17} className={`ml-auto text-muted transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
              </div>
            </button>
            {isOpen && (
              <div className="animate-fade space-y-3 border-t border-line bg-soft/40 px-4 py-4">
                <button
                  onClick={() => setShare(s.id)}
                  className="press flex h-10 w-full items-center justify-center gap-2 rounded-[12px] bg-raised font-display text-[14px] font-bold text-royal shadow-card"
                >
                  <IconImage size={17} /> Gerar imagem pra compartilhar
                </button>
                {s.items.map((it) => {
                  const its = sets.filter((x) => x.itemId === it.id).sort((a, b) => a.idx - b.idx);
                  if (!its.length) return null;
                  const ex = exercises.get(it.exerciseId);
                  return (
                    <Link key={it.id} href={`/exercicios/detalhe/?id=${it.exerciseId}`} className="flex gap-3">
                      <ExerciseThumb id={it.exerciseId} muscle={ex?.muscle} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold">{ex?.name}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {its.map((x) => (
                            <span key={x.id} className="tabular rounded-full bg-raised px-2.5 py-1 font-display text-[12.5px] font-bold text-ink-2 shadow-card">
                              {fmtKg(x.weight ?? 0)} kg × {x.reps ?? 0}
                            </span>
                          ))}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>
        );
      })}
      {share && <ShareCard sessionId={share} onClose={() => setShare(null)} />}
    </div>
  );
}

function BandStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-[18px] px-3.5 py-3 ${accent ? "grad-royal shadow-glow" : "glass"}`}>
      <p className={`text-[10.5px] font-bold uppercase tracking-[0.12em] ${accent ? "text-white/80" : "text-ice/60"}`}>{label}</p>
      <p className="tabular mt-0.5 truncate font-display text-[21px] leading-tight font-extrabold tracking-[-0.025em]">{value}</p>
    </div>
  );
}

function AchievementsPreview() {
  const data = useLiveQuery(() => computeAchievements(), []);
  if (!data) return null;
  const unlocked = data.list.filter((a) => a.unlocked).sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0));
  const nextOne = data.list.filter((a) => !a.unlocked).sort((a, b) => b.current / b.goal - a.current / a.goal)[0];
  return (
    <section className="animate-rise" style={{ animationDelay: "70ms" }}>
      <SectionTitle
        action={
          <Link href="/conquistas/" className="text-[15px] font-semibold text-royal">
            Ver todas
          </Link>
        }
      >
        Conquistas
      </SectionTitle>
      <Link href="/conquistas/" className="press block rounded-[24px] bg-card p-4 shadow-card">
        <div className="flex items-center gap-2">
          {unlocked.slice(0, 4).map((a) => (
            <Medal key={a.id} a={a} size={50} />
          ))}
          {!unlocked.length && nextOne && <Medal a={nextOne} size={50} />}
          <div className="ml-1.5 min-w-0 flex-1">
            <p className="tabular font-display text-[22px] leading-none font-extrabold tracking-[-0.02em]">
              {unlocked.length}
              <span className="text-[14px] font-bold text-muted">/{data.list.length}</span>
            </p>
            <p className="mt-0.5 text-[12.5px] text-muted">desbloqueadas</p>
          </div>
        </div>
        {nextOne && (
          <div className="mt-3 rounded-[14px] bg-soft px-3 py-2.5">
            <p className="text-[12.5px] text-muted">
              Próxima: <span className="font-bold text-ink">{nextOne.title}</span> · {nextOne.progressLabel}
            </p>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-raised">
              <span className="block h-full rounded-full bg-royal" style={{ width: `${Math.min(100, (nextOne.current / nextOne.goal) * 100)}%` }} />
            </span>
          </div>
        )}
      </Link>
    </section>
  );
}
