"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getSettings } from "@/lib/db";
import { fmtKg, fmtVolume } from "@/lib/format";
import { exerciseHistory, loadFinished } from "@/lib/stats";
import { suggestNext } from "@/lib/progression";
import { LineChart } from "@/components/charts";
import { Band, Card, Chip, DateTile, Empty, SectionTitle } from "@/components/ui";
import { IconSpark, IconTrophy } from "@/components/icons";
import { ExerciseAnimation } from "@/components/ExerciseMedia";
import { NoteField } from "@/components/NoteField";

type Metric = "carga" | "1rm" | "volume";

export default function Page() {
  return (
    <Suspense>
      <Detalhe />
    </Suspense>
  );
}

function Detalhe() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const from = params.get("from");
  const back =
    from === "exercicios" ? { href: "/exercicios/", label: "Exercícios" } : from === "treino" ? { href: "/treino/", label: "Treino" } : { href: "/progresso/", label: "Progresso" };
  const [metric, setMetric] = useState<Metric>("carga");
  const data = useLiveQuery(async () => {
    const [ex, f, settings, sessions] = await Promise.all([db.exercises.get(id), loadFinished(), getSettings(), db.sessions.toArray()]);
    return { ex, history: exerciseHistory(f, id), settings, sessions: new Map(sessions.map((s) => [s.id, s])) };
  }, [id]);

  const points = useMemo(() => {
    if (!data) return [];
    return data.history.map((p) => {
      const d = new Date(p.date);
      const y = metric === "carga" ? p.topWeight : metric === "1rm" ? Math.round(p.bestE1rm * 10) / 10 : p.volume;
      return {
        key: p.sessionId,
        y,
        axis: d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", ""),
        title: d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, ""),
        caption: metric === "carga" ? `${p.topReps} reps na série mais pesada` : metric === "1rm" ? `melhor série estimada` : `${p.sets.length} séries`,
      };
    });
  }, [data, metric]);

  if (!data) return <div className="band h-[260px]" />;
  const { ex, history, settings } = data;
  if (!ex)
    return (
      <div className="pb-36">
        <Band back={back.href} backLabel={back.label} title="Exercício" />
        <Card className="mx-4 mt-5">
          <Empty title="Exercício não encontrado" text="Ele pode ter sido excluído." />
        </Card>
      </div>
    );

  const best = history.reduce<(typeof history)[number] | null>((a, p) => (!a || p.topWeight > a.topWeight || (p.topWeight === a.topWeight && p.topReps > a.topReps) ? p : a), null);
  const bestE = Math.max(0, ...history.map((p) => p.bestE1rm));
  const last = history[history.length - 1];
  const first = history[0];
  const lastItem = last ? data.sessions.get(last.sessionId)?.items.find((it) => it.exerciseId === id) : undefined;
  const suggestion = last ? suggestNext(last.sets, lastItem?.repMin ?? 8, lastItem?.repMax ?? 12, settings.weightStep) : null;
  const delta = first && last && history.length > 1 ? last.topWeight - first.topWeight : 0;
  const fmt = metric === "volume" ? fmtVolume : (v: number) => `${fmtKg(v)} kg`;

  return (
    <div className="pb-36">
      <Band back={back.href} backLabel={back.label} eyebrow={`${ex.muscle} · ${ex.equipment}`} title={ex.name} className="pb-6">
        <div className="mt-5 grid grid-cols-3 gap-2">
          <Stat label="Recorde" value={best ? `${fmtKg(best.topWeight)} kg` : "—"} sub={best ? `× ${best.topReps} reps` : ""} accent />
          <Stat label="1RM est." value={bestE ? `${fmtKg(bestE)} kg` : "—"} sub="Epley" />
          <Stat label="Evolução" value={history.length > 1 ? `${delta >= 0 ? "+" : ""}${fmtKg(delta)} kg` : "—"} sub={`${history.length} ${history.length === 1 ? "sessão" : "sessões"}`} />
        </div>
      </Band>

      <div className="space-y-6 px-4 pt-5">
        <Card className="animate-rise p-3">
          <ExerciseAnimation id={ex.id} name={ex.name} />
          <NoteField exerciseId={ex.id} initial={ex.note ?? ""} />
        </Card>

        {!history.length ? (
          <Card>
            <Empty title="Sem registros ainda" text="Faça esse exercício num treino e a evolução aparece aqui." />
          </Card>
        ) : (
          <>
            {suggestion && (
              <div className="animate-rise flex items-center gap-3.5 rounded-[22px] border border-royal/20 bg-tint/70 p-4">
                <span className="grad-royal grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-white shadow-glow">
                  <IconSpark size={22} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-royal">Próxima vez</p>
                  <p className="font-display text-[17px] font-extrabold tracking-[-0.015em]">{suggestion.title}</p>
                  <p className="text-[13px] leading-snug text-ink-2">{suggestion.detail}</p>
                </div>
              </div>
            )}

            <section className="animate-rise" style={{ animationDelay: "60ms" }}>
              <SectionTitle>Evolução</SectionTitle>
              <Card className="p-4">
                <div className="no-scrollbar -mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
                  <Chip active={metric === "carga"} onClick={() => setMetric("carga")}>
                    Carga máxima
                  </Chip>
                  <Chip active={metric === "1rm"} onClick={() => setMetric("1rm")}>
                    1RM estimado
                  </Chip>
                  <Chip active={metric === "volume"} onClick={() => setMetric("volume")}>
                    Volume
                  </Chip>
                </div>
                <LineChart points={points} format={fmt} />
                <p className="mt-1 text-[12.5px] text-muted">Toque ou arraste no gráfico pra ver cada sessão.</p>
              </Card>
            </section>

            <section className="animate-rise" style={{ animationDelay: "100ms" }}>
              <SectionTitle>Sessões</SectionTitle>
              <Card className="overflow-hidden">
                {[...history].reverse().map((p, i) => {
                  const isBest = best?.sessionId === p.sessionId;
                  return (
                    <div key={p.sessionId} className={`flex gap-3.5 px-4 py-3.5 ${i ? "border-t border-line" : ""}`}>
                      <DateTile date={new Date(p.date)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="tabular font-display text-[15px] font-extrabold">
                            {fmtKg(p.topWeight)} kg × {p.topReps}
                          </p>
                          {isBest && (
                            <span className="flex items-center gap-1 rounded-full bg-tint px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-royal">
                              <IconTrophy size={12} /> Recorde
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {p.sets.map((s) => (
                            <span key={s.id} className="tabular rounded-full bg-soft px-2.5 py-0.5 font-display text-[12px] font-bold text-ink-2">
                              {fmtKg(s.weight ?? 0)}×{s.reps ?? 0}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </Card>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className={`min-w-0 rounded-[18px] px-3 py-3 ${accent ? "grad-royal shadow-glow" : "glass"}`}>
      <p className={`text-[10.5px] font-bold uppercase tracking-[0.12em] ${accent ? "text-white/80" : "text-ice/60"}`}>{label}</p>
      <p className="tabular mt-0.5 truncate font-display text-[19px] leading-tight font-extrabold tracking-[-0.025em]">{value}</p>
      {sub && <p className={`truncate text-[11.5px] ${accent ? "text-white/75" : "text-ice/55"}`}>{sub}</p>}
    </div>
  );
}
