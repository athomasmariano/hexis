import type { MuscleGroup } from "./db";

/** Cada grupo muscular ganha um tom da família azul, pra dar ritmo visual sem sair da paleta. */
export const MUSCLE_COLOR: Record<MuscleGroup, string> = {
  Peito: "#2457f5",
  Costas: "#1a3aa8",
  Ombros: "#3b8cf0",
  Bíceps: "#5a63f0",
  Tríceps: "#7a62f2",
  Antebraço: "#5d6c8f",
  Quadríceps: "#1d9bc0",
  Posterior: "#18789e",
  Glúteos: "#4677f7",
  Panturrilha: "#2bb0cf",
  Abdômen: "#17958d",
};

export const muscleColor = (m?: string) => MUSCLE_COLOR[m as MuscleGroup] ?? "#2457f5";

/** Cor sólida da "placa" de cada ficha (A, B, C…) */
export const ROUTINE_TILES = ["#2457f5", "#1b3db5", "#5a63f0", "#1d9bc0", "#3b8cf0", "#14308f"];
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
