"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { db, alive, uid, stamp, type Equipment, type MuscleGroup } from "@/lib/db";
import { EQUIPMENTS, MUSCLES } from "@/lib/seed";
import { muscleColor } from "@/lib/theme";
import { Button, Chip, MuscleBadge, Sheet } from "./ui";
import { ExerciseThumb } from "./ExerciseMedia";
import { IconCheck, IconPlus, IconSearch } from "./icons";

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function ExercisePicker({
  open,
  onClose,
  onPick,
  multi = true,
  title = "Adicionar exercícios",
}: {
  open: boolean;
  onClose: () => void;
  onPick: (ids: string[]) => void;
  multi?: boolean;
  title?: string;
}) {
  const all = useLiveQuery(() => db.exercises.orderBy("name").toArray(), []);
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const list = useMemo(() => {
    const nq = norm(q);
    return (all ?? []).filter(alive).filter((e) => (!muscle || e.muscle === muscle) && (!nq || norm(e.name).includes(nq)));
  }, [all, q, muscle]);

  const close = () => {
    setPicked([]);
    setQ("");
    setMuscle(null);
    setCreating(false);
    onClose();
  };

  const toggle = (id: string) => {
    if (!multi) {
      onPick([id]);
      close();
      return;
    }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  return (
    <Sheet open={open} onClose={close} title={title} subtitle={multi ? (picked.length ? `${picked.length} selecionado${picked.length > 1 ? "s" : ""}` : "Toque pra selecionar") : undefined} full>
      <div className="sticky top-0 z-10 bg-sheet/95 px-5 pb-3 backdrop-blur-md">
        <SearchField value={q} onChange={setQ} placeholder="Buscar exercício" />
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 py-1">
          <Chip active={!muscle} onClick={() => setMuscle(null)}>
            Todos
          </Chip>
          {MUSCLES.map((m) => (
            <Chip key={m} active={muscle === m} color={muscleColor(m)} onClick={() => setMuscle(muscle === m ? null : m)}>
              {m}
            </Chip>
          ))}
        </div>
      </div>

      <div className="px-5 pb-32">
        {creating ? (
          <CreateExercise
            initialName={q}
            initialMuscle={muscle}
            onDone={(id) => {
              setCreating(false);
              if (id) toggle(id);
            }}
          />
        ) : (
          <button
            onClick={() => setCreating(true)}
            className="press mb-3 flex w-full items-center gap-3 rounded-[20px] border-[1.5px] border-dashed border-blue/35 bg-tint/50 px-4 py-3 text-left text-[15.5px] font-semibold text-blue-ink"
          >
            <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-blue text-white">
              <IconPlus size={18} strokeWidth={2.4} />
            </span>
            Criar exercício{q ? ` “${q}”` : ""}
          </button>
        )}

        <ul className="card overflow-hidden">
          {list.map((e, i) => {
            const on = picked.includes(e.id);
            return (
              <li key={e.id} className={i ? "border-t border-line" : ""}>
                <button onClick={() => toggle(e.id)} aria-pressed={multi ? on : undefined} className={`flex w-full items-center gap-3.5 px-4 py-2.5 text-left transition-colors ${on ? "bg-tint" : "active:bg-soft"}`}>
                  <ExerciseThumb id={e.id} muscle={e.muscle} size={46} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold">{e.name}</p>
                    <p className="text-[13px] text-muted">
                      {e.muscle} · {e.equipment}
                      {e.custom ? " · seu" : ""}
                    </p>
                  </div>
                  {multi && (
                    <span
                      className={`grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full transition-colors ${
                        on ? "animate-pop bg-blue text-white" : "ring-[1.5px] ring-inset ring-line-2"
                      }`}
                    >
                      {on && <IconCheck size={15} strokeWidth={3} />}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          {!list.length && <li className="px-4 py-8 text-center text-[15px] text-muted">Nenhum exercício encontrado.</li>}
        </ul>
      </div>

      {multi && picked.length > 0 && (
        <div className="pb-safe animate-slide-up absolute inset-x-0 bottom-0 bg-gradient-to-t from-sheet via-sheet/95 to-transparent px-5 pt-8">
          <Button
            className="w-full"
            onClick={() => {
              onPick(picked);
              close();
            }}
          >
            Adicionar {picked.length} {picked.length === 1 ? "exercício" : "exercícios"}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

export function SearchField({ value, onChange, placeholder, dark }: { value: string; onChange: (v: string) => void; placeholder: string; dark?: boolean }) {
  return (
    <label className={`flex h-12 items-center gap-2.5 rounded-[15px] px-4 ${dark ? "bg-white/[0.09] text-ice/70 ring-1 ring-inset ring-white/[0.08]" : "bg-card text-muted shadow-card"}`}>
      <IconSearch size={19} strokeWidth={2} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full bg-transparent font-medium outline-none ${dark ? "text-white placeholder:text-ice/55" : "text-ink placeholder:text-faint"}`}
      />
    </label>
  );
}

export function CreateExercise({
  initialName = "",
  initialMuscle,
  onDone,
}: {
  initialName?: string;
  initialMuscle?: MuscleGroup | null;
  onDone: (id: string | null) => void;
}) {
  const [name, setName] = useState(initialName);
  const [muscle, setMuscle] = useState<MuscleGroup>(initialMuscle ?? "Peito");
  const [equipment, setEquipment] = useState<Equipment>("Halter");

  const save = async () => {
    if (!name.trim()) return;
    const id = uid();
    await db.exercises.add({ id, ...stamp(), name: name.trim(), muscle, equipment, custom: true });
    onDone(id);
  };

  const field = "h-12 w-full rounded-[14px] bg-soft px-3.5 font-medium text-ink outline-none placeholder:text-faint focus:ring-2 focus:ring-blue/40";

  return (
    <div className="animate-rise card mb-3 p-4">
      <div className="mb-3.5 flex items-center gap-3">
        <MuscleBadge muscle={muscle} size={40} />
        <p className="t-head text-[18px]">Novo exercício</p>
      </div>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do exercício" className={field} />
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <select value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleGroup)} className={field}>
          {MUSCLES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)} className={field}>
          {EQUIPMENTS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <div className="mt-3 flex gap-2.5">
        <Button variant="soft" size="md" className="flex-1" onClick={() => onDone(null)}>
          Cancelar
        </Button>
        <Button size="md" className="flex-1" onClick={save} disabled={!name.trim()}>
          Salvar
        </Button>
      </div>
    </div>
  );
}
