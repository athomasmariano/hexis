"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { db, alive } from "@/lib/db";
import { Band, BandAction, Button, Card, Empty, MuscleTag, Plate, SectionTitle } from "@/components/ui";
import { ExerciseThumb } from "@/components/ExerciseMedia";
import { IconChevronDown, IconChevronRight, IconChevronUp, IconPlus } from "@/components/icons";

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

  if (!routines) return <div className="deep deep-edge h-[200px]" />;

  const totalSets = routines.reduce((a, r) => a + r.items.reduce((b, it) => b + it.sets, 0), 0);

  return (
    <div className="pb-36">
      <Band
        eyebrow="Sua divisão"
        title="Fichas"
        right={
          <BandAction href="/fichas/editar/" label="Nova ficha">
            <IconPlus size={21} strokeWidth={2.3} />
          </BandAction>
        }
      >
        {routines.length > 0 ? (
          <div className="mt-6 flex gap-7">
            <div>
              <p className="t-num text-[30px] leading-none">{routines.length}</p>
              <p className="mt-1.5 text-[13px] font-medium text-ice/70">{routines.length === 1 ? "ficha no ciclo" : "fichas no ciclo"}</p>
            </div>
            <div>
              <p className="t-num text-[30px] leading-none">{totalSets}</p>
              <p className="mt-1.5 text-[13px] font-medium text-ice/70">séries por volta</p>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-[15px] text-ice/75">Monte o ciclo que você vai repetir.</p>
        )}
      </Band>

      <div className="space-y-3 px-4 pt-5">
        {routines.length === 0 && (
          <Card>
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
          const est = Math.round(r.items.reduce((a, it) => a + it.sets * (it.restSec + 45), 0) / 60);
          return (
            <Card key={r.id} className="flex items-stretch overflow-hidden">
              <Link href={`/fichas/editar/?id=${r.id}`} className="flex min-w-0 flex-1 items-start gap-4 p-4 active:bg-soft/60">
                <Plate index={i} size={52} />
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="t-head truncate text-[18.5px] leading-tight">{r.name}</p>
                  <p className="mt-1 text-[13.5px] font-medium text-muted">
                    <span className="t-num text-[15px] text-ink-2">{r.items.length}</span> exercícios ·{" "}
                    <span className="t-num text-[15px] text-ink-2">{sets}</span> séries · ~<span className="t-num text-[15px] text-ink-2">{est}</span> min
                  </p>
                  {muscles.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {muscles.slice(0, 3).map((m) => (
                        <MuscleTag key={m} muscle={m} small />
                      ))}
                      {muscles.length > 3 && <span className="self-center px-1 text-[12.5px] font-semibold text-muted">+{muscles.length - 3}</span>}
                    </div>
                  )}
                </div>
                <IconChevronRight size={20} className="mt-3.5 shrink-0 text-faint" />
              </Link>
              {routines.length > 1 && (
                <div className="flex flex-col justify-center border-l border-line">
                  <button className="press grid h-11 w-10 place-items-center text-muted disabled:opacity-25" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">
                    <IconChevronUp size={18} />
                  </button>
                  <button className="press grid h-11 w-10 place-items-center text-muted disabled:opacity-25" disabled={i === routines.length - 1} onClick={() => move(i, 1)} aria-label="Descer">
                    <IconChevronDown size={18} />
                  </button>
                </div>
              )}
            </Card>
          );
        })}

        {routines.length > 0 && (
        <Link
          href="/fichas/editar/"
          className="press flex h-[60px] w-full items-center justify-center gap-2 rounded-[22px] border-[1.5px] border-dashed border-line-2 text-[15.5px] font-semibold text-ink-2 active:bg-card"
        >
          <IconPlus size={19} strokeWidth={2.3} /> Nova ficha
        </Link>
        )}

        <section className="pt-5">
          <SectionTitle>Biblioteca</SectionTitle>
          <Link href="/exercicios/" className="press card flex items-center gap-4 p-4">
            <span className="flex -space-x-3">
              {["lib-supino-reto-com-halteres", "lib-agachamento-livre", "lib-puxada-frontal"].map((id) => (
                <span key={id} className="rounded-[15px] ring-[3px] ring-card">
                  <ExerciseThumb id={id} size={44} />
                </span>
              ))}
            </span>
            <div className="min-w-0 flex-1">
              <p className="t-head text-[17px]">Exercícios</p>
              <p className="text-[13.5px] font-medium text-muted">
                <span className="t-num text-[15px] text-ink-2">{libCount ?? "…"}</span> na biblioteca · crie os seus
              </p>
            </div>
            <IconChevronRight size={20} className="shrink-0 text-faint" />
          </Link>
        </section>
      </div>
    </div>
  );
}
