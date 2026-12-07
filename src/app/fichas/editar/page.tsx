"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, uid, stamp, getSettings, type RoutineItem } from "@/lib/db";
import { fmtRest } from "@/lib/format";
import { ExercisePicker } from "@/components/ExercisePicker";
import { Band, Button, Card, Empty, MuscleBadge, MuscleTag, Stepper } from "@/components/ui";
import { ExerciseThumb } from "@/components/ExerciseMedia";
import { IconChevronDown, IconChevronUp, IconPlus, IconTrash } from "@/components/icons";

export default function Page() {
  return (
    <Suspense>
      <Editor />
    </Suspense>
  );
}

function Editor() {
  const router = useRouter();
  const id = useSearchParams().get("id");
  const exercises = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), []);
  const [name, setName] = useState("");
  const [items, setItems] = useState<RoutineItem[]>([]);
  const [loaded, setLoaded] = useState(!id);
  const [picker, setPicker] = useState(false);
  const [defaultRest, setDefaultRest] = useState(90);

  useEffect(() => {
    getSettings().then((s) => setDefaultRest(s.defaultRestSec));
    if (!id) return;
    db.routines.get(id).then((r) => {
      if (r) {
        setName(r.name);
        setItems(r.items);
      }
      setLoaded(true);
    });
  }, [id]);

  const patch = (itemId: string, p: Partial<RoutineItem>) => setItems((list) => list.map((it) => (it.id === itemId ? { ...it, ...p } : it)));

  const move = (i: number, dir: -1 | 1) =>
    setItems((list) => {
      const j = i + dir;
      if (j < 0 || j >= list.length) return list;
      const copy = [...list];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  const save = async () => {
    const now = Date.now();
    const clean = items.map((it, i) => (i === items.length - 1 ? { ...it, superset: false } : it));
    if (id) {
      await db.routines.update(id, { name: name.trim() || "Sem nome", items: clean, updatedAt: now });
    } else {
      const count = await db.routines.count();
      await db.routines.add({ id: uid(), ...stamp(), name: name.trim() || "Sem nome", order: count, items: clean });
    }
    router.push("/fichas/");
  };

  const remove = async () => {
    if (!id || !confirm("Excluir esta ficha? Seu histórico de treinos continua salvo.")) return;
    const now = Date.now();
    await db.routines.update(id, { deletedAt: now, updatedAt: now });
    router.push("/fichas/");
  };

  if (!loaded) return <div className="band h-[200px]" />;

  const sets = items.reduce((a, it) => a + it.sets, 0);
  const est = Math.round(items.reduce((a, it) => a + it.sets * (it.restSec + 45), 0) / 60);

  return (
    <div className="pb-44">
      <Band back="/fichas/" backLabel="Fichas" eyebrow={id ? "Editar ficha" : "Nova ficha"} title="" className="pb-[64px]">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome da ficha"
          className="-mt-1 w-full bg-transparent font-display text-[32px] leading-tight font-extrabold tracking-[-0.025em] text-white outline-none placeholder:text-white/35"
        />
        <p className="mt-1 text-[14px] text-ice/65">Ex: Peito e Tríceps, Pernas, Push…</p>
      </Band>

      <div className="relative -mt-10 space-y-3 px-4">
        {items.length === 0 && (
          <Card className="animate-rise">
            <Empty title="Adicione exercícios" text="Escolha na biblioteca e ajuste séries, repetições e descanso de cada um." />
          </Card>
        )}

        {items.map((it, i) => {
          const ex = exercises?.get(it.exerciseId);
          return (
            <Card key={it.id} className="animate-rise p-4">
              <div className="flex items-start gap-3">
                <div className="relative">
                  <ExerciseThumb id={ex?.id} muscle={ex?.muscle} size={50} />
                  <span className="grad-royal absolute -top-1.5 -left-1.5 grid h-5 w-5 place-items-center rounded-full font-display text-[11px] font-extrabold text-white ring-2 ring-white">
                    {i + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[16.5px] leading-snug font-bold tracking-[-0.01em]">{ex?.name ?? "—"}</p>
                  {ex && (
                    <div className="mt-1">
                      <MuscleTag muscle={ex.muscle} small />
                    </div>
                  )}
                </div>
                <div className="-mr-1 flex shrink-0 items-center text-ink-2">
                  <button className="press grid h-8 w-8 place-items-center disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">
                    <IconChevronUp size={18} />
                  </button>
                  <button className="press grid h-8 w-8 place-items-center disabled:opacity-20" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Descer">
                    <IconChevronDown size={18} />
                  </button>
                  <button className="press grid h-8 w-8 place-items-center text-danger" onClick={() => setItems((l) => l.filter((x) => x.id !== it.id))} aria-label="Remover">
                    <IconTrash size={17} />
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 rounded-[18px] bg-soft/60 p-3">
                <Row label="Séries">
                  <Stepper value={it.sets} min={1} max={10} onChange={(n) => patch(it.id, { sets: n })} />
                </Row>
                <Row label="Reps">
                  <div className="flex items-center gap-1">
                    <Stepper value={it.repMin} min={1} max={50} onChange={(n) => patch(it.id, { repMin: n, repMax: Math.max(n, it.repMax) })} />
                    <span className="font-bold text-muted">–</span>
                    <Stepper value={it.repMax} min={1} max={50} onChange={(n) => patch(it.id, { repMax: n, repMin: Math.min(n, it.repMin) })} />
                  </div>
                </Row>
                <Row label="Descanso">
                  <Stepper value={it.restSec} min={15} max={600} step={15} format={fmtRest} onChange={(n) => patch(it.id, { restSec: n })} />
                </Row>
              </div>
              {i < items.length - 1 && (
                <button
                  onClick={() => patch(it.id, { superset: !it.superset })}
                  className={`press mt-3 flex w-full items-center justify-between rounded-[14px] px-3.5 py-2.5 text-left ${it.superset ? "grad-royal text-white shadow-glow" : "bg-soft text-ink-2"}`}
                >
                  <span>
                    <span className="block text-[14px] font-bold">Bi-set com o próximo</span>
                    <span className={`block text-[12px] ${it.superset ? "text-white/80" : "text-muted"}`}>
                      {it.superset ? `Junto com ${exercises?.get(items[i + 1].exerciseId)?.name ?? "o próximo"}, sem descanso entre eles` : "Faz os dois em sequência, descansa no fim"}
                    </span>
                  </span>
                  <span className={`relative h-[26px] w-[44px] shrink-0 rounded-full ${it.superset ? "bg-white/30" : "bg-line"}`}>
                    <span className={`absolute top-[2px] h-[22px] w-[22px] rounded-full bg-white shadow transition-all ${it.superset ? "left-[20px]" : "left-[2px]"}`} />
                  </span>
                </button>
              )}
            </Card>
          );
        })}

        <button
          onClick={() => setPicker(true)}
          className="press flex h-[58px] w-full items-center justify-center gap-2.5 rounded-[22px] border-[1.5px] border-dashed border-royal/40 bg-tint/50 font-display text-[16px] font-bold text-royal"
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-royal text-white">
            <IconPlus size={17} strokeWidth={2.5} />
          </span>
          Adicionar exercícios
        </button>

        {id && (
          <button onClick={remove} className="press w-full py-4 text-[15px] font-semibold text-danger">
            Excluir ficha
          </button>
        )}
      </div>

      {/* barra de salvar */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-bg via-bg/95 to-transparent pt-8">
        <div className="mx-auto flex max-w-[520px] items-center gap-3 px-4">
          <div className="min-w-0 flex-1 pl-1">
            <p className="font-display text-[15px] font-extrabold tabular">
              {items.length} exercícios · {sets} séries
            </p>
            <p className="text-[13px] text-muted">~{est} min de treino</p>
          </div>
          <Button className="w-[150px]" onClick={save} disabled={!items.length && !name.trim()}>
            Salvar
          </Button>
        </div>
      </div>

      <ExercisePicker
        open={picker}
        onClose={() => setPicker(false)}
        onPick={(ids) =>
          setItems((list) => [...list, ...ids.map((exerciseId) => ({ id: uid(), exerciseId, sets: 3, repMin: 8, repMax: 12, restSec: defaultRest }))])
        }
      />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="pl-1 text-[14px] font-semibold text-ink-2">{label}</span>
      {children}
    </div>
  );
}
