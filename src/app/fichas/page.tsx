"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { db, alive } from "@/lib/db";
import { routineTile } from "@/lib/theme";
import { Band, BandAction, Button, Card, Empty, MuscleTag, SectionTitle } from "@/components/ui";
import { IconChevronDown, IconChevronRight, IconChevronUp, IconDumbbell, IconPlus } from "@/components/icons";

export default function Fichas() {
  const routines = useLiveQuery(async () => (await db.routines.orderBy("order").toArray()).filter(alive), []);
  const exercises = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), []);
  const libCount = useLiveQuery(async () => (await db.exercises.toArray()).filter(alive).length, []);

  const move = async (i: number, dir: -1 | 1) => {
    if (!routines) return;
    const j = i + dir;
    if (j < 0 || j >= routines.length) return;
    const now = Date.now();
    await db.transaction("rw", db.routines, async () => {
      await db.routines.update(routines[i].id, { order: j, updatedAt: now });
      await db.routines.update(routines[j].id, { order: i, updatedAt: now });
    });
  };

  if (!routines) return <div className="band h-[180px]" />;

  const totalSets = routines.reduce((a, r) => a + r.items.reduce((b, it) => b + it.sets, 0), 0);

  return (
    <div className="pb-36">
      <Band
        eyebrow="Sua divisão"
        title="Fichas"
        right={
          <BandAction href="/fichas/editar/" label="Nova ficha">
            <IconPlus size={22} strokeWidth={2.3} />
          </BandAction>
        }
        className="pb-[60px]"
      >
        <p className="mt-1.5 text-[15px] text-ice/70">
          {routines.length
            ? `${routines.length} ${routines.length === 1 ? "ficha" : "fichas"} · ${totalSets} séries no ciclo`
            : "Monte o ciclo que você vai repetir"}
        </p>
      </Band>

      <div className="relative -mt-9 space-y-3 px-4">
        {routines.length === 0 && (
          <Card className="animate-rise">
            <Empty
              title="Nenhuma ficha ainda"
              text="Uma ficha é um treino que você repete: Peito e Tríceps, Pernas, Push, Pull… Crie quantas quiser."
              action={
                <Link href="/fichas/editar/">
                  <Button>
                    <IconPlus size={20} strokeWidth={2.4} /> Criar ficha
                  </Button>
                </Link>
              }
            />
          </Card>
        )}

        {routines.map((r, i) => {
          const muscles = [...new Set(r.items.map((it) => exercises?.get(it.exerciseId)?.muscle).filter(Boolean) as string[])];
          const sets = r.items.reduce((a, it) => a + it.sets, 0);
          return (
            <Card key={r.id} className="animate-rise flex items-stretch overflow-hidden" style={{ animationDelay: `${i * 50}ms` }}>
              <Link href={`/fichas/editar/?id=${r.id}`} className="flex min-w-0 flex-1 items-center gap-3.5 p-4 active:bg-soft/60">
                <span
                  className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-[18px] font-display text-[24px] font-extrabold text-white shadow-glow"
                  style={{ background: routineTile(i) }}
                >
                  {String.fromCharCode(65 + i)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[18px] font-bold tracking-[-0.015em]">{r.name}</p>
                  <p className="text-[13px] font-medium text-muted">
                    {r.items.length} exercícios · {sets} séries
                  </p>
                  {muscles.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {muscles.slice(0, 3).map((m) => (
                        <MuscleTag key={m} muscle={m} small />
                      ))}
                      {muscles.length > 3 && <span className="px-1 text-[12px] font-semibold text-muted">+{muscles.length - 3}</span>}
                    </div>
                  )}
                </div>
                <IconChevronRight size={20} className="shrink-0 text-muted/70" />
              </Link>
              {routines.length > 1 && (
                <div className="flex flex-col justify-center gap-0.5 border-l border-line bg-soft/40 px-1">
                  <button className="press grid h-9 w-8 place-items-center text-ink-2 disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">
                    <IconChevronUp size={18} />
                  </button>
                  <button className="press grid h-9 w-8 place-items-center text-ink-2 disabled:opacity-20" disabled={i === routines.length - 1} onClick={() => move(i, 1)} aria-label="Descer">
                    <IconChevronDown size={18} />
                  </button>
                </div>
              )}
            </Card>
          );
        })}

        <div className="pt-4">
          <SectionTitle>Biblioteca</SectionTitle>
          <Link href="/exercicios/" className="press grad-hero relative flex items-center gap-4 overflow-hidden rounded-[24px] p-5 text-white shadow-float">
            <span className="glass grid h-12 w-12 place-items-center rounded-[16px]">
              <IconDumbbell size={24} />
            </span>
            <div className="flex-1">
              <p className="font-display text-[17px] font-bold">Exercícios</p>
              <p className="text-[13.5px] text-ice/75">{libCount ?? "…"} exercícios · crie os seus</p>
            </div>
            <IconChevronRight className="text-ice/80" />
          </Link>
        </div>
      </div>
    </div>
  );
}
