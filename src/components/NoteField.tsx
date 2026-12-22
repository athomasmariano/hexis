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
    <label className={`mt-3 block rounded-[17px] px-4 py-3.5 ${dark ? "bg-white/[0.06]" : "bg-card shadow-card"}`}>
      <span className={`flex items-center gap-1.5 text-[13.5px] font-semibold ${dark ? "text-ice/80" : "text-ink-2"}`}>
        <IconPin size={15} className={dark ? "text-[#8aa8ff]" : "text-blue-ink"} /> Anotação fixa
        {saved && <span className={`ml-auto text-[12.5px] font-medium ${dark ? "text-ice/60" : "text-good"}`}>Salva</span>}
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
        className={`mt-1.5 w-full resize-none bg-transparent text-[15.5px] leading-snug outline-none ${dark ? "text-white placeholder:text-ice/35" : "placeholder:text-faint"}`}
      />
    </label>
  );
}
