"use client";

import { useEffect, useState } from "react";
import { db, uid, stamp, getSettings, type Goal } from "@/lib/db";
import type { GoalProgress } from "@/lib/stats";
import { Button, Card, Sheet, Stepper } from "./ui";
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
              <p className="text-[16px] font-semibold">Treinos por semana</p>
              <p className="text-[13px] text-muted">Quantas vezes você vai</p>
            </div>
            <Stepper value={perWeek} min={1} max={7} onChange={setPerWeek} format={(n) => `${n}x`} />
          </div>
          <div className="border-t border-line pt-4">
            <p className="text-[16px] font-semibold">Duração</p>
            <div className="mt-3 grid grid-cols-4 gap-1 rounded-[15px] bg-soft p-1">
              {PRESETS.map((d) => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  aria-pressed={days === d}
                  className={`press flex h-12 flex-col items-center justify-center rounded-[11px] leading-none ${days === d ? "bg-raised text-ink shadow-card" : "text-muted"}`}
                >
                  <span className="t-num text-[19px]">{d}</span>{" "}
                  <span className="mt-0.5 text-[11px] font-semibold">dias</span>
                </button>
              ))}
            </div>
          </div>
          <div className="border-t border-line pt-4">
            <p className="text-[16px] font-semibold">Nome <span className="font-normal text-muted">(opcional)</span></p>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`${days} dias, ${perWeek}x por semana`}
              className="mt-2.5 h-12 w-full rounded-[14px] bg-soft px-3.5 font-medium outline-none placeholder:text-faint focus:ring-2 focus:ring-blue/40"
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

/** Cartão da meta ativa: cada semana vira um bloco de marcas (uma por treino da meta) */
export function GoalCard({ goal, progress, onEnd, compact }: { goal: Goal; progress: GoalProgress; onEnd?: () => void; compact?: boolean }) {
  const cw = progress.currentWeek;
  const leftThisWeek = cw ? Math.max(0, cw.target - cw.done) : 0;
  const met = progress.weeks.filter((w) => w.status === "met").length;
  const pct = Math.round((progress.done / Math.max(1, progress.needed)) * 100);
  const message = progress.finished
    ? progress.weeks.every((w) => w.status === "met")
      ? "Meta cumprida. Toda semana batida."
      : `Meta encerrada: ${met} de ${progress.weeks.length} semanas batidas.`
    : leftThisWeek === 0
      ? "Semana garantida. Segue o ritmo."
      : `Faltam ${leftThisWeek} ${leftThisWeek === 1 ? "treino" : "treinos"} nesta semana.`;

  return (
    <div className="card p-5">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[13.5px] font-medium text-muted">
            <IconTarget size={15} strokeWidth={2} className="text-blue-ink" /> Meta · dia {progress.day} de {progress.days}
          </p>
          <p className="t-head mt-1.5 text-[19px] leading-tight">{goal.title}</p>
        </div>
        <p className="t-num shrink-0 text-[34px] leading-none">
          {pct}
          <span className="unit ml-0.5 text-[15px] text-muted">%</span>
        </p>
      </div>

      <div className="mt-5 flex gap-2">
        {progress.weeks.map((w) => {
          const cur = w.status === "current";
          return (
            <div key={w.index} className="min-w-0 flex-1">
              <div
                className={`flex h-9 items-end gap-[3px] rounded-[10px] p-[5px] ${cur ? "bg-tint ring-[1.5px] ring-inset ring-blue" : "bg-soft"}`}
                title={`Semana ${w.index + 1}: ${w.done} de ${w.target}`}
              >
                {Array.from({ length: w.target }, (_, k) => {
                  const on = k < w.done;
                  return (
                    <span
                      key={k}
                      className="block flex-1 rounded-full"
                      style={{
                        height: on ? "100%" : "34%",
                        background: on ? (w.status === "missed" ? "var(--color-faint)" : "var(--color-blue)") : w.status === "future" ? "var(--color-soft-2)" : "var(--color-line-2)",
                      }}
                    />
                  );
                })}
              </div>
              <p className={`mt-1.5 text-center text-[11px] font-semibold ${cur ? "text-blue-ink" : w.status === "met" ? "text-ink-2" : "text-faint"}`}>
                {w.status === "met" ? <IconCheck size={12} strokeWidth={3} className="inline -mt-0.5" /> : null} S{w.index + 1}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[14px] font-medium text-ink-2">{message}</p>
        {!compact && onEnd && (
          <button onClick={onEnd} className="press shrink-0 text-[14px] font-semibold text-muted active:text-ink">
            {progress.finished ? "Arquivar meta" : "Encerrar meta"}
          </button>
        )}
      </div>
    </div>
  );
}
