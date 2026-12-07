"use client";

import { useEffect, useState } from "react";
import { saveExerciseNote } from "@/lib/workout";
import { IconPin } from "./icons";

/** Anotação fixa do exercício: aparece toda vez que ele entra num treino */
export function NoteField({ exerciseId, initial, dark }: { exerciseId: string; initial: string; dark?: boolean }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(false);
  useEffect(() => setV(initial), [initial]);
  return (
    <label className={`mt-3 block rounded-[16px] px-3.5 py-3 ${dark ? "bg-white/[0.06]" : "bg-soft"}`}>
      <span className={`flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.1em] ${dark ? "text-sky" : "text-royal"}`}>
        <IconPin size={13} /> Anotação fixa {saved && <span className={`font-semibold normal-case tracking-normal ${dark ? "text-ice/60" : "text-muted"}`}>· salva</span>}
      </span>
      <textarea
        value={v}
        rows={2}
        onChange={(e) => {
          setV(e.target.value);
          setSaved(false);
        }}
        onBlur={async () => {
          if (v.trim() === initial.trim()) return;
          await saveExerciseNote(exerciseId, v);
          setSaved(true);
        }}
        placeholder="Ex: banco no furo 4, pegada aberta, cuidado com o ombro…"
        className={`mt-1 w-full resize-none bg-transparent text-[15px] leading-snug outline-none ${dark ? "text-white placeholder:text-ice/35" : "placeholder:text-muted/70"}`}
      />
    </label>
  );
}
