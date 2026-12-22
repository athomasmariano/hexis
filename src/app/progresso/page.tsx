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
import { Band, Card, DateTile, Empty, Segmented, SectionTitle, Stat, TextLink } from "@/components/ui";
import { ExerciseThumb } from "@/components/ExerciseMedia";
import { IconChevronDown, IconChevronLeft, IconChevronRight, IconFlame, IconImage, IconTarget } from "@/components/icons";

type Tab = "resumo" | "exercicios" | "corpo" | "historico";

export default function Progresso() {
  const [tab, setTab] = useState<Tab>("resumo");
  const data = useLiveQuery(async () => {
    const [f, settings, goal, exercises] = await Promise.all([loadFinished(), getSettings(), getActiveGoal(), db.exercises.toArray()]);
    return { f, settings, goal, exercises: new Map(exercises.map((e) => [e.id, e])) };
  }, []);

  if (!data) return <div className="deep deep-edge h-[300px]" />;
  const { f, settings, goal, exercises } = data;

  const totalVolume = f.sessions.reduce((a, s) => a + setsVolume(f.setsBySession.get(s.id) ?? []), 0);
  const totalTime = f.sessions.reduce((a, s) => a + ((s.endedAt ?? s.startedAt) - s.startedAt), 0);
  const hours = Math.round(totalTime / 3600000);

  return (
    <div className="pb-36">
      <Band eyebrow="Sua evolução" title="Progresso">
        <div className="mt-6 grid grid-cols-3">
          <Stat tone="deep" label={f.sessions.length === 1 ? "treino" : "treinos"} value={f.sessions.length} size={32} />
          <Stat
            tone="deep"
            label="levantados"
            value={totalVolume >= 1000 ? (totalVolume / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : Math.round(totalVolume)}
            unit={totalVolume >= 1000 ? "t" : "kg"}
            size={32}
            className="border-l border-white/10 pl-4"
          />
          <Stat tone="deep" label="de treino" value={hours >= 1 ? hours : fmtDuration(totalTime)} unit={hours >= 1 ? "h" : undefined} size={32} className="border-l border-white/10 pl-4" />
        </div>
        <div className="mt-6">
          <Segmented
            tone="deep"
            value={tab}
            onChange={setTab}
            options={[
              ["resumo", "Resumo"],
              ["exercicios", "Exercícios"],
              ["corpo", "Corpo"],
              ["historico", "Histórico"],
            ]}
          />
        </div>
      </Band>

      <div className="px-4 pt-6">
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

  const monthDays = trainedDaysInMonth(f, new Date().getFullYear(), new Date().getMonth()).size;
  const monthLabel = (() => {
    const t = new Date(month.y, month.m, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return t.charAt(0).toUpperCase() + t.slice(1);
  })();

  return (
    <div className="space-y-9">
      {/* Meta */}
      <section>
        <SectionTitle>Meta</SectionTitle>
        {goal && progress ? (
          <GoalCard goal={goal} progress={progress} onEnd={endGoal} />
        ) : (
          <button onClick={() => setGoalSheet(true)} className="press flex w-full items-center gap-4 rounded-[22px] border-[1.5px] border-dashed border-blue/40 bg-tint/50 p-5 text-left">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[15px] bg-blue text-white shadow-blue">
              <IconTarget size={24} />
            </span>
            <div>
              <p className="t-head text-[17px] text-ink">Criar uma meta</p>
              <p className="text-[14px] leading-snug text-muted">Ex: 30 dias treinando pelo menos 4x por semana</p>
            </div>
          </button>
        )}
        <GoalSheet open={goalSheet} onClose={() => setGoalSheet(false)} />
      </section>

      {/* Constância */}
      <section>
        <SectionTitle>Constância</SectionTitle>
        <Card className="grid grid-cols-2 p-5">
          <div>
            <p className="t-num flex items-center gap-1.5 text-[40px] leading-none">
              {streak}
              <IconFlame size={22} strokeWidth={2.1} className="text-blue-ink" />
            </p>
            <p className="mt-2 text-[13.5px] leading-snug font-medium text-muted">
              {streak === 1 ? "semana seguida" : "semanas seguidas"} batendo {target}x
            </p>
          </div>
          <div className="border-l border-line pl-5">
            <p className="t-num text-[40px] leading-none">{monthDays}</p>
            <p className="mt-2 text-[13.5px] leading-snug font-medium text-muted">{monthDays === 1 ? "dia treinado" : "dias treinados"} neste mês</p>
          </div>
        </Card>
      </section>

      <AchievementsPreview />

      {/* Mapa muscular */}
      <section>
        <SectionTitle sub="Séries por músculo nos últimos 7 dias">Mapa muscular</SectionTitle>
        <Card className="p-4 pt-5">
          <BodyMap sets={muscleSets(f, new Map([...exercises].map(([id, e]) => [id, e.muscle])))} />
        </Card>
      </section>

      {/* Calendário */}
      <section>
        <SectionTitle>Calendário</SectionTitle>
        <Card className="p-4">
          <div className="mb-4 flex items-center justify-between">
            <button onClick={() => shift(-1)} className="press grid h-10 w-10 place-items-center rounded-full bg-soft text-ink-2" aria-label="Mês anterior">
              <IconChevronLeft size={19} strokeWidth={2.2} />
            </button>
            <div className="text-center">
              <p className="t-head text-[17px]">{monthLabel}</p>
              <p className="text-[12.5px] font-medium text-muted">
                <span className="t-num text-[14px] text-ink-2">{trained.size}</span> {trained.size === 1 ? "dia treinado" : "dias treinados"}
              </p>
            </div>
            <button onClick={() => shift(1)} className="press grid h-10 w-10 place-items-center rounded-full bg-soft text-ink-2" aria-label="Próximo mês">
              <IconChevronRight size={19} strokeWidth={2.2} />
            </button>
          </div>
          <Calendar y={month.y} m={month.m} trained={trained} />
        </Card>
      </section>

      {/* Volume semanal */}
      <section>
        <SectionTitle sub="Carga × repetições, últimas 8 semanas. Toque numa barra.">Volume por semana</SectionTitle>
        <Card className="p-4 pt-5">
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
      <div className="mb-2 grid grid-cols-7 text-center text-[12px] font-semibold text-faint">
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
                  className="absolute top-1/2 h-9 -translate-y-1/2 bg-tint"
                  style={{ left: prevDone ? 0 : "50%", right: nextDone ? 0 : "50%" }}
                />
              )}
              <span
                className={`t-num relative grid h-9 w-9 place-items-center rounded-full text-[16px] ${
                  done ? "bg-blue text-white" : isToday ? "text-blue-ink ring-[1.5px] ring-inset ring-blue" : "text-ink-2"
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
      <SectionTitle sub="Toque num exercício pra ver a evolução">Recordes pessoais</SectionTitle>
      <Card className="overflow-hidden">
        {records.map((r, i) => {
          const ex = exercises.get(r.exerciseId);
          return (
            <Link
              key={r.exerciseId}
              href={`/exercicios/detalhe/?id=${r.exerciseId}`}
              className={`flex items-center gap-3.5 px-4 py-3 active:bg-soft ${i ? "border-t border-line" : ""}`}
            >
              <ExerciseThumb id={r.exerciseId} muscle={ex?.muscle} size={48} />
              <div className="min-w-0 flex-1">
                <p className="t-head truncate text-[16px]">{ex?.name ?? "—"}</p>
                <p className="mt-0.5 text-[13px] font-medium text-muted">
                  {r.sessions} {r.sessions === 1 ? "sessão" : "sessões"} · 1RM {fmtKg(r.e1rm)} kg
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="t-num text-[21px] leading-none">
                  {fmtKg(r.weight)}
                  <span className="unit ml-0.5 text-[12px] text-muted">kg</span>
                </p>
                <p className="mt-1 text-[12.5px] font-medium text-muted">× {r.reps} reps</p>
              </div>
            </Link>
          );
        })}
      </Card>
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
      {sessions.map((s) => {
        const sets = f.setsBySession.get(s.id) ?? [];
        const isOpen = open === s.id;
        return (
          <Card key={s.id} className="overflow-hidden">
            <button onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left">
              <DateTile date={new Date(s.startedAt)} />
              <div className="min-w-0 flex-1">
                <p className="t-head truncate text-[16px]">{s.name}</p>
                <p className="mt-0.5 text-[13px] font-medium text-muted">
                  {fmtDuration((s.endedAt ?? s.startedAt) - s.startedAt)} · {sets.length} séries
                </p>
              </div>
              <p className="t-num text-[18px]">{fmtVolume(setsVolume(sets))}</p>
              <IconChevronDown size={18} className={`shrink-0 text-faint transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
            </button>
            {isOpen && (
              <div className="animate-fade space-y-3.5 border-t border-line px-4 pt-4 pb-4">
                {s.items.map((it) => {
                  const its = sets.filter((x) => x.itemId === it.id).sort((a, b) => a.idx - b.idx);
                  if (!its.length) return null;
                  const ex = exercises.get(it.exerciseId);
                  return (
                    <Link key={it.id} href={`/exercicios/detalhe/?id=${it.exerciseId}`} className="flex gap-3">
                      <ExerciseThumb id={it.exerciseId} muscle={ex?.muscle} size={38} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold">{ex?.name}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {its.map((x) => (
                            <span key={x.id} className="t-num rounded-[8px] bg-soft px-2 py-[3px] text-[14px] text-ink-2">
                              {fmtKg(x.weight ?? 0)}
                              <span className="text-faint">×</span>
                              {x.reps ?? 0}
                            </span>
                          ))}
                        </div>
                      </div>
                    </Link>
                  );
                })}
                <button
                  onClick={() => setShare(s.id)}
                  className="press flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-soft text-[14.5px] font-semibold text-ink active:bg-soft-2"
                >
                  <IconImage size={17} /> Gerar imagem pra compartilhar
                </button>
              </div>
            )}
          </Card>
        );
      })}
      {share && <ShareCard sessionId={share} onClose={() => setShare(null)} />}
    </div>
  );
}

