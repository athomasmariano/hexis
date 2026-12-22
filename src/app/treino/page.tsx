"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, alive, counts, getSettings, type SessionItem, type SetKind, type SetLog, type Exercise } from "@/lib/db";
import { suggestNext, type Suggestion } from "@/lib/progression";
import { detectPRs, loadFinished, type NewPR } from "@/lib/stats";
import { dailyLedger, todayIndex, type LedgerDay } from "@/lib/ledger";
import { computeAchievements, type Achievement } from "@/lib/achievements";
import { ShareCard } from "@/components/ShareCard";
import { Medal } from "@/components/Medal";
import {
  addExerciseToSession,
  addSet,
  discardSession,
  finishSession,
  getActiveSession,
  getPreviousSets,
  groupItems,
  removeItemFromSession,
  removeSet,
  toggleSuperset,
  updateSet,
} from "@/lib/workout";
import { fmtClock, fmtDuration, fmtKg, fmtRest, fmtVolume, parseNum } from "@/lib/format";
import { ExercisePicker } from "@/components/ExercisePicker";
import { RestTimer, clearRest, startRest, unlockAudio } from "@/components/RestTimer";
import { Button, Empty, Ledger, Sheet, Stat, Ticks } from "@/components/ui";
import { ExerciseAnimation, ExerciseThumb } from "@/components/ExerciseMedia";
import { NoteField } from "@/components/NoteField";
import { IconArrowRight, IconCheck, IconChevronRight, IconLink, IconMore, IconPin, IconPlus, IconShare, IconSpark, IconTrend, IconTrophy, IconTrash } from "@/components/icons";

/** Modo foco: a tela de treino fica sempre escura, em qualquer tema */
const FOCUS_BG = "#070c1c";
function useFocusPage() {
  useEffect(() => {
    const b = document.body.style.background;
    const h = document.documentElement.style.background;
    document.body.style.background = FOCUS_BG;
    document.documentElement.style.background = FOCUS_BG;
    return () => {
      document.body.style.background = b;
      document.documentElement.style.background = h;
    };
  }, []);
}

