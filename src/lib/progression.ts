import type { SetLog } from "./db";
import { fmtKg } from "./format";

export type Suggestion = {
  kind: "up" | "reps" | "start";
  weight: number;
  reps: number;
  title: string;
  detail: string;
};

/**
 * Progressão dupla:
 * - bateu o topo da faixa de repetições em todas as séries com a carga mais alta → sobe a carga e volta pro início da faixa
 * - senão → mantém a carga e busca +1 repetição
 */
export function suggestNext(prev: SetLog[] | undefined, repMin: number, repMax: number, step: number): Suggestion | null {
  const sets = (prev ?? []).filter((s) => (s.reps ?? 0) > 0 && s.kind !== "warmup");
  if (!sets.length) return null;
  const top = Math.max(...sets.map((s) => s.weight ?? 0));
  const atTop = sets.filter((s) => (s.weight ?? 0) === top);
  const minReps = Math.min(...atTop.map((s) => s.reps ?? 0));

  if (top === 0) {
    const reps = Math.min(minReps + 1, Math.max(repMax, minReps + 1));
    return { kind: "reps", weight: 0, reps, title: `Busque ${reps} reps`, detail: "Peso corporal: suba as repetições" };
  }

  if (atTop.every((s) => (s.reps ?? 0) >= repMax)) {
    const weight = Math.round((top + step) * 100) / 100;
    return {
      kind: "up",
      weight,
      reps: repMin,
      title: `Suba pra ${fmtKg(weight)} kg`,
      detail: `Fechou ${repMax} reps em todas com ${fmtKg(top)} kg`,
    };
  }

  const reps = Math.min(repMax, minReps + 1);
  return {
    kind: "reps",
    weight: top,
    reps,
    title: `${fmtKg(top)} kg × ${reps}`,
    detail: `Mesma carga, +1 rep (topo: ${repMax})`,
  };
}
