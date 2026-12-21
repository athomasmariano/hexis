"use client";

import { useState } from "react";
import type { MuscleGroup } from "@/lib/db";
import { MUSCLES } from "@/lib/seed";

/* Mapa muscular: corpo de frente e de costas, cada músculo pintado
   numa escala de azul (uma cor só, do claro ao escuro) pelas séries feitas. */

const SCALE = [
  { min: 0, color: "var(--color-skin-2)", label: "0" },
  { min: 1, color: "var(--color-map-1)", label: "1–4" },
  { min: 5, color: "var(--color-map-2)", label: "5–9" },
  { min: 10, color: "var(--color-map-3)", label: "10–14" },
  { min: 15, color: "var(--color-map-4)", label: "15–19" },
  { min: 20, color: "var(--color-map-5)", label: "20+" },
];
const colorFor = (n: number) => [...SCALE].reverse().find((s) => n >= s.min)!.color;
const SKIN = "var(--color-skin)";

const mirror = (d: string) =>
  d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${(160 - Number(x)).toFixed(1).replace(/\.0$/, "")} ${y}`);

type Shape = { group: MuscleGroup; d: string; both?: boolean };

const SILHOUETTE = [
  "M72 40 L88 40 L90 54 L70 54 Z",
  "M52 56 Q80 49 108 56 L117 70 L113 128 Q111 160 105 178 L55 178 Q49 160 47 128 L43 70 Z",
  "M45 61 Q30 69 29 100 L27 134 L43 136 L48 104 Z",
  mirror("M45 61 Q30 69 29 100 L27 134 L43 136 L48 104 Z"),
  "M27 132 L21 184 L35 186 L43 134 Z",
  mirror("M27 132 L21 184 L35 186 L43 134 Z"),
  "M55 176 L105 176 L109 198 L51 198 Z",
  "M51 192 L80 196 L78 272 L57 272 Q49 232 51 192 Z",
  mirror("M51 192 L80 196 L78 272 L57 272 Q49 232 51 192 Z"),
  "M57 270 L78 270 L74 342 L61 342 Z",
  mirror("M57 270 L78 270 L74 342 L61 342 Z"),
];

const FRONT: Shape[] = [
  { group: "Ombros", d: "M48 58 Q33 62 32 83 Q39 90 47 85 Q51 70 56 61 Z", both: true },
  { group: "Peito", d: "M79 62 Q63 59 55 65 Q50 80 56 93 Q68 99 79 95 Z", both: true },
  { group: "Bíceps", d: "M37 88 Q30 104 31 122 Q38 128 44 120 Q47 104 46 90 Z", both: true },
  { group: "Antebraço", d: "M31 137 Q24 155 24 175 L33 177 Q40 157 42 139 Z", both: true },
  { group: "Abdômen", d: "M70 100 L90 100 Q92 132 88 164 L72 164 Q68 132 70 100 Z" },
  { group: "Abdômen", d: "M58 102 Q55 130 61 160 L68 160 Q66 130 67 102 Z", both: true },
  { group: "Quadríceps", d: "M56 201 Q51 232 60 266 L74 267 Q81 232 78 203 Z", both: true },
  { group: "Panturrilha", d: "M60 281 Q58 302 63 334 L69 334 Q72 302 70 281 Z", both: true },
];

const BACK: Shape[] = [
  { group: "Costas", d: "M70 44 L90 44 L101 60 L80 92 L59 60 Z" },
  { group: "Costas", d: "M54 68 Q49 100 60 134 L76 122 L78 94 Z", both: true },
  { group: "Costas", d: "M71 128 L89 128 L90 160 L70 160 Z" },
  { group: "Ombros", d: "M48 58 Q33 62 32 83 Q39 90 47 85 Q51 70 56 61 Z", both: true },
  { group: "Tríceps", d: "M37 88 Q30 105 32 123 Q39 128 45 120 Q48 104 46 90 Z", both: true },
  { group: "Antebraço", d: "M31 137 Q24 155 24 175 L33 177 Q40 157 42 139 Z", both: true },
  { group: "Glúteos", d: "M54 178 Q52 196 60 206 Q72 210 79 200 L79 180 Q66 172 54 178 Z", both: true },
  { group: "Posterior", d: "M56 212 Q53 240 60 266 L74 266 Q79 240 77 212 Z", both: true },
  { group: "Panturrilha", d: "M58 276 Q53 300 62 331 L70 331 Q77 300 72 276 Z", both: true },
];

function Figure({ shapes, sets, selected, onSelect, title, front }: { shapes: Shape[]; sets: Record<string, number>; selected: string | null; onSelect: (g: MuscleGroup) => void; title: string; front?: boolean }) {
  return (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 0 160 356" className="h-[320px] w-auto" role="img" aria-label={`Corpo ${title}`}>
        <ellipse cx="80" cy="25" rx="15" ry="18" style={{ fill: SKIN }} />
        {SILHOUETTE.map((d, i) => (
          <path key={i} d={d} style={{ fill: SKIN }} />
        ))}
        {shapes.flatMap((s, i) =>
          [s.d, ...(s.both ? [mirror(s.d)] : [])].map((d, k) => (
            <path
              key={`${i}-${k}`}
              d={d}
              strokeWidth={selected === s.group ? 2.2 : 1.6}
              strokeLinejoin="round"
              onClick={() => onSelect(s.group)}
              style={{
                fill: colorFor(sets[s.group] ?? 0),
                stroke: selected === s.group ? "var(--color-ink)" : "var(--color-card)",
                cursor: "pointer",
                transition: "fill .3s",
              }}
            />
          )),
        )}
        {front && (
          <g style={{ stroke: "var(--color-card)" }} strokeWidth={1.4} strokeLinecap="round" pointerEvents="none" opacity={0.9}>
            <path d="M80 102 L80 162 M71 117 L89 117 M71 132 L89 132 M72 147 L88 147" />
          </g>
        )}
      </svg>
      <figcaption className="mt-1 text-[11.5px] font-bold uppercase tracking-[0.12em] text-muted">{title}</figcaption>
    </figure>
  );
}

export function BodyMap({ sets }: { sets: Record<string, number> }) {
  const [selected, setSelected] = useState<MuscleGroup | null>(null);
  const ranked = MUSCLES.map((m) => ({ m, n: sets[m] ?? 0 })).sort((a, b) => b.n - a.n);
  const max = Math.max(20, ...ranked.map((r) => r.n));
  const sel = selected ? sets[selected] ?? 0 : null;

  return (
    <div>
      <div className="grid grid-cols-2">
        <Figure shapes={FRONT} sets={sets} selected={selected} onSelect={setSelected} title="Frente" front />
        <Figure shapes={BACK} sets={sets} selected={selected} onSelect={setSelected} title="Costas" />
      </div>

      <div className="mt-3 min-h-[44px] rounded-[14px] bg-soft px-3.5 py-2.5 text-[13.5px]">
        {selected ? (
          <p>
            <span className="font-bold">{selected}</span>: <span className="tabular font-bold">{sel}</span> {sel === 1 ? "série" : "séries"} nos últimos 7 dias
            <span className="text-muted">
              {" · "}
              {sel! < 10 ? "abaixo da faixa de 10–20" : sel! <= 20 ? "dentro da faixa de 10–20" : "acima de 20"}
            </span>
          </p>
        ) : (
          <p className="text-muted">Toque num músculo pra ver as séries. Referência comum: 10 a 20 séries por semana.</p>
        )}
      </div>

      {/* legenda */}
      <div className="mt-3 flex items-center gap-1">
        {SCALE.map((s) => (
          <div key={s.min} className="flex-1 text-center">
            <span className="block h-2.5 rounded-full" style={{ background: s.color }} />
            <span className="mt-1 block text-[10.5px] font-semibold text-muted">{s.label}</span>
          </div>
        ))}
      </div>

      {/* tabela: o mesmo dado em barras, pra ler sem depender da cor */}
      <ul className="mt-4 space-y-2">
        {ranked.map(({ m, n }) => (
          <li key={m}>
            <button onClick={() => setSelected(m)} className="flex w-full items-center gap-3 text-left">
              <span className={`w-[86px] shrink-0 text-[13.5px] ${selected === m ? "font-bold" : "font-medium text-ink-2"}`}>{m}</span>
              <span className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-soft">
                <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(n / max) * 100}%`, background: colorFor(n) }} />
                <span className="absolute inset-y-0 border-l border-dashed border-muted/60" style={{ left: `${(10 / max) * 100}%` }} />
              </span>
              <span className="tabular w-7 text-right font-display text-[13.5px] font-extrabold">{n}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[12px] text-muted">A linha tracejada marca 10 séries. Aquecimento não conta.</p>
    </div>
  );
}
