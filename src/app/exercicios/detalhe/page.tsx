"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getSettings } from "@/lib/db";
import { fmtKg, fmtVolume } from "@/lib/format";
import { exerciseHistory, loadFinished } from "@/lib/stats";
import { suggestNext } from "@/lib/progression";
import { LineChart } from "@/components/charts";
import { Band, Card, DateTile, Empty, Segmented, SectionTitle, Stat } from "@/components/ui";
import { IconSpark, IconTrend, IconTrophy } from "@/components/icons";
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

  if (!data) return <div className="deep deep-edge h-[280px]" />;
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
      <Band back={back.href} backLabel={back.label} eyebrow={`${ex.muscle} · ${ex.equipment}`} title={ex.name} size={ex.name.length > 22 ? "md" : "lg"}>
        <div className="mt-6 grid grid-cols-3">
          <Stat tone="deep" label={best ? `recorde · ${best.topReps} reps` : "recorde"} value={best ? fmtKg(best.topWeight) : "—"} unit={best ? "kg" : undefined} size={30} />
          <Stat tone="deep" label="1RM estimado" value={bestE ? fmtKg(bestE) : "—"} unit={bestE ? "kg" : undefined} size={30} className="border-l border-white/10 pl-4" />
          <Stat
            tone="deep"
            label={`em ${history.length} ${history.length === 1 ? "sessão" : "sessões"}`}
            value={history.length > 1 ? `${delta >= 0 ? "+" : ""}${fmtKg(delta)}` : "—"}
            unit={history.length > 1 ? "kg" : undefined}
            size={30}
            className="border-l border-white/10 pl-4"
          />
        </div>
      </Band>

      <div className="space-y-8 px-4 pt-5">
        <div>
          <ExerciseAnimation id={ex.id} name={ex.name} />
          <NoteField exerciseId={ex.id} initial={ex.note ?? ""} />
        </div>

        {!history.length ? (
          <Card>
            <Empty title="Sem registros ainda" text="Faça esse exercício num treino e a evolução aparece aqui." />
          </Card>
        ) : (
          <>
            {suggestion && (
              <div className="flex items-center gap-4 rounded-[22px] bg-blue p-4 text-white shadow-blue">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-white/[0.16]">
                  {suggestion.kind === "up" ? <IconTrend size={22} strokeWidth={2.1} /> : <IconSpark size={22} />}
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-white/75">Na próxima vez</p>
                  <p className="t-num text-[24px] leading-tight">{suggestion.title}</p>
                  <p className="text-[13px] leading-snug text-white/80">{suggestion.detail}</p>
                </div>
              </div>
            )}

            <section>
              <SectionTitle sub="Toque ou arraste no gráfico pra ver cada sessão">Evolução</SectionTitle>
              <Card className="p-4 pt-3.5">
                <Segmented
                  value={metric}
                  onChange={setMetric}
                  options={[
                    ["carga", "Carga máxima"],
                    ["1rm", "1RM estimado"],
                    ["volume", "Volume"],
                  ]}
                />
                <div className="mt-3">
                  <LineChart points={points} format={fmt} />
                </div>
              </Card>
            </section>

            <section>
              <SectionTitle>Sessões</SectionTitle>
              <Card className="overflow-hidden">
                {[...history].reverse().map((p, i) => {
                  const isBest = best?.sessionId === p.sessionId;
                  return (
                    <div key={p.sessionId} className={`flex gap-3.5 px-4 py-3.5 ${i ? "border-t border-line" : ""}`}>
                      <DateTile date={new Date(p.date)} active={isBest} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="t-num text-[19px] leading-tight">
                            {fmtKg(p.topWeight)}
                            <span className="unit ml-0.5 text-[12px] text-muted">kg</span>
                            <span className="text-faint"> × </span>
                            {p.topReps}
                          </p>
                          {isBest && (
                            <span className="flex items-center gap-1 rounded-full bg-tint px-2 py-[3px] text-[12px] font-semibold text-blue-ink">
                              <IconTrophy size={13} /> Recorde
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {p.sets.map((s) => (
                            <span key={s.id} className="t-num rounded-[8px] bg-soft px-2 py-[3px] text-[14px] text-ink-2">
                              {fmtKg(s.weight ?? 0)}
                              <span className="text-faint">×</span>
                              {s.reps ?? 0}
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