function AchievementsPreview() {
  const data = useLiveQuery(() => computeAchievements(), []);
  if (!data) return null;
  const unlocked = data.list.filter((a) => a.unlocked).sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0));
  const nextOne = data.list.filter((a) => !a.unlocked).sort((a, b) => b.current / b.goal - a.current / a.goal)[0];
  return (
    <section>
      <SectionTitle action={<TextLink href="/conquistas/">Ver todas</TextLink>}>Conquistas</SectionTitle>
      <Link href="/conquistas/" className="press card block p-4">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            {unlocked.slice(0, 4).map((a) => (
              <Medal key={a.id} a={a} size={48} />
            ))}
            {!unlocked.length && nextOne && <Medal a={nextOne} size={48} />}
          </div>
          <div className="ml-auto text-right">
            <p className="t-num text-[30px] leading-none">
              {unlocked.length}
              <span className="text-[18px] text-faint">/{data.list.length}</span>
            </p>
            <p className="mt-1 text-[12.5px] font-medium text-muted">desbloqueadas</p>
          </div>
        </div>
        {nextOne && (
          <div className="mt-4 border-t border-line pt-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate text-[14px] font-medium text-muted">
                Próxima: <span className="font-semibold text-ink">{nextOne.title}</span>
              </p>
              <p className="t-num shrink-0 text-[14px] text-ink-2">{nextOne.progressLabel}</p>
            </div>
            <span className="mt-2 block h-[5px] overflow-hidden rounded-full bg-soft">
              <span className="block h-full rounded-full bg-blue" style={{ width: `${Math.min(100, (nextOne.current / nextOne.goal) * 100)}%` }} />
            </span>
          </div>
        )}
      </Link>
    </section>
  );
}
