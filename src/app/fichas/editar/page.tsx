"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, uid, stamp, getSettings, type RoutineItem } from "@/lib/db";
import { fmtRest } from "@/lib/format";
import { ExercisePicker } from "@/components/ExercisePicker";
import { Band, Button, Card, Empty, Stepper, Switch } from "@/components/ui";
import { ExerciseThumb } from "@/components/ExerciseMedia";
import { IconChevronDown, IconChevronUp, IconLink, IconPlus, IconTrash } from "@/components/icons";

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

  if (!loaded) return <div className="deep deep-edge h-[220px]" />;

  const sets = items.reduce((a, it) => a + it.sets, 0);
  const est = Math.round(items.reduce((a, it) => a + it.sets * (it.restSec + 45), 0) / 60);

  return (
    <div className="pb-44">
      <Band back="/fichas/" backLabel="Fichas" eyebrow={id ? "Editar ficha" : "Nova ficha"} title="">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome da ficha"
          aria-label="Nome da ficha"
          className="t-display mt-1 w-full bg-transparent text-[34px] text-white caret-ice outline-none placeholder:text-white/30"
        />
        <p className="mt-2 text-[14px] text-ice/65">Ex: Peito e Tríceps, Pernas, Push…</p>
      </Band>

      <div className="space-y-3 px-4 pt-5">
        {items.length === 0 && (
          <Card>
            <Empty title="Adicione exercícios" text="Escolha na biblioteca e ajuste séries, repetições e descanso de cada um." />
          </Card>
        )}

        {items.map((it, i) => {
          const ex = exercises?.get(it.exerciseId);
          const linked = items[i - 1]?.superset;
          return (
            <div key={it.id} className="relative">
              {linked && <span aria-hidden className="absolute -top-3 left-[38px] h-3 w-[2px] bg-blue" />}
              <Card className={`p-4 ${it.superset || linked ? "ring-[1.5px] ring-inset ring-blue/45" : ""}`}>
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <ExerciseThumb id={ex?.id} muscle={ex?.muscle} size={50} />
                    <span className="t-num absolute -top-1.5 -left-1.5 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-ink px-1 text-[12.5px] text-bg ring-[2.5px] ring-card">
                      {i + 1}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="t-head text-[16.5px] leading-snug">{ex?.name ?? "—"}</p>
                    {ex && <p className="mt-0.5 text-[13px] font-medium text-muted">{ex.muscle} · {ex.equipment}</p>}
                  </div>
                  <div className="-mr-1.5 flex shrink-0 items-center text-muted">
                    <button className="press grid h-9 w-8 place-items-center rounded-full disabled:opacity-25" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">
                      <IconChevronUp size={19} />
                    </button>
                    <button className="press grid h-9 w-8 place-items-center rounded-full disabled:opacity-25" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Descer">
                      <IconChevronDown size={19} />
                    </button>
                    <button className="press grid h-9 w-9 place-items-center rounded-full text-danger" onClick={() => setItems((l) => l.filter((x) => x.id !== it.id))} aria-label="Remover">
                      <IconTrash size={17} />
                    </button>
                  </div>
                </div>

                <div className="mt-4 divide-y divide-line rounded-[17px] bg-sheet px-3 ring-1 ring-inset ring-line">
                  <Row label="Séries">
                    <Stepper value={it.sets} min={1} max={10} onChange={(n) => patch(it.id, { sets: n })} compact />
                  </Row>
                  <Row label="Reps">
                    <div className="flex items-center gap-1">
                      <Stepper value={it.repMin} min={1} max={50} onChange={(n) => patch(it.id, { repMin: n, repMax: Math.max(n, it.repMax) })} compact />
                      <span className="t-num px-0.5 text-[16px] text-faint">–</span>
                      <Stepper value={it.repMax} min={1} max={50} onChange={(n) => patch(it.id, { repMax: n, repMin: Math.min(n, it.repMin) })} compact />
                    </div>
                  </Row>
                  <Row label="Descanso">
                    <Stepper value={it.restSec} min={15} max={600} step={15} format={fmtRest} onChange={(n) => patch(it.id, { restSec: n })} compact />
                  </Row>
                </div>
                {i < items.length - 1 && (
                  <div className="mt-3 flex items-center gap-3 px-1">
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] ${it.superset ? "bg-blue text-white" : "bg-soft text-muted"}`}>
                      <IconLink size={16} strokeWidth={2.1} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-semibold">Bi-set com o próximo</span>
                      <span className="block truncate text-[12.5px] text-muted">
                        {it.superset ? `Junto com ${exercises?.get(items[i + 1].exerciseId)?.name ?? "o próximo"}, sem descanso` : "Faz os dois em sequência, descansa no fim"}
                      </span>
                    </span>
                    <Switch on={!!it.superset} onChange={(v) => patch(it.id, { superset: v })} label="Bi-set com o próximo" />
                  </div>
                )}
              </Card>
            </div>
          );
        })}

        <button
          onClick={() => setPicker(true)}
          className="press flex h-[60px] w-full items-center justify-center gap-2 rounded-[22px] border-[1.5px] border-dashed border-blue/40 bg-tint/60 text-[16px] font-semibold text-blue-ink"
        >
          <IconPlus size={19} strokeWidth={2.4} />
          Adicionar exercícios
        </button>

        {id && (
          <button onClick={remove} className="press w-full py-4 text-[15px] font-semibold text-danger">
            Excluir ficha
          </button>
        )}
      </div>

      {/* barra de salvar */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-sheet/90 pt-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[520px] items-center gap-4 px-4">
          <div className="flex min-w-0 flex-1 gap-5 pl-1">
            <div>
              <p className="t-num text-[22px] leading-none">{items.length}</p>
              <p className="mt-1 text-[12px] font-medium text-muted">exercícios</p>
            </div>
            <div>
              <p className="t-num text-[22px] leading-none">{sets}</p>
              <p className="mt-1 text-[12px] font-medium text-muted">séries</p>
            </div>
            <div>
              <p className="t-num text-[22px] leading-none">~{est}</p>
              <p className="mt-1 text-[12px] font-medium text-muted">min</p>
            </div>
          </div>
          <Button className="w-[136px]" onClick={save} disabled={!items.length && !name.trim()}>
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
    <div className="flex min-h-[54px] items-center justify-between gap-2">
      <span className="text-[14.5px] font-semibold text-ink-2">{label}</span>
      {children}
    </div>
  );
}
