"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { db, alive, type MuscleGroup } from "@/lib/db";
import { MUSCLES } from "@/lib/seed";
import { muscleColor } from "@/lib/theme";
import { CreateExercise, SearchField, norm } from "@/components/ExercisePicker";
import { Band, BandAction, Chip, MuscleBadge } from "@/components/ui";
import { ExerciseThumb } from "@/components/ExerciseMedia";
import { IconPlus, IconTrash } from "@/components/icons";

export default function Exercicios() {
  const all = useLiveQuery(() => db.exercises.orderBy("name").toArray(), []);
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [creating, setCreating] = useState(false);

  const live = useMemo(() => (all ?? []).filter(alive), [all]);
  const groups = useMemo(() => {
    const nq = norm(q);
    const list = live.filter((e) => (!muscle || e.muscle === muscle) && (!nq || norm(e.name).includes(nq)));
    return MUSCLES.map((m) => ({ m, list: list.filter((e) => e.muscle === m) })).filter((g) => g.list.length);
  }, [live, q, muscle]);

  const remove = async (id: string) => {
    if (!confirm("Excluir este exercício?")) return;
    const now = Date.now();
    await db.exercises.update(id, { deletedAt: now, updatedAt: now });
  };

  return (
    <div className="pb-36">
      <Band
        back="/fichas/"
        backLabel="Fichas"
        eyebrow={`${live.length} na biblioteca`}
        title="Exercícios"
        right={
          <BandAction onClick={() => setCreating(true)} label="Criar exercício">
            <IconPlus size={22} strokeWidth={2.3} />
          </BandAction>
        }
      >
        <div className="mt-5">
          <SearchField dark value={q} onChange={setQ} placeholder="Buscar na biblioteca" />
        </div>
      </Band>

      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-4 py-1">
        <Chip active={!muscle} onClick={() => setMuscle(null)}>
          Todos
        </Chip>
        {MUSCLES.map((m) => (
          <Chip key={m} active={muscle === m} color={muscleColor(m)} onClick={() => setMuscle(muscle === m ? null : m)}>
            {m}
          </Chip>
        ))}
      </div>

      <div className="mt-4 px-4">
        {creating && <CreateExercise initialName={q} initialMuscle={muscle} onDone={() => setCreating(false)} />}

        {groups.map(({ m, list }) => (
          <section key={m} className="mb-5">
            <div className="mb-2 flex items-center gap-2 px-1">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: muscleColor(m) }} />
              <p className="font-display text-[15px] font-extrabold tracking-[-0.01em]">{m}</p>
              <span className="text-[13px] font-semibold text-muted">{list.length}</span>
            </div>
            <ul className="overflow-hidden rounded-[22px] bg-card shadow-card">
              {list.map((e, i) => (
                <li key={e.id} className={`flex items-center gap-3 px-4 py-3 ${i ? "border-t border-line" : ""}`}>
                  <ExerciseThumb id={e.id} muscle={e.muscle} size={44} />
                  <Link href={`/exercicios/detalhe/?id=${e.id}&from=exercicios`} className="min-w-0 flex-1 active:opacity-70">
                    <p className="truncate text-[15.5px] font-semibold">{e.name}</p>
                    <p className="text-[13px] text-muted">
                      {e.equipment}
                      {e.custom ? " · criado por você" : ""}
                    </p>
                  </Link>
                  {e.custom && (
                    <button onClick={() => remove(e.id)} className="press grid h-8 w-8 place-items-center rounded-full bg-soft text-muted" aria-label="Excluir">
                      <IconTrash size={16} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
