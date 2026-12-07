import Dexie, { type EntityTable } from "dexie";

/**
 * Todo registro nasce pronto pra sincronizar com a nuvem (fase 4):
 * - id em UUID (gerado no aparelho, sem colisão entre dispositivos)
 * - updatedAt pra resolver conflitos (o mais recente vence)
 * - deletedAt pra exclusão "suave" (a exclusão também sincroniza)
 */
export type Base = {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
};

export type MuscleGroup =
  | "Peito"
  | "Costas"
  | "Ombros"
  | "Bíceps"
  | "Tríceps"
  | "Antebraço"
  | "Quadríceps"
  | "Posterior"
  | "Glúteos"
  | "Panturrilha"
  | "Abdômen";

export type Equipment =
  | "Barra"
  | "Halter"
  | "Máquina"
  | "Polia"
  | "Smith"
  | "Peso corporal"
  | "Kettlebell"
  | "Outro";

export type Exercise = Base & {
  name: string;
  muscle: MuscleGroup;
  equipment: Equipment;
  custom: boolean;
  /** anotação fixa do exercício (ex: "banco no furo 4") */
  note?: string;
};

export type RoutineItem = {
  id: string;
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  /** true = faz bi-set com o exercício seguinte */
  superset?: boolean;
};

export type Routine = Base & {
  name: string;
  order: number;
  items: RoutineItem[];
};

export type SessionItem = {
  id: string;
  exerciseId: string;
  repMin: number;
  repMax: number;
  restSec: number;
  superset?: boolean;
};

export type SetKind = "normal" | "warmup" | "drop" | "failure";

export type Session = Base & {
  routineId?: string | null;
  name: string;
  startedAt: number;
  endedAt?: number | null;
  items: SessionItem[];
  notes?: string;
};

export type SetLog = Base & {
  sessionId: string;
  itemId: string;
  exerciseId: string;
  idx: number;
  weight: number | null;
  reps: number | null;
  done: boolean;
  doneAt?: number | null;
  kind?: SetKind;
  /** repetições na reserva (quantas ainda sairiam) */
  rir?: number | null;
};

// Tabelas das próximas fases já declaradas pra não precisar migrar depois
export type Goal = Base & {
  title: string;
  kind: "frequency";
  perWeek: number;
  days: number;
  startDate: number;
  active: boolean;
};

export type BodyMetric = Base & {
  date: number;
  weight?: number | null;
  waist?: number | null;
  chest?: number | null;
  arm?: number | null;
  thigh?: number | null;
  bodyFat?: number | null;
};

export type ProgressPhoto = Base & {
  date: number;
  blob: Blob;
  thumb?: Blob;
  width?: number;
  height?: number;
  note?: string;
};

export type Setting = { key: string; value: unknown };

class HexisDB extends Dexie {
  exercises!: EntityTable<Exercise, "id">;
  routines!: EntityTable<Routine, "id">;
  sessions!: EntityTable<Session, "id">;
  sets!: EntityTable<SetLog, "id">;
  goals!: EntityTable<Goal, "id">;
  metrics!: EntityTable<BodyMetric, "id">;
  photos!: EntityTable<ProgressPhoto, "id">;
  settings!: EntityTable<Setting, "key">;

  constructor() {
    super("hexis");
    this.version(1).stores({
      exercises: "id, name, muscle, custom, updatedAt",
      routines: "id, order, updatedAt",
      sessions: "id, routineId, startedAt, endedAt, updatedAt",
      sets: "id, sessionId, exerciseId, [sessionId+itemId], doneAt, updatedAt",
      goals: "id, active, updatedAt",
      metrics: "id, date, updatedAt",
      photos: "id, date, updatedAt",
      settings: "key",
    });
  }
}

export const db = new HexisDB();

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });

export const stamp = () => {
  const now = Date.now();
  return { createdAt: now, updatedAt: now, deletedAt: null };
};

export const alive = <T extends { deletedAt?: number | null }>(x: T) => !x.deletedAt;

// ---------- Configurações ----------
export type Settings = {
  name: string;
  defaultRestSec: number;
  weightStep: number;
  weeklyTarget: number;
  askRir: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  name: "",
  defaultRestSec: 90,
  weightStep: 2.5,
  weeklyTarget: 4,
  askRir: true,
};

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get("prefs");
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) };
}

export async function saveSettings(patch: Partial<Settings>) {
  const current = await getSettings();
  await db.settings.put({ key: "prefs", value: { ...current, ...patch } });
}

/** Série que conta pra volume, recorde e progressão (aquecimento não conta) */
export const counts = (s: { kind?: SetKind }) => s.kind !== "warmup";