export default function Treino() {
  useFocusPage();
  const router = useRouter();
  const session = useLiveQuery(async () => (await getActiveSession()) ?? null, []);
  const sets = useLiveQuery(
    async () => (session ? (await db.sets.where("sessionId").equals(session.id).toArray()).filter(alive) : []),
    [session?.id],
  );
  const exercises = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), []);
  const settings = useLiveQuery(() => getSettings(), []);
  const [picker, setPicker] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const now = useNow();

  const totals = useMemo(() => {
    const list = sets ?? [];
    const done = list.filter((s) => s.done);
    const work = done.filter(counts);
    return { total: list.length, done: done.length, volume: work.reduce((a, s) => a + (s.weight ?? 0) * (s.reps ?? 0), 0) };
  }, [sets]);

  if (session === undefined || !exercises) return <div className="surface-focus min-h-dvh" />;

  if (session === null && !summary) {
    return (
      <div className="surface-focus pt-safe min-h-dvh px-5">
        <div className="mt-20 rounded-[28px] bg-white/[0.04] ring-1 ring-inset ring-white/[0.07]">
          <Empty
            dark
            title="Nenhum treino rolando"
            text="Escolha uma ficha na tela Hoje pra começar."
            action={
              <Link href="/">
                <Button variant="white">Ir pra Hoje</Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const finish = async () => {
    if (!session) return;
    const doneItems = new Set((sets ?? []).filter((s) => s.done).map((s) => s.itemId));
    const workSets = (sets ?? []).filter((s) => s.done && counts(s)).length;
    const base = { name: session.name, duration: Date.now() - session.startedAt, sets: workSets, volume: totals.volume, exercises: doneItems.size };
    await computeAchievements({ persist: true }); // guarda as conquistas que já existiam, pra mostrar só as novas
    await finishSession(session.id);
    const prs = (await detectPRs(session.id)).map((p) => ({ ...p, name: exercises.get(p.exerciseId)?.name ?? "Exercício" }));
    const { fresh } = await computeAchievements({ persist: true });
    const f = await loadFinished();
    const ledger = dailyLedger(f, 9);
    const s: SummaryData = { ...base, prs, achievements: fresh, sessionId: session.id, ledger, today: todayIndex(ledger) };
    clearRest();
    setConfirmFinish(false);
    setSummary(s);
  };

  const discard = async () => {
    if (!session || !confirm("Descartar este treino? Nada dele será salvo.")) return;
    await discardSession(session.id);
    clearRest();
    router.push("/");
  };

  return (
    <div className="surface-focus min-h-dvh text-white">
      {session && (
        <>
          <header className="pt-safe sticky top-0 z-30 border-b border-white/[0.05] bg-[#070c1c]/[0.88] px-5 pb-4 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3 pt-1.5">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[13px] font-medium text-ice/70">
                  <span className="animate-breathe h-[7px] w-[7px] rounded-full bg-[#5b86ff]" />
                  Treinando
                </p>
                <p className="t-head mt-0.5 truncate text-[20px] leading-tight">{session.name}</p>
              </div>
              <Button variant="white" size="md" className="!h-11 !rounded-full !px-5" onClick={() => (totals.done ? setConfirmFinish(true) : discard())}>
                Finalizar
              </Button>
            </div>
            <Ticks className="mt-4" total={totals.total} done={totals.done} />
          </header>

          {/* painel de números: sem caixas, só o número e o que ele é */}
          <div className="grid grid-cols-3 px-5 pt-3 pb-1">
            <FocusMetric label="Tempo" value={fmtClock((now - session.startedAt) / 1000)} />
            <FocusMetric label="Séries" value={String(totals.done)} suffix={`/${totals.total}`} divider />
            <FocusMetric label="Volume" value={fmtVolumeNum(totals.volume)} suffix={totals.volume >= 1000 ? " t" : " kg"} divider />
          </div>

          <div className="space-y-3 px-3 pt-5 pb-56">
            {groupItems(session.items).map((group) => {
              const blocks = group.map((item) => {
                const idx = session.items.findIndex((x) => x.id === item.id);
                return (
                  <ExerciseBlock
                    key={item.id}
                    sessionId={session.id}
                    item={item}
                    exercise={exercises.get(item.exerciseId)}
                    next={session.items[idx + 1] ? exercises.get(session.items[idx + 1].exerciseId) : undefined}
                    isLast={idx === session.items.length - 1}
                    step={settings?.weightStep ?? 2.5}
                    askRir={settings?.askRir ?? true}
                    grouped={group.length > 1}
                    sets={(sets ?? []).filter((s) => s.itemId === item.id).sort((a, b) => a.idx - b.idx)}
                  />
                );
              });
              if (group.length === 1) return blocks;
              return (
                <div key={group[0].id} className="rounded-[30px] bg-[#5b86ff]/[0.07] p-1.5 ring-1 ring-inset ring-[#5b86ff]/25">
                  <div className="flex items-center gap-2.5 px-3.5 pt-2.5 pb-3">
                    <span className="t-head rounded-full bg-[#4a78ff] px-2.5 py-[3px] text-[12.5px] text-white">{group.length === 2 ? "Bi-set" : "Tri-set"}</span>
                    <span className="text-[13px] text-ice/65">Uma série de cada, sem pausa. Descansa no fim.</span>
                  </div>
                  <div className="space-y-1.5">{blocks}</div>
                </div>
              );
            })}

            {!session.items.length && (
              <div className="rounded-[28px] bg-white/[0.04] ring-1 ring-inset ring-white/[0.07]">
                <Empty dark title="Treino livre" text="Adicione os exercícios conforme for fazendo." />
              </div>
            )}

            <button
              onClick={() => setPicker(true)}
              className="press t-head flex h-[60px] w-full items-center justify-center gap-2.5 rounded-[22px] border-[1.5px] border-dashed border-white/[0.16] text-[16px] text-white/90 active:bg-white/[0.04]"
            >
              <IconPlus size={19} strokeWidth={2.4} />
              Adicionar exercício
            </button>
            <button onClick={discard} className="press w-full py-4 text-[14.5px] font-semibold text-[#ff8589]">
              Descartar treino
            </button>
          </div>

          <ExercisePicker
            open={picker}
            onClose={() => setPicker(false)}
            onPick={async (ids) => {
              for (const id of ids) await addExerciseToSession(session.id, id);
            }}
          />

          <Sheet open={confirmFinish} onClose={() => setConfirmFinish(false)} title="Finalizar treino?">
            <div className="px-5 pb-3 text-ink">
              <div className="card grid grid-cols-3 p-4">
                <Stat label="séries" value={totals.done} size={28} />
                <Stat label="levantados" value={fmtVolumeNum(totals.volume)} unit={totals.volume >= 1000 ? "t" : "kg"} size={28} className="border-l border-line pl-4" />
                <Stat label="de treino" value={fmtDuration(now - session.startedAt)} size={28} className="border-l border-line pl-4" />
              </div>
              <p className="mt-3.5 px-1 text-[14.5px] leading-snug text-ink-2">
                {totals.total - totals.done > 0
                  ? `${totals.total - totals.done} ${totals.total - totals.done === 1 ? "série não marcada vai" : "séries não marcadas vão"} ficar de fora do registro.`
                  : "Todas as séries foram feitas. Treino completo."}
              </p>
              <Button className="mt-5 w-full" onClick={finish}>
                Salvar treino
              </Button>
              <Button variant="soft" className="mt-2.5 w-full" onClick={() => setConfirmFinish(false)}>
                Continuar treinando
              </Button>
            </div>
          </Sheet>

          <RestTimer />
        </>
      )}

      {summary && <Summary data={summary} onClose={() => router.push("/")} />}
    </div>
  );
}

const fmtVolumeNum = (n: number) => (n >= 1000 ? (n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : fmtKg(n));

function FocusMetric({ label, value, suffix, divider }: { label: string; value: string; suffix?: string; divider?: boolean }) {
  return (
    <div className={`min-w-0 ${divider ? "border-l border-white/[0.08] pl-4" : ""}`}>
      <p className="t-num truncate text-[32px] leading-none text-white">
        {value}
        {suffix && <span className="text-[0.62em] text-ice/45">{suffix}</span>}
      </p>
      <p className="mt-1.5 text-[12.5px] font-medium text-ice/55">{label}</p>
    </div>
  );
}

type SummaryData = {
  sessionId: string;
  name: string;
  duration: number;
  sets: number;
  volume: number;
  exercises: number;
  prs: (NewPR & { name: string })[];
  achievements: Achievement[];
  ledger: LedgerDay[];
  today: number;
};

function Summary({ data, onClose }: { data: SummaryData; onClose: () => void }) {
  const [share, setShare] = useState(false);
  const bigUnit = data.volume >= 1000 ? "t" : "kg";
  return (
    <div className="surface-focus pt-safe pb-safe animate-fade fixed inset-0 z-50 flex flex-col overflow-hidden">
      <div className="no-scrollbar relative flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-6 pb-4">
        <div className="animate-pop grid h-14 w-14 place-items-center rounded-full bg-[#4a78ff] shadow-[0_12px_30px_-10px_rgba(74,120,255,0.9)]">
          <IconCheck size={28} strokeWidth={3} />
        </div>
        <p className="animate-rise mt-6 text-[15px] font-medium text-ice/75" style={{ animationDelay: "60ms" }}>
          Treino concluído
        </p>
        <h1 className="t-display animate-rise mt-1.5 text-[40px] text-white" style={{ animationDelay: "100ms", textWrap: "balance" } as React.CSSProperties}>
          {data.name}
        </h1>

        <div className="animate-rise mt-8" style={{ animationDelay: "160ms" }}>
          <p className="t-num text-[88px] leading-[0.82] text-white">
            {fmtVolumeNum(data.volume)}
            <span className="unit ml-2 text-[26px] text-ice/60">{bigUnit}</span>
          </p>
          <p className="mt-3 text-[14.5px] font-medium text-ice/70">levantados hoje</p>
        </div>

        <div className="animate-rise mt-7 grid grid-cols-3 border-y border-white/[0.08] py-4" style={{ animationDelay: "220ms" }}>
          <Stat tone="deep" label="de treino" value={fmtDuration(data.duration)} size={26} />
          <Stat tone="deep" label={data.sets === 1 ? "série" : "séries"} value={data.sets} size={26} className="border-l border-white/[0.08] pl-4" />
          <Stat tone="deep" label={data.exercises === 1 ? "exercício" : "exercícios"} value={data.exercises} size={26} className="border-l border-white/[0.08] pl-4" />
        </div>

        <div className="animate-rise mt-7" style={{ animationDelay: "280ms" }}>
          <p className="mb-3 text-[14px] font-medium text-ice/70">Mais uma marca na linha. É assim que a hexis se constrói.</p>
          <Ledger days={data.ledger} today={data.today} stampToday height={56} caption="Últimas 8 semanas" />
        </div>

        {data.prs.length > 0 && (
          <div className="animate-rise mt-7 rounded-[22px] bg-[#4a78ff]/[0.12] p-4 ring-1 ring-inset ring-[#4a78ff]/30" style={{ animationDelay: "340ms" }}>
            <p className="flex items-center gap-2 text-[14px] font-semibold text-[#a9c3ff]">
              <IconTrophy size={17} /> {data.prs.length === 1 ? "Recorde batido" : `${data.prs.length} recordes batidos`}
            </p>
            <ul className="mt-2.5 space-y-2">
              {data.prs.slice(0, 4).map((p) => (
                <li key={p.exerciseId} className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[15px] font-semibold">{p.name}</span>
                  <span className="shrink-0 text-right">
                    <span className="t-num text-[19px]">
                      {p.kind === "1rm" && <span className="unit mr-1 text-[12px] text-ice/60">1RM</span>}
                      {fmtKg(p.value)}
                      <span className="unit ml-0.5 text-[12px] text-ice/60">kg</span>
                    </span>
                    <span className="ml-2 text-[12.5px] font-medium text-ice/50">antes {fmtKg(p.previous)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {data.achievements.length > 0 && (
          <div className="animate-rise mt-3 rounded-[22px] bg-white/[0.05] p-4 ring-1 ring-inset ring-white/[0.07]" style={{ animationDelay: "400ms" }}>
            <p className="text-[14px] font-semibold text-ice/80">
              {data.achievements.length === 1 ? "Conquista desbloqueada" : `${data.achievements.length} conquistas desbloqueadas`}
            </p>
            <div className="mt-3 space-y-3">
              {data.achievements.slice(0, 3).map((a) => (
                <div key={a.id} className="flex items-center gap-3.5">
                  <Medal a={a} size={46} dark />
                  <div className="min-w-0">
                    <p className="t-head text-[16px]">{a.title}</p>
                    <p className="truncate text-[13px] text-ice/60">{a.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="relative flex gap-2.5 px-5 pt-2 pb-2">
        <Button variant="glass" className="flex-1" onClick={() => setShare(true)}>
          <IconShare size={19} /> Compartilhar
        </Button>
        <Button variant="white" className="flex-1" onClick={onClose}>
          Fechar
        </Button>
      </div>
      {share && <ShareCard sessionId={data.sessionId} onClose={() => setShare(false)} />}
    </div>
  );
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

const KIND: Record<SetKind, { label: string; short: string; hint: string; color: string }> = {
  normal: { label: "Normal", short: "", hint: "Série de trabalho", color: "#6f93ff" },
  warmup: { label: "Aquecimento", short: "A", hint: "Não conta pra volume nem recorde", color: "#f2a43a" },
  drop: { label: "Drop set", short: "D", hint: "Baixa a carga e continua sem descanso", color: "#9d8cff" },
  failure: { label: "Até a falha", short: "F", hint: "Foi até não sair mais nenhuma", color: "#ff6a6e" },
};

const COLS = "grid-cols-[34px_minmax(0,1fr)_78px_64px_54px]";

function ExerciseBlock({
  sessionId,
  item,
  exercise,
  next,
  isLast,
  sets,
  step,
  askRir,
  grouped,
}: {
  sessionId: string;
  item: SessionItem;
  exercise?: Exercise;
  next?: Exercise;
  isLast: boolean;
  sets: SetLog[];
  step: number;
  askRir: boolean;
  grouped?: boolean;
}) {
  const previous = useLiveQuery(() => getPreviousSets(item.exerciseId, sessionId), [item.exerciseId, sessionId]);
  const suggestion = useMemo(() => suggestNext(previous, item.repMin, item.repMax, step), [previous, item.repMin, item.repMax, step]);
  const [menu, setMenu] = useState(false);
  const [info, setInfo] = useState(false);
  const [rirFor, setRirFor] = useState<string | null>(null);
  const [editSet, setEditSet] = useState<SetLog | null>(null);
  const doneCount = sets.filter((s) => s.done).length;
  const allDone = sets.length > 0 && doneCount === sets.length;
  const reps = item.repMin === item.repMax ? `${item.repMin}` : `${item.repMin}–${item.repMax}`;

  const applySuggestion = async () => {
    if (!suggestion) return;
    for (const s of sets) if (!s.done && s.kind !== "warmup") await updateSet(s.id, { weight: suggestion.weight, reps: suggestion.reps });
  };

  // numeração: aquecimento vira "A", as demais séries contam 1, 2, 3…
  let workN = 0;
  const labels = sets.map((s) => (s.kind && s.kind !== "normal" ? KIND[s.kind].short : String(++workN)));

  return (
    <section
      className={`${grouped ? "rounded-[24px]" : "rounded-[26px]"} p-4 ring-1 ring-inset transition-colors duration-500 ${
        allDone ? "bg-[#4a78ff]/[0.10] ring-[#4a78ff]/30" : "bg-white/[0.045] ring-white/[0.07]"
      }`}
    >
      <div className="flex items-center gap-3.5">
        <button onClick={() => setInfo(true)} className="press shrink-0" aria-label="Ver execução">
          <ExerciseThumb id={exercise?.id} muscle={exercise?.muscle} size={52} dark />
        </button>
        <button onClick={() => setInfo(true)} className="min-w-0 flex-1 text-left">
          <p className="t-head text-[18px] leading-[1.15]">{exercise?.name ?? "—"}</p>
          <p className="mt-1 text-[13px] font-medium text-ice/55">
            <span className="t-num text-[14.5px] text-ice/80">{reps}</span> reps ·{" "}
            {item.superset ? (
              "sem descanso"
            ) : (
              <>
                <span className="t-num text-[14.5px] text-ice/80">{fmtRest(item.restSec)}</span> descanso
              </>
            )}
          </p>
        </button>
        {allDone ? (
          <span className="animate-pop grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#4a78ff] text-white">
            <IconCheck size={18} strokeWidth={3} />
          </span>
        ) : (
          <span className="t-num shrink-0 text-[17px] text-ice/60">
            <span className="text-white">{doneCount}</span>/{sets.length}
          </span>
        )}
        <button onClick={() => setMenu(true)} className="press -mr-2 grid h-10 w-9 shrink-0 place-items-center rounded-full text-ice/55 active:bg-white/10" aria-label="Opções">
          <IconMore />
        </button>
      </div>

      {exercise?.note && (
        <button onClick={() => setInfo(true)} className="mt-3 flex w-full items-start gap-2 rounded-[13px] bg-white/[0.05] px-3 py-2.5 text-left text-[13.5px] leading-snug text-ice/85">
          <IconPin size={15} className="mt-[1px] shrink-0 text-[#8aa8ff]" />
          <span>{exercise.note}</span>
        </button>
      )}

      {suggestion && !allDone && <SuggestionPill suggestion={suggestion} onApply={applySuggestion} />}

      <div className={`mt-4 grid ${COLS} items-center gap-x-2 px-0.5 text-[11.5px] font-semibold text-ice/40`}>
        <span className="text-center">Série</span>
        <span className="pl-1.5">Anterior</span>
        <span className="text-center">kg</span>
        <span className="text-center">Reps</span>
        <span />
      </div>

      <div className="mt-1.5 space-y-1.5">
        {sets.map((s, i) => (
          <div key={s.id}>
            <SetRow
              set={s}
              label={labels[i]}
              prev={previous?.[i]}
              hint={s.kind === "warmup" ? null : suggestion}
              onNumber={() => setEditSet(s)}
              onDone={() => {
                if (item.superset && next) {
                  // bi-set: sem descanso, vai direto pro próximo exercício
                } else startRest(item.restSec, exercise?.name ?? "");
                if (askRir && s.kind !== "warmup") setRirFor(s.id);
              }}
            />
            {rirFor === s.id && s.done && (
              <RirPicker
                value={s.rir ?? null}
                onPick={async (v) => {
                  await updateSet(s.id, { rir: v });
                  setRirFor(null);
                }}
                onClose={() => setRirFor(null)}
              />
            )}
          </div>
        ))}
      </div>

      {item.superset && next && doneCount > 0 && !allDone && (
        <p className="mt-3 flex items-center gap-1.5 text-[13.5px] font-semibold text-[#a9c3ff]">
          <IconArrowRight size={16} strokeWidth={2.2} /> Agora: {next.name}
        </p>
      )}

      <button
        onClick={() => addSet(sessionId, item)}
        className="press mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-[14px] text-[14.5px] font-semibold text-ice/75 active:bg-white/[0.06]"
      >
        <IconPlus size={17} strokeWidth={2.3} /> Adicionar série
      </button>

      {/* execução + anotação */}
      <Sheet open={info} onClose={() => setInfo(false)} title={exercise?.name} subtitle={exercise ? `${exercise.muscle} · ${exercise.equipment}` : undefined}>
        <div className="px-5 pb-3">
          {exercise && <ExerciseAnimation id={exercise.id} name={exercise.name} />}
          {exercise && <NoteField exerciseId={exercise.id} initial={exercise.note ?? ""} />}
          {exercise && (
            <Link
              href={`/exercicios/detalhe/?id=${exercise.id}&from=treino`}
              className="press mt-3 flex h-12 items-center justify-between rounded-[15px] bg-card px-4 text-[15px] font-semibold text-ink shadow-card"
            >
              Ver histórico e recordes <IconChevronRight size={18} className="text-faint" />
            </Link>
          )}
        </div>
      </Sheet>

      {/* opções do exercício */}
      <Sheet open={menu} onClose={() => setMenu(false)} title={exercise?.name} subtitle={exercise?.muscle}>
        <div className="space-y-2.5 px-5 pb-3">
          {!isLast && (
            <button
              onClick={async () => {
                await toggleSuperset(sessionId, item.id);
                setMenu(false);
              }}
              className="press card flex w-full items-center gap-3.5 p-4 text-left"
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${item.superset ? "bg-blue text-white" : "bg-tint text-blue-ink"}`}>
                <IconLink size={19} strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">{item.superset ? "Desfazer bi-set" : "Fazer bi-set com o próximo"}</span>
                <span className="block truncate text-[13px] text-muted">{next ? `Junta com ${next.name}` : ""}</span>
              </span>
            </button>
          )}
          {sets.length > 0 && (
            <Button
              variant="outline"
              className="w-full"
              onClick={async () => {
                await removeSet(sets[sets.length - 1].id);
                setMenu(false);
              }}
            >
              Remover última série
            </Button>
          )}
          <Button
            variant="danger"
            className="w-full"
            onClick={async () => {
              await removeItemFromSession(sessionId, item.id);
              setMenu(false);
            }}
          >
            <IconTrash size={18} /> Remover exercício do treino
          </Button>
        </div>
      </Sheet>

      {/* tipo da série + RIR */}
      <Sheet open={!!editSet} onClose={() => setEditSet(null)} title="Tipo da série" subtitle={exercise?.name}>
        {editSet && (
          <div className="px-5 pb-3">
            <div className="card overflow-hidden" role="radiogroup">
              {(Object.keys(KIND) as SetKind[]).map((k, i) => {
                const on = (editSet.kind ?? "normal") === k;
                return (
                  <button
                    key={k}
                    role="radio"
                    aria-checked={on}
                    onClick={async () => {
                      await updateSet(editSet.id, { kind: k });
                      setEditSet({ ...editSet, kind: k });
                    }}
                    className={`press flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors ${i ? "border-t border-line" : ""} ${on ? "bg-tint" : ""}`}
                  >
                    <span className="t-num grid h-8 w-8 shrink-0 place-items-center rounded-full text-[15px] text-white" style={{ background: KIND[k].color }}>
                      {KIND[k].short || "1"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-semibold">{KIND[k].label}</span>
                      <span className="block text-[13px] leading-snug text-muted">{KIND[k].hint}</span>
                    </span>
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors ${on ? "bg-blue text-white" : "ring-[1.5px] ring-inset ring-line-2"}`}>
                      {on && <IconCheck size={14} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {editSet.done && editSet.kind !== "warmup" && (
              <div className="mt-5">
                <p className="mb-2.5 px-1 text-[14.5px] font-semibold text-ink-2">Reps na reserva (RIR)</p>
                <RirChips
                  value={editSet.rir ?? null}
                  onPick={async (v) => {
                    await updateSet(editSet.id, { rir: v });
                    setEditSet({ ...editSet, rir: v });
                  }}
                />
              </div>
            )}
            <button
              onClick={async () => {
                await removeSet(editSet.id);
                setEditSet(null);
              }}
              className="press mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[15px] text-[15px] font-semibold text-danger active:bg-danger-soft"
            >
              <IconTrash size={17} /> Remover esta série
            </button>
          </div>
        )}
      </Sheet>
    </section>
  );
}

const RIR_OPTIONS: [number, string][] = [
  [0, "0"],
  [1, "1"],
  [2, "2"],
  [3, "3"],
  [4, "4+"],
];

function RirChips({ value, onPick, dark }: { value: number | null; onPick: (v: number | null) => void; dark?: boolean }) {
  return (
    <div className={`grid grid-cols-5 gap-1 rounded-[15px] p-1 ${dark ? "bg-white/[0.05]" : "bg-soft"}`}>
      {RIR_OPTIONS.map(([v, l]) => {
        const on = value === v;
        return (
          <button
            key={v}
            onClick={() => onPick(on ? null : v)}
            aria-pressed={on}
            className={`press t-num h-11 rounded-[11px] text-[19px] transition-colors ${
              on ? "bg-blue text-white shadow-blue" : dark ? "text-ice/85 active:bg-white/10" : "text-ink-2 active:bg-raised"
            }`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

function RirPicker({ value, onPick, onClose }: { value: number | null; onPick: (v: number | null) => void; onClose: () => void }) {
  return (
    <div className="animate-rise mt-1.5 rounded-[17px] bg-white/[0.04] p-2.5 pt-2 ring-1 ring-inset ring-white/[0.06]">
      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-[13.5px] font-medium text-ice/80">Quantas reps ainda sairiam?</p>
        <button onClick={onClose} className="press -mr-1 h-8 rounded-full px-2.5 text-[13.5px] font-semibold text-ice/50 active:bg-white/10">
          Pular
        </button>
      </div>
      <RirChips value={value} onPick={onPick} dark />
    </div>
  );
}

function SetRow({
  set,
  label,
  prev,
  hint,
  onNumber,
  onDone,
}: {
  set: SetLog;
  label: string;
  prev?: SetLog;
  hint?: Suggestion | null;
  onNumber: () => void;
  onDone: () => void;
}) {
  const hintWeight = hint?.weight ?? prev?.weight ?? null;
  const hintReps = hint?.reps ?? prev?.reps ?? null;
  const [w, setW] = useState(set.weight != null ? String(set.weight).replace(".", ",") : "");
  const [r, setR] = useState(set.reps != null ? String(set.reps) : "");
  const [nudge, setNudge] = useState(false);
  const repsRef = useRef<HTMLInputElement>(null);
  const kind = set.kind ?? "normal";

  // sincroniza quando o valor muda por fora (ex: tocou em "anterior" ou "Aplicar")
  useEffect(() => {
    setW(set.weight != null ? String(set.weight).replace(".", ",") : "");
  }, [set.weight]);
  useEffect(() => {
    setR(set.reps != null ? String(set.reps) : "");
  }, [set.reps]);

  const toggle = async () => {
    unlockAudio();
    if (set.done) {
      await updateSet(set.id, { done: false });
      return;
    }
    // se não digitou nada, usa a sugestão ou o que fez da última vez
    const weight = parseNum(w) ?? hintWeight ?? 0;
    const reps = parseNum(r) ?? hintReps ?? null;
    if (reps == null || reps <= 0) {
      repsRef.current?.focus();
      setNudge(true);
      setTimeout(() => setNudge(false), 600);
      return;
    }
    await updateSet(set.id, { weight, reps, done: true });
    onDone();
  };

  const field = `t-num h-[52px] w-full rounded-[14px] text-center text-[23px] outline-none transition-colors duration-200 ${
    set.done ? "bg-transparent text-white" : "bg-white/[0.07] text-white placeholder:text-white/25 focus:bg-white/[0.12] focus:ring-2 focus:ring-[#5b86ff]"
  }`;

  const special = kind !== "normal";
  const kc = KIND[kind].color;
  const anterior = set.done && set.rir != null ? `RIR ${set.rir === 4 ? "4+" : set.rir}` : prev ? `${fmtKg(prev.weight ?? 0)} × ${prev.reps ?? 0}` : "—";

  return (
    <div
      className={`grid ${COLS} items-center gap-x-2 rounded-[17px] px-0.5 py-[3px] transition-colors duration-300 ${
        set.done ? (kind === "warmup" ? "bg-[#f2a43a]/[0.10]" : "bg-[#4a78ff]/[0.16]") : ""
      }`}
    >
      <button
        onClick={onNumber}
        aria-label={`Tipo da série ${label}`}
        className="press t-num mx-auto grid h-[32px] w-[32px] place-items-center rounded-full text-[16px]"
        style={
          special
            ? set.done
              ? { background: kc, color: "#070c1c" }
              : { background: `${kc}26`, color: kc, boxShadow: `inset 0 0 0 1.5px ${kc}66` }
            : set.done
              ? { background: "#ffffff", color: "#070c1c" }
              : { background: "rgba(255,255,255,0.08)", color: "rgba(214,226,255,0.8)" }
        }
      >
        {label}
      </button>
      <button
        className={`t-num truncate pl-1.5 text-left text-[16px] ${set.done && set.rir != null ? "text-[#a9c3ff]" : prev ? "text-ice/50 active:text-white" : "text-ice/25"}`}
        onClick={() => (set.done ? onNumber() : prev && updateSet(set.id, { weight: prev.weight, reps: prev.reps }))}
      >
        {anterior}
      </button>
      <input
        inputMode="decimal"
        value={w}
        placeholder={hintWeight != null ? fmtKg(hintWeight) : "0"}
        onChange={(e) => {
          setW(e.target.value);
          updateSet(set.id, { weight: parseNum(e.target.value) });
        }}
        onFocus={(e) => e.target.select()}
        className={field}
        aria-label={`Carga da série ${label}`}
      />
      <input
        ref={repsRef}
        inputMode="numeric"
        value={r}
        placeholder={hintReps != null ? String(hintReps) : "0"}
        onChange={(e) => {
          setR(e.target.value);
          updateSet(set.id, { reps: parseNum(e.target.value) });
        }}
        onFocus={(e) => e.target.select()}
        className={`${field} ${nudge ? "ring-2 ring-[#ff8589]" : ""}`}
        aria-label={`Repetições da série ${label}`}
      />
      <button
        onClick={toggle}
        aria-label={set.done ? "Desmarcar série" : "Concluir série"}
        className={`press grid h-[52px] w-[54px] place-items-center rounded-[15px] transition-colors duration-200 ${
          set.done ? "animate-stamp bg-[#4a78ff] text-white shadow-[0_8px_20px_-8px_rgba(74,120,255,0.9)]" : "bg-white/[0.07] text-white/35 active:bg-white/[0.14]"
        }`}
      >
        <IconCheck size={24} strokeWidth={2.8} />
      </button>
    </div>
  );
}

function SuggestionPill({ suggestion, onApply }: { suggestion: Suggestion; onApply: () => void }) {
  const up = suggestion.kind === "up";
  return (
    <div className={`mt-3.5 flex items-center gap-3 rounded-[17px] p-2 pl-2.5 ${up ? "bg-[#4a78ff]/[0.14] ring-1 ring-inset ring-[#4a78ff]/35" : "bg-white/[0.05]"}`}>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[11px] ${up ? "bg-[#4a78ff] text-white" : "bg-white/[0.08] text-[#a9c3ff]"}`}>
        {up ? <IconTrend size={18} strokeWidth={2.1} /> : <IconSpark size={18} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="t-num truncate text-[18px] leading-tight">{suggestion.title}</p>
        <p className="truncate text-[12.5px] font-medium text-ice/60">{suggestion.detail}</p>
      </div>
      <button onClick={onApply} className="press h-10 shrink-0 rounded-[12px] bg-white px-4 text-[14px] font-semibold text-[#070c1c]">
        Aplicar
      </button>
    </div>
  );
}
