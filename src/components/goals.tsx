"use client";

import { useEffect, useState } from "react";
import { db, uid, stamp, getSettings, type Goal } from "@/lib/db";
import type { GoalProgress } from "@/lib/stats";
import { Button, Card, Ring, Sheet, Stepper } from "./ui";
import { IconCheck, IconTarget } from "./icons";

const PRESETS = [14, 30, 60, 90];

export function GoalSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [perWeek, setPerWeek] = useState(4);
  const [days, setDays] = useState(30);
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (open) getSettings().then((s) => setPerWeek(s.weeklyTarget));
  }, [open]);

  const save = async () => {
    const now = Date.now();
    await db.transaction("rw", db.goals, async () => {
      await db.goals.filter((g) => g.active).modify({ active: false, updatedAt: now });
      await db.goals.add({
        id: uid(),
        ...stamp(),
        title: title.trim() || `${days} dias, ${perWeek}x por semana`,
        kind: "frequency",
        perWeek,
        days,
        startDate: now,
        active: true,
      });
    });
    setTitle("");
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Nova meta" subtitle="Constância é o que constrói a hexis">
      <div className="space-y-4 px-5 pb-3">
        <Card className="space-y-4 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[15.5px] font-semibold">Treinos por semana</p>
              <p className="text-[12.5px] text-muted">Quantas vezes você vai</p>
            </div>
            <Stepper value={perWeek} min={1} max={7} onChange={setPerWeek} format={(n) => `${n}x`} />
          </div>
          <div className="border-t border-line pt-4">
            <p className="text-[15.5px] font-semibold">Duração</p>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {PRESETS.map((d) => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  className={`press h-12 rounded-[14px] font-display text-[15px] font-bold ${days === d ? "grad-royal text-white shadow-glow" : "bg-soft text-ink-2"}`}
                >
                  {d} dias
                </button>
              ))}
            </div>
          </div>
          <div className="border-t border-line pt-4">
            <p className="text-[15.5px] font-semibold">Nome (opcional)</p>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`${days} dias, ${perWeek}x por semana`}
              className="mt-2 h-12 w-full rounded-[14px] bg-soft px-3.5 font-medium outline-none focus:ring-2 focus:ring-royal/40"
            />
          </div>
        </Card>
        <p className="px-1 text-[13.5px] leading-snug text-muted">
          Começa hoje e vai até {new Date(Date.now() + (days - 1) * 86400000).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}. São{" "}
          {Math.ceil(days / 7)} semanas pra cumprir.
        </p>
        <Button className="w-full" onClick={save}>
          <IconTarget size={19} /> Começar meta
        </Button>
      </div>
    </Sheet>
  );
}

/** Cartão da meta ativa: anel geral + uma pílula por semana */
export function GoalCard({ goal, progress, onEnd, compact }: { goal: Goal; progress: GoalProgress; onEnd?: () => void; compact?: boolean }) {
  const cw = progress.currentWeek;
  const leftThisWeek = cw ? Math.max(0, cw.target - cw.done) : 0;
  const message = progress.finished
    ? progress.weeks.every((w) => w.status === "met")
      ? "Meta cumprida. Toda semana batida."
      : `Meta encerrada: ${progress.weeks.filter((w) => w.status === "met").length} de ${progress.weeks.length} semanas batidas.`
    : leftThisWeek === 0
      ? "Semana garantida. Segue o ritmo."
      : `Faltam ${leftThisWeek} ${leftThisWeek === 1 ? "treino" : "treinos"} nesta semana.`;

  return (
    <div className="grad-hero relative overflow-hidden rounded-[26px] p-5 text-white shadow-float">
      <div className="pointer-events-none absolute -right-10 -bottom-16 h-48 w-48 rounded-full bg-sky/20 blur-2xl" />
      <div className="relative flex items-center gap-4">
        <Ring value={progress.needed ? progress.done / progress.needed : 0} size={compact ? 62 : 74} stroke={7} id={`goal-${goal.id}`}>
          <div className="text-center leading-none">
            <p className="tabular font-display text-[17px] font-extrabold">{Math.round((progress.done / Math.max(1, progress.needed)) * 100)}%</p>
          </div>
        </Ring>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ice/75">
            Meta · dia {progress.day} de {progress.days}
          </p>
          <p className="mt-0.5 truncate font-display text-[19px] font-extrabold tracking-[-0.015em]">{goal.title}</p>
          <p className="mt-0.5 text-[13.5px] leading-snug text-ice/75">{message}</p>
        </div>
      </div>

      <div className="relative mt-4 flex gap-1.5">
        {progress.weeks.map((w) => (
          <div key={w.index} className="min-w-0 flex-1">
            <div
              className={`grid h-8 place-items-center rounded-[10px] font-display text-[11.5px] font-extrabold ${
                w.status === "met"
                  ? "bg-white text-royal"
                  : w.status === "missed"
                    ? "bg-white/[0.08] text-ice/40 line-through"
                    : w.status === "current"
                      ? "border-[1.5px] border-sky bg-sky/15 text-white"
                      : "bg-white/[0.07] text-ice/35"
              }`}
            >
              {w.status === "met" ? <IconCheck size={15} strokeWidth={3} /> : w.status === "current" ? `${w.done}/${w.target}` : `S${w.index + 1}`}
            </div>
          </div>
        ))}
      </div>

      {!compact && onEnd && (
        <button onClick={onEnd} className="press relative mt-4 text-[13.5px] font-semibold text-ice/70 underline-offset-2 active:underline">
          {progress.finished ? "Arquivar meta" : "Encerrar meta"}
        </button>
      )}
    </div>
  );
}
