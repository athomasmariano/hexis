import type { MuscleGroup } from "./db";

/** Cada grupo muscular ganha um tom da família azul, pra dar ritmo visual sem sair da paleta. */
export const MUSCLE_COLOR: Record<MuscleGroup, string> = {
  Peito: "#2f6bff",
  Costas: "#1438a6",
  Ombros: "#0ea5e9",
  Bíceps: "#5b5ef0",
  Tríceps: "#7c5cf5",
  Antebraço: "#5c6f93",
  Quadríceps: "#06a3c4",
  Posterior: "#0e7fa8",
  Glúteos: "#3b82f6",
  Panturrilha: "#22b8d6",
  Abdômen: "#139e94",
};

export const muscleColor = (m?: string) => MUSCLE_COLOR[m as MuscleGroup] ?? "#2f6bff";

/** Gradientes das "placas" das fichas (A, B, C…) */
export const ROUTINE_TILES = [
  "linear-gradient(140deg,#1d4fd8,#5aa9ff)",
  "linear-gradient(140deg,#0b2152,#2f6bff)",
  "linear-gradient(140deg,#4f46e5,#7aa2ff)",
  "linear-gradient(140deg,#0e7fa8,#38c7e8)",
  "linear-gradient(140deg,#1438a6,#5b5ef0)",
  "linear-gradient(140deg,#0369a1,#5aa9ff)",
];
export const routineTile = (i: number) => ROUTINE_TILES[i % ROUTINE_TILES.length];

// ---------- Aparência (claro / escuro / automático) ----------
export type ThemePref = "auto" | "light" | "dark";
const THEME_KEY = "hexis.theme";

/** Roda antes da página pintar (no <head>), pra não piscar branco no modo escuro */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export function getThemePref(): ThemePref {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "auto";
  } catch {
    return "auto";
  }
}

export function setThemePref(t: ThemePref) {
  try {
    if (t === "auto") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, t);
  } catch {}
  if (t === "auto") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", t);
}
