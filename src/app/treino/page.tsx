"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, alive, getSettings, type SessionItem, type SetLog, type Exercise } from "@/lib/db";
import { suggestNext, type Suggestion } from "@/lib/progression";
import { detectPRs, type NewPR } from "@/lib/stats";
import {
  addExerciseToSession,
  addSet,
  discardSession,
  finishSession,
  getActiveSession,
  getPreviousSets,
  removeItemFromSession,
  removeSet,
  updateSet,
} from "@/lib/workout";
import { fmtClock, fmtDuration, fmtKg, fmtRest, fmtVolume, parseNum } from "@/lib/format";
import { ExercisePicker } from "@/components/ExercisePicker";
import { RestTimer, clearRest, startRest, unlockAudio } from "@/components/RestTimer";
import { Button, Empty, MuscleBadge, Ring, Sheet } from "@/components/ui";
import { IconCheck, IconMore, IconPlus, IconSpark, IconTrophy } from "@/components/icons";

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
    return { total: list.length, done: done.length, volume: done.reduce((a, s) => a + (s.weight ?? 0) * (s.reps ?? 0), 0) };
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
    const base = { name: session.name, duration: Date.now() - session.startedAt, sets: totals.done, volume: totals.volume, exercises: doneItems.size };
    await finishSession(session.id);
    const prs = (await detectPRs(session.id)).map((p) => ({ ...p, name: exercises.get(p.exerciseId)?.name ?? "Exercício" }));
    const s: SummaryData = { ...base, prs };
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
            {session.items.map((item, i) => (
              <ExerciseBlock
                key={item.id}
                index={i}
                sessionId={session.id}
                item={item}
                exercise={exercises.get(item.exerciseId)}
                step={settings?.weightStep ?? 2.5}
                sets={(sets ?? []).filter((s) => s.itemId === item.id).sort((a, b) => a.idx - b.idx)}
              />
            ))}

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
              <div className="rounded-[18px] bg-white p-4 shadow-card">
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

type SummaryData = { name: string; duration: number; sets: number; volume: number; exercises: number; prs: (NewPR & { name: string })[] };

function Summary({ data, onClose }: { data: SummaryData; onClose: () => void }) {
  return (
    <div className="surface-navy pt-safe pb-safe animate-fade fixed inset-0 z-50 flex flex-col overflow-hidden px-6">
      <div className="animate-glow pointer-events-none absolute -top-24 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(90,169,255,0.45),rgba(47,107,255,0)_65%)]" />
      <div className="relative flex flex-1 flex-col items-center justify-center text-center">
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
      <Button variant="white" className="relative mb-2 w-full" onClick={onClose}>
        Fechar
      </Button>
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

function ExerciseBlock({
  index,
  sessionId,
  item,
  exercise,
  sets,
  step,
}: {
  index: number;
  sessionId: string;
  item: SessionItem;
  exercise?: Exercise;
  sets: SetLog[];
  step: number;
}) {
  const previous = useLiveQuery(() => getPreviousSets(item.exerciseId, sessionId), [item.exerciseId, sessionId]);
  const suggestion = useMemo(() => suggestNext(previous, item.repMin, item.repMax, step), [previous, item.repMin, item.repMax, step]);
  const applySuggestion = async () => {
    if (!suggestion) return;
    for (const s of sets) if (!s.done) await updateSet(s.id, { weight: suggestion.weight, reps: suggestion.reps });
  };
  const [menu, setMenu] = useState(false);
  const doneCount = sets.filter((s) => s.done).length;
  const allDone = sets.length > 0 && doneCount === sets.length;
  const reps = item.repMin === item.repMax ? `${item.repMin}` : `${item.repMin}–${item.repMax}`;

  return (
    <section
      className={`animate-rise rounded-[28px] border p-4 transition-colors duration-300 ${
        allDone ? "border-sky/35 bg-gradient-to-b from-royal/[0.16] to-white/[0.03]" : "border-white/[0.09] bg-white/[0.045]"
      }`}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="flex items-center gap-3">
        <MuscleBadge muscle={exercise?.muscle} size={44} dark />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[17px] leading-snug font-bold tracking-[-0.015em]">{exercise?.name ?? "—"}</p>
          <p className="text-[13px] text-ice/55">
            {reps} reps · {fmtRest(item.restSec)} descanso
          </p>
        </div>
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
          <SetRow key={s.id} set={s} n={i + 1} prev={previous?.[i]} hint={suggestion} restSec={item.restSec} label={exercise?.name ?? ""} />
        ))}
      </div>

      <button
        onClick={() => addSet(sessionId, item)}
        className="press mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-[15px] bg-white/[0.06] font-display text-[14.5px] font-bold text-ice/85"
      >
        <IconPlus size={17} strokeWidth={2.4} /> Adicionar série
      </button>

      <Sheet open={menu} onClose={() => setMenu(false)} title={exercise?.name} subtitle={exercise?.muscle}>
        <div className="space-y-2.5 px-5 pb-3 text-ink">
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
    </section>
  );
}

