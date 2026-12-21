"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, alive, counts, getSettings, type SessionItem, type SetKind, type SetLog, type Exercise } from "@/lib/db";
import { suggestNext, type Suggestion } from "@/lib/progression";
import { detectPRs, type NewPR } from "@/lib/stats";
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
import { Button, Empty, MuscleBadge, Ring, Sheet } from "@/components/ui";
import { ExerciseAnimation, ExerciseThumb } from "@/components/ExerciseMedia";
import { NoteField } from "@/components/NoteField";
import { IconCheck, IconChevronRight, IconMore, IconPin, IconPlus, IconShare, IconSpark, IconTrophy, IconTrash } from "@/components/icons";

/** Modo foco: a tela de treino fica toda em azul-marinho */
function useNavyPage() {
  useEffect(() => {
    const b = document.body.style.background;
    const h = document.documentElement.style.background;
    document.body.style.background = "#071534";
    document.documentElement.style.background = "#071534";
    return () => {
      document.body.style.background = b;
      document.documentElement.style.background = h;
    };
  }, []);
}

export default function Treino() {
  useNavyPage();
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

  if (session === undefined || !exercises) return <div className="surface-navy min-h-dvh" />;

  if (session === null && !summary) {
    return (
      <div className="surface-navy pt-safe min-h-dvh px-5">
        <div className="glass mt-16 rounded-[28px]">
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
    const s: SummaryData = { ...base, prs, achievements: fresh, sessionId: session.id };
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

  const pct = totals.total ? totals.done / totals.total : 0;

  return (
    <div className="surface-navy min-h-dvh text-white">
      {session && (
        <>
          <header className="pt-safe sticky top-0 z-30 border-b border-white/[0.07] bg-navy/80 px-5 pb-3.5 backdrop-blur-2xl">
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="min-w-0">
                <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-sky">Treinando</p>
                <p className="truncate font-display text-[21px] font-extrabold tracking-[-0.02em]">{session.name}</p>
              </div>
              <Button variant="white" size="md" className="!h-10 !rounded-full !px-5" onClick={() => (totals.done ? setConfirmFinish(true) : discard())}>
                Finalizar
              </Button>
            </div>
            <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-royal via-sky to-[#9fd0ff] transition-all duration-500" style={{ width: `${pct * 100}%` }} />
            </div>
          </header>

          {/* painel de números */}
          <div className="grid grid-cols-3 gap-2.5 px-4 pt-4">
            <Metric label="Tempo" value={fmtClock((now - session.startedAt) / 1000)} highlight />
            <Metric label="Séries" value={`${totals.done}/${totals.total}`} />
            <Metric label="Volume" value={fmtVolume(totals.volume)} />
          </div>

          <div className="space-y-3 px-4 pt-4 pb-48">
            {groupItems(session.items).map((group) => {
              const blocks = group.map((item) => {
                const idx = session.items.findIndex((x) => x.id === item.id);
                return (
                  <ExerciseBlock
                    key={item.id}
                    index={idx}
                    sessionId={session.id}
                    item={item}
                    exercise={exercises.get(item.exerciseId)}
                    next={session.items[idx + 1] ? exercises.get(session.items[idx + 1].exerciseId) : undefined}
                    isLast={idx === session.items.length - 1}
                    step={settings?.weightStep ?? 2.5}
                    askRir={settings?.askRir ?? true}
                    sets={(sets ?? []).filter((s) => s.itemId === item.id).sort((a, b) => a.idx - b.idx)}
                  />
                );
              });
              if (group.length === 1) return blocks;
              return (
                <div key={group[0].id} className="rounded-[32px] border border-sky/25 bg-sky/[0.04] p-1.5">
                  <div className="flex items-center gap-2 px-3 pt-2 pb-2.5">
                    <span className="grad-royal rounded-full px-2.5 py-0.5 font-display text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-white">
                      {group.length === 2 ? "Bi-set" : `Tri-set`}
                    </span>
                    <span className="text-[12.5px] text-ice/60">Uma série de cada, sem pausa. Descansa no fim.</span>
                  </div>
                  <div className="space-y-1.5">{blocks}</div>
                </div>
              );
            })}

            {!session.items.length && (
              <div className="glass rounded-[28px]">
                <Empty dark title="Treino livre" text="Adicione os exercícios conforme for fazendo." />
              </div>
            )}

            <button
              onClick={() => setPicker(true)}
              className="press flex h-[58px] w-full items-center justify-center gap-2.5 rounded-[22px] border-[1.5px] border-dashed border-sky/40 bg-sky/[0.06] font-display text-[16px] font-bold text-sky"
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-sky text-navy">
                <IconPlus size={17} strokeWidth={2.6} />
              </span>
              Adicionar exercício
            </button>
            <button onClick={discard} className="press w-full py-4 text-[14.5px] font-semibold text-[#ff8a8e]">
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

          <Sheet open={confirmFinish} onClose={() => setConfirmFinish(false)} title="Finalizar treino?" subtitle={`${totals.done} séries · ${fmtVolume(totals.volume)} levantados`}>
            <div className="px-5 pb-3 text-ink">
              <div className="rounded-[18px] bg-raised p-4 shadow-card">
                <p className="text-[15px] leading-snug text-ink-2">
                  {totals.total - totals.done > 0
                    ? `${totals.total - totals.done} ${totals.total - totals.done === 1 ? "série não marcada vai" : "séries não marcadas vão"} ficar de fora do registro.`
                    : "Todas as séries foram feitas. Treino completo."}
                </p>
              </div>
              <Button className="mt-4 w-full" onClick={finish}>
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

function Metric({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-[20px] px-3.5 py-3 ${highlight ? "grad-royal shadow-glow" : "glass"}`}>
      <p className={`text-[11px] font-bold uppercase tracking-[0.12em] ${highlight ? "text-white/80" : "text-ice/55"}`}>{label}</p>
      <p className="tabular mt-0.5 truncate font-display text-[21px] font-extrabold tracking-[-0.02em]">{value}</p>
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
};

function Summary({ data, onClose }: { data: SummaryData; onClose: () => void }) {
  const [share, setShare] = useState(false);
  return (
    <div className="surface-navy pt-safe pb-safe animate-fade fixed inset-0 z-50 flex flex-col overflow-hidden px-6">
      <div className="animate-glow pointer-events-none absolute -top-24 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(90,169,255,0.45),rgba(47,107,255,0)_65%)]" />
      <div className="no-scrollbar relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto py-4 text-center">
        <div className="animate-pop">
          <Ring value={1} size={112} stroke={9} id="sum-ring">
            <span className="grad-royal grid h-16 w-16 place-items-center rounded-full shadow-glow">
              <IconCheck size={32} strokeWidth={3} />
            </span>
          </Ring>
        </div>
        <p className="animate-rise mt-7 text-[12px] font-bold uppercase tracking-[0.18em] text-sky" style={{ animationDelay: "80ms" }}>
          Treino concluído
        </p>
        <h1 className="animate-rise grad-text mt-2 font-display text-[38px] leading-[1.05] font-extrabold tracking-[-0.03em]" style={{ animationDelay: "140ms" }}>
          {data.name}
        </h1>
        <p className="animate-rise mt-3 max-w-[280px] text-[15.5px] leading-snug text-ice/70" style={{ animationDelay: "200ms" }}>
          Mais uma repetição no hábito. É assim que a hexis se constrói.
        </p>

        <div className="animate-rise mt-9 grid w-full grid-cols-2 gap-2.5" style={{ animationDelay: "260ms" }}>
          <SummaryStat label="Volume" value={fmtVolume(data.volume)} big />
          <SummaryStat label="Duração" value={fmtDuration(data.duration)} big />
          <SummaryStat label="Séries" value={String(data.sets)} />
          <SummaryStat label="Exercícios" value={String(data.exercises)} />
        </div>

        {data.achievements.length > 0 && (
          <div className="animate-rise mt-2.5 w-full rounded-[22px] border border-white/10 bg-white/[0.06] p-4 text-left" style={{ animationDelay: "400ms" }}>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky">
              {data.achievements.length === 1 ? "Conquista desbloqueada" : `${data.achievements.length} conquistas desbloqueadas`}
            </p>
            <div className="mt-2.5 space-y-2.5">
              {data.achievements.slice(0, 3).map((a) => (
                <div key={a.id} className="flex items-center gap-3">
                  <Medal a={a} size={44} />
                  <div className="min-w-0">
                    <p className="font-display text-[15.5px] font-extrabold">{a.title}</p>
                    <p className="truncate text-[12.5px] text-ice/60">{a.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.prs.length > 0 && (
          <div className="animate-rise mt-2.5 w-full rounded-[22px] border border-sky/30 bg-gradient-to-br from-royal/30 to-royal/[0.08] p-4 text-left" style={{ animationDelay: "340ms" }}>
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-sky">
              <IconTrophy size={15} /> {data.prs.length === 1 ? "Recorde batido" : `${data.prs.length} recordes batidos`}
            </p>
            <ul className="mt-2 space-y-1.5">
              {data.prs.slice(0, 4).map((p) => (
                <li key={p.exerciseId} className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[15px] font-semibold">{p.name}</span>
                  <span className="tabular shrink-0 font-display text-[15px] font-extrabold">
                    {p.kind === "carga" ? `${fmtKg(p.value)} kg` : `1RM ${fmtKg(p.value)} kg`}
                    <span className="ml-1 text-[12px] font-bold text-ice/55">antes {fmtKg(p.previous)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="relative mb-2 flex gap-2.5">
        <Button variant="glass" className="flex-1" onClick={() => setShare(true)}>
          <IconShare size={18} /> Compartilhar
        </Button>
        <Button variant="white" className="flex-1" onClick={onClose}>
          Fechar
        </Button>
      </div>
      {share && <ShareCard sessionId={data.sessionId} onClose={() => setShare(false)} />}
    </div>
  );
}

function SummaryStat({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="glass rounded-[22px] p-4 text-left">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ice/55">{label}</p>
      <p className={`tabular mt-1 font-display font-extrabold tracking-[-0.025em] ${big ? "text-[28px]" : "text-[22px]"}`}>{value}</p>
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
  normal: { label: "Normal", short: "", hint: "Série de trabalho", color: "#5aa9ff" },
  warmup: { label: "Aquecimento", short: "A", hint: "Não conta pra volume nem recorde", color: "#f0a23b" },
  drop: { label: "Drop set", short: "D", hint: "Baixa a carga e continua sem descanso", color: "#9b7bff" },
  failure: { label: "Até a falha", short: "F", hint: "Foi até não sair mais nenhuma", color: "#ff6b6b" },
};

function ExerciseBlock({
  index,
  sessionId,
  item,
  exercise,
  next,
  isLast,
  sets,
  step,
  askRir,
}: {
  index: number;
  sessionId: string;
  item: SessionItem;
  exercise?: Exercise;
  next?: Exercise;
  isLast: boolean;
  sets: SetLog[];
  step: number;
  askRir: boolean;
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
      className={`animate-rise rounded-[28px] border p-4 transition-colors duration-300 ${
        allDone ? "border-sky/35 bg-gradient-to-b from-royal/[0.16] to-white/[0.03]" : "border-white/[0.09] bg-white/[0.045]"
      }`}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="flex items-center gap-3">
        <button onClick={() => setInfo(true)} className="press" aria-label="Ver execução">
          <ExerciseThumb id={exercise?.id} muscle={exercise?.muscle} size={48} dark />
        </button>
        <button onClick={() => setInfo(true)} className="min-w-0 flex-1 text-left">
          <p className="font-display text-[17px] leading-snug font-bold tracking-[-0.015em]">{exercise?.name ?? "—"}</p>
          <p className="text-[13px] text-ice/55">
            {reps} reps · {item.superset ? "sem descanso" : `${fmtRest(item.restSec)} descanso`}
          </p>
        </button>
        {allDone ? (
          <span className="grad-royal animate-pop grid h-8 w-8 place-items-center rounded-full shadow-glow">
            <IconCheck size={17} strokeWidth={3} />
          </span>
        ) : (
          <span className="tabular rounded-full bg-white/[0.08] px-2.5 py-1 font-display text-[12.5px] font-bold text-ice/70">
            {doneCount}/{sets.length}
          </span>
        )}
        <button onClick={() => setMenu(true)} className="press -mr-1.5 grid h-9 w-9 place-items-center rounded-full text-ice/60" aria-label="Opções">
          <IconMore />
        </button>
      </div>

      {exercise?.note && (
        <button onClick={() => setInfo(true)} className="mt-2.5 flex w-full items-start gap-1.5 rounded-[12px] bg-white/[0.05] px-3 py-2 text-left text-[13px] leading-snug text-ice/80">
          <IconPin size={14} className="mt-[1px] shrink-0 text-sky" />
          <span>{exercise.note}</span>
        </button>
      )}

      {suggestion && !allDone && <SuggestionPill suggestion={suggestion} onApply={applySuggestion} />}

      <div className="mt-4 grid grid-cols-[30px_1fr_74px_62px_46px] items-center gap-x-2 px-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-ice/40">
        <span className="text-center">Série</span>
        <span className="pl-1">Anterior</span>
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
        <p className="mt-2.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-sky">
          <IconChevronRight size={15} /> Agora: {next.name}
        </p>
      )}

      <button
        onClick={() => addSet(sessionId, item)}
        className="press mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-[15px] bg-white/[0.06] font-display text-[14.5px] font-bold text-ice/85"
      >
        <IconPlus size={17} strokeWidth={2.4} /> Adicionar série
      </button>

      {/* execução + anotação */}
      <Sheet open={info} onClose={() => setInfo(false)} title={exercise?.name} subtitle={exercise ? `${exercise.muscle} · ${exercise.equipment}` : undefined}>
        <div className="px-5 pb-3">
          {exercise && <ExerciseAnimation id={exercise.id} name={exercise.name} />}
          {exercise && <NoteField exerciseId={exercise.id} initial={exercise.note ?? ""} />}
          {exercise && (
            <Link href={`/exercicios/detalhe/?id=${exercise.id}&from=treino`} className="press mt-3 flex h-11 items-center justify-center gap-1 text-[14.5px] font-semibold text-royal">
              Ver histórico e recordes <IconChevronRight size={16} />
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
              className="press flex w-full items-center gap-3 rounded-[18px] bg-raised p-4 text-left shadow-card"
            >
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[11px] ${item.superset ? "grad-royal text-white" : "bg-tint text-royal"}`}>
                <IconLinkSmall />
              </span>
              <span className="flex-1">
                <span className="block text-[15.5px] font-semibold">{item.superset ? "Desfazer bi-set" : "Fazer bi-set com o próximo"}</span>
                <span className="block text-[13px] text-muted">{next ? `Junta com ${next.name}` : ""}</span>
              </span>
            </button>
          )}
          {sets.length > 0 && (
            <Button
              variant="soft"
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
            Remover exercício do treino
          </Button>
        </div>
      </Sheet>

      {/* tipo da série + RIR */}
      <Sheet open={!!editSet} onClose={() => setEditSet(null)} title="Tipo da série" subtitle={exercise?.name}>
        {editSet && (
          <div className="px-5 pb-3">
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(KIND) as SetKind[]).map((k) => {
                const on = (editSet.kind ?? "normal") === k;
                return (
                  <button
                    key={k}
                    onClick={async () => {
                      await updateSet(editSet.id, { kind: k });
                      setEditSet({ ...editSet, kind: k });
                    }}
                    className={`press rounded-[18px] p-3.5 text-left transition-colors ${on ? "bg-navy text-white shadow-float" : "bg-raised shadow-card"}`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="grid h-6 w-6 place-items-center rounded-full font-display text-[12px] font-extrabold text-white" style={{ background: KIND[k].color }}>
                        {KIND[k].short || "1"}
                      </span>
                      <span className="text-[15px] font-bold">{KIND[k].label}</span>
                    </span>
                    <span className={`mt-1 block text-[12.5px] leading-snug ${on ? "text-ice/70" : "text-muted"}`}>{KIND[k].hint}</span>
                  </button>
                );
              })}
            </div>
            {editSet.done && editSet.kind !== "warmup" && (
              <div className="mt-4">
                <p className="mb-2 text-[14px] font-semibold text-ink-2">Reps na reserva (RIR)</p>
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
              className="press mt-4 flex h-11 w-full items-center justify-center gap-1.5 rounded-[14px] bg-danger-soft text-[15px] font-semibold text-danger"
            >
              <IconTrash size={16} /> Remover esta série
            </button>
          </div>
        )}
      </Sheet>
    </section>
  );
}

function IconLinkSmall() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
    </svg>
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
    <div className="flex gap-1.5">
      {RIR_OPTIONS.map(([v, l]) => (
        <button
          key={v}
          onClick={() => onPick(value === v ? null : v)}
          className={`press h-10 flex-1 rounded-[12px] font-display text-[15px] font-extrabold ${
            value === v ? "grad-royal text-white shadow-glow" : dark ? "bg-white/[0.08] text-ice/80" : "bg-soft text-ink-2"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function RirPicker({ value, onPick, onClose }: { value: number | null; onPick: (v: number | null) => void; onClose: () => void }) {
  return (
    <div className="animate-rise mt-1.5 rounded-[16px] bg-white/[0.06] p-2.5">
      <div className="mb-2 flex items-center justify-between px-0.5">
        <p className="text-[12.5px] font-semibold text-ice/75">Quantas reps ainda sairiam? (RIR)</p>
        <button onClick={onClose} className="text-[12.5px] font-semibold text-ice/45">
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

  const field = `tabular h-12 w-full rounded-[14px] text-center font-display text-[18px] font-bold outline-none transition-all ${
    set.done ? "bg-transparent text-sky" : "bg-white/[0.08] text-white placeholder:text-ice/30 focus:bg-white/[0.13] focus:ring-2 focus:ring-sky/70"
  }`;

  const special = kind !== "normal";
  const anterior = set.done && set.rir != null ? `RIR ${set.rir === 4 ? "4+" : set.rir}` : prev ? `${fmtKg(prev.weight ?? 0)} × ${prev.reps ?? 0}` : "—";

  return (
    <div
      className={`grid grid-cols-[30px_1fr_74px_62px_46px] items-center gap-x-2 rounded-[16px] px-0.5 py-0.5 transition-colors duration-300 ${
        set.done ? (kind === "warmup" ? "bg-[#f0a23b]/[0.10]" : "bg-gradient-to-r from-royal/25 to-royal/[0.06]") : ""
      }`}
    >
      <button
        onClick={onNumber}
        aria-label={`Tipo da série ${label}`}
        className="press mx-auto grid h-[28px] w-[28px] place-items-center rounded-full font-display text-[13px] font-extrabold"
        style={
          special
            ? { background: `${KIND[kind].color}${set.done ? "" : "33"}`, color: set.done ? "#071534" : KIND[kind].color }
            : set.done
              ? { background: "#5aa9ff", color: "#071534" }
              : { background: "rgba(255,255,255,0.08)", color: "rgba(207,226,255,0.75)" }
        }
      >
        {label}
      </button>
      <button
        className={`truncate pl-1 text-left font-display text-[14px] font-semibold tabular ${
          set.done && set.rir != null ? "text-sky" : prev ? "text-ice/55 active:text-sky" : "text-ice/25"
        }`}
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
        className={`${field} ${nudge ? "ring-2 ring-[#ff8a8e]" : ""}`}
        aria-label={`Repetições da série ${label}`}
      />
      <button
        onClick={toggle}
        aria-label={set.done ? "Desmarcar série" : "Concluir série"}
        className={`press grid h-12 w-[46px] place-items-center rounded-[14px] transition-all ${
          set.done ? "grad-royal animate-pop text-white shadow-glow" : "bg-white/[0.08] text-ice/45"
        }`}
      >
        <IconCheck size={21} strokeWidth={2.8} />
      </button>
    </div>
  );
}

function SuggestionPill({ suggestion, onApply }: { suggestion: Suggestion; onApply: () => void }) {
  const up = suggestion.kind === "up";
  return (
    <div className={`mt-3.5 flex items-center gap-3 rounded-[18px] p-2.5 pl-3 ${up ? "border border-sky/35 bg-gradient-to-r from-royal/30 to-royal/[0.08]" : "bg-white/[0.05]"}`}>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[12px] ${up ? "grad-royal text-white shadow-glow" : "bg-white/[0.08] text-sky"}`}>
        {up ? <IconTrophy size={18} /> : <IconSpark size={18} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-[14.5px] font-extrabold">{suggestion.title}</p>
        <p className="truncate text-[12px] text-ice/60">{suggestion.detail}</p>
      </div>
      <button onClick={onApply} className="press h-9 shrink-0 rounded-full bg-white px-3.5 font-display text-[13px] font-bold text-navy">
        Aplicar
      </button>
    </div>
  );
}