function SetRow({ set, n, prev, hint, restSec, label }: { set: SetLog; n: number; prev?: SetLog; hint?: Suggestion | null; restSec: number; label: string }) {
  const hintWeight = hint?.weight ?? prev?.weight ?? null;
  const hintReps = hint?.reps ?? prev?.reps ?? null;
  const [w, setW] = useState(set.weight != null ? String(set.weight).replace(".", ",") : "");
  const [r, setR] = useState(set.reps != null ? String(set.reps) : "");
  const [nudge, setNudge] = useState(false);
  const repsRef = useRef<HTMLInputElement>(null);

  // sincroniza quando o valor muda por fora (ex: tocou em "anterior")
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
    // se não digitou nada, usa o que fez da última vez
    const weight = parseNum(w) ?? hintWeight ?? 0;
    const reps = parseNum(r) ?? hintReps ?? null;
    if (reps == null || reps <= 0) {
      // sem repetições não dá pra registrar: leva o foco pro campo
      repsRef.current?.focus();
      setNudge(true);
      setTimeout(() => setNudge(false), 600);
      return;
    }
    await updateSet(set.id, { weight, reps, done: true });
    startRest(restSec, label);
  };

  const field = `tabular h-12 w-full rounded-[14px] text-center font-display text-[18px] font-bold outline-none transition-all ${
    set.done ? "bg-transparent text-sky" : "bg-white/[0.08] text-white placeholder:text-ice/30 focus:bg-white/[0.13] focus:ring-2 focus:ring-sky/70"
  }`;

  return (
    <div
      className={`grid grid-cols-[30px_1fr_74px_62px_46px] items-center gap-x-2 rounded-[16px] px-0.5 py-0.5 transition-colors duration-300 ${
        set.done ? "bg-gradient-to-r from-royal/25 to-royal/[0.06]" : ""
      }`}
    >
      <span
        className={`mx-auto grid h-[26px] w-[26px] place-items-center rounded-full font-display text-[13px] font-extrabold ${
          set.done ? "bg-sky text-navy" : "bg-white/[0.08] text-ice/70"
        }`}
      >
        {n}
      </span>
      <button
        className={`truncate pl-1 text-left font-display text-[14px] font-semibold tabular ${prev ? "text-ice/55 active:text-sky" : "text-ice/25"}`}
        onClick={() => prev && !set.done && updateSet(set.id, { weight: prev.weight, reps: prev.reps })}
      >
        {prev ? `${fmtKg(prev.weight ?? 0)} × ${prev.reps ?? 0}` : "—"}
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
        aria-label={`Carga da série ${n}`}
      />
      <input
        inputMode="numeric"
        value={r}
        placeholder={hintReps != null ? String(hintReps) : "0"}
        onChange={(e) => {
          setR(e.target.value);
          updateSet(set.id, { reps: parseNum(e.target.value) });
        }}
        onFocus={(e) => e.target.select()}
        ref={repsRef}
        className={`${field} ${nudge ? "ring-2 ring-[#ff8a8e]" : ""}`}
        aria-label={`Repetições da série ${n}`}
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
