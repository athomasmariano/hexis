import { db, type Equipment, type Exercise, type MuscleGroup } from "./db";

type Row = [string, MuscleGroup, Equipment];

const LIBRARY: Row[] = [
  // Peito
  ["Supino reto", "Peito", "Barra"],
  ["Supino reto com halteres", "Peito", "Halter"],
  ["Supino inclinado", "Peito", "Barra"],
  ["Supino inclinado com halteres", "Peito", "Halter"],
  ["Supino declinado", "Peito", "Barra"],
  ["Supino no Smith", "Peito", "Smith"],
  ["Supino inclinado no Smith", "Peito", "Smith"],
  ["Supino máquina", "Peito", "Máquina"],
  ["Crucifixo com halteres", "Peito", "Halter"],
  ["Crucifixo inclinado", "Peito", "Halter"],
  ["Peck deck (voador)", "Peito", "Máquina"],
  ["Crossover polia alta", "Peito", "Polia"],
  ["Crossover polia baixa", "Peito", "Polia"],
  ["Flexão de braço", "Peito", "Peso corporal"],
  ["Paralelas (peito)", "Peito", "Peso corporal"],
  ["Pullover com halter", "Peito", "Halter"],
  // Costas
  ["Puxada frontal", "Costas", "Polia"],
  ["Puxada pegada neutra", "Costas", "Polia"],
  ["Puxada supinada", "Costas", "Polia"],
  ["Barra fixa", "Costas", "Peso corporal"],
  ["Barra fixa supinada", "Costas", "Peso corporal"],
  ["Remada curvada", "Costas", "Barra"],
  ["Remada curvada supinada", "Costas", "Barra"],
  ["Remada unilateral com halter (serrote)", "Costas", "Halter"],
  ["Remada baixa", "Costas", "Polia"],
  ["Remada cavalinho", "Costas", "Barra"],
  ["Remada máquina", "Costas", "Máquina"],
  ["Remada articulada", "Costas", "Máquina"],
  ["Pulldown com corda", "Costas", "Polia"],
  ["Levantamento terra", "Costas", "Barra"],
  ["Hiperextensão lombar", "Costas", "Peso corporal"],
  ["Encolhimento com barra", "Costas", "Barra"],
  ["Encolhimento com halteres", "Costas", "Halter"],
  // Ombros
  ["Desenvolvimento com barra", "Ombros", "Barra"],
  ["Desenvolvimento com halteres", "Ombros", "Halter"],
  ["Desenvolvimento máquina", "Ombros", "Máquina"],
  ["Desenvolvimento no Smith", "Ombros", "Smith"],
  ["Desenvolvimento Arnold", "Ombros", "Halter"],
  ["Elevação lateral", "Ombros", "Halter"],
  ["Elevação lateral na polia", "Ombros", "Polia"],
  ["Elevação lateral máquina", "Ombros", "Máquina"],
  ["Elevação frontal", "Ombros", "Halter"],
  ["Crucifixo invertido", "Ombros", "Halter"],
  ["Crucifixo invertido máquina", "Ombros", "Máquina"],
  ["Face pull", "Ombros", "Polia"],
  ["Remada alta", "Ombros", "Barra"],
  // Bíceps
  ["Rosca direta", "Bíceps", "Barra"],
  ["Rosca direta barra W", "Bíceps", "Barra"],
  ["Rosca alternada", "Bíceps", "Halter"],
  ["Rosca martelo", "Bíceps", "Halter"],
  ["Rosca concentrada", "Bíceps", "Halter"],
  ["Rosca Scott", "Bíceps", "Barra"],
  ["Rosca Scott máquina", "Bíceps", "Máquina"],
  ["Rosca inclinada", "Bíceps", "Halter"],
  ["Rosca na polia", "Bíceps", "Polia"],
  ["Rosca Bayesian (polia)", "Bíceps", "Polia"],
  // Tríceps
  ["Tríceps na polia (barra)", "Tríceps", "Polia"],
  ["Tríceps corda", "Tríceps", "Polia"],
  ["Tríceps testa", "Tríceps", "Barra"],
  ["Tríceps francês", "Tríceps", "Halter"],
  ["Tríceps francês na polia", "Tríceps", "Polia"],
  ["Tríceps coice", "Tríceps", "Halter"],
  ["Supino fechado", "Tríceps", "Barra"],
  ["Paralelas (tríceps)", "Tríceps", "Peso corporal"],
  ["Mergulho no banco", "Tríceps", "Peso corporal"],
  ["Tríceps máquina", "Tríceps", "Máquina"],
  // Antebraço
  ["Rosca punho", "Antebraço", "Barra"],
  ["Rosca punho inversa", "Antebraço", "Barra"],
  ["Rosca inversa", "Antebraço", "Barra"],
  ["Farmer walk", "Antebraço", "Halter"],
  // Quadríceps
  ["Agachamento livre", "Quadríceps", "Barra"],
  ["Agachamento frontal", "Quadríceps", "Barra"],
  ["Agachamento no Smith", "Quadríceps", "Smith"],
  ["Agachamento hack", "Quadríceps", "Máquina"],
  ["Agachamento búlgaro", "Quadríceps", "Halter"],
  ["Agachamento goblet", "Quadríceps", "Halter"],
  ["Leg press 45°", "Quadríceps", "Máquina"],
  ["Leg press horizontal", "Quadríceps", "Máquina"],
  ["Cadeira extensora", "Quadríceps", "Máquina"],
  ["Afundo", "Quadríceps", "Halter"],
  ["Passada", "Quadríceps", "Halter"],
  ["Pendulum squat", "Quadríceps", "Máquina"],
  // Posterior
  ["Stiff", "Posterior", "Barra"],
  ["Stiff com halteres", "Posterior", "Halter"],
  ["Levantamento terra romeno", "Posterior", "Barra"],
  ["Mesa flexora", "Posterior", "Máquina"],
  ["Cadeira flexora", "Posterior", "Máquina"],
  ["Flexora em pé", "Posterior", "Máquina"],
  ["Good morning", "Posterior", "Barra"],
  ["Nordic curl", "Posterior", "Peso corporal"],
  // Glúteos
  ["Elevação pélvica", "Glúteos", "Barra"],
  ["Elevação pélvica máquina", "Glúteos", "Máquina"],
  ["Cadeira abdutora", "Glúteos", "Máquina"],
  ["Glúteo na polia", "Glúteos", "Polia"],
  ["Glúteo 4 apoios máquina", "Glúteos", "Máquina"],
  ["Kettlebell swing", "Glúteos", "Kettlebell"],
  ["Cadeira adutora", "Glúteos", "Máquina"],
  // Panturrilha
  ["Panturrilha em pé", "Panturrilha", "Máquina"],
  ["Panturrilha sentado", "Panturrilha", "Máquina"],
  ["Panturrilha no leg press", "Panturrilha", "Máquina"],
  ["Panturrilha no Smith", "Panturrilha", "Smith"],
  // Abdômen
  ["Abdominal crunch", "Abdômen", "Peso corporal"],
  ["Abdominal na polia", "Abdômen", "Polia"],
  ["Abdominal máquina", "Abdômen", "Máquina"],
  ["Elevação de pernas", "Abdômen", "Peso corporal"],
  ["Elevação de pernas na barra", "Abdômen", "Peso corporal"],
  ["Prancha", "Abdômen", "Peso corporal"],
  ["Abdominal infra", "Abdômen", "Peso corporal"],
  ["Roda abdominal", "Abdômen", "Outro"],
  ["Pallof press", "Abdômen", "Polia"],
];

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export const LIBRARY_VERSION = 1;

/** Ids fixos pros exercícios da biblioteca: o mesmo exercício tem o mesmo id em qualquer aparelho. */
export async function ensureSeed() {
  const flag = await db.settings.get("seedVersion");
  if ((flag?.value as number) >= LIBRARY_VERSION) return;
  const t = Date.now();
  const rows: Exercise[] = LIBRARY.map(([name, muscle, equipment]) => ({
    id: `lib-${slug(name)}`,
    name,
    muscle,
    equipment,
    custom: false,
    createdAt: t,
    updatedAt: t,
    deletedAt: null,
  }));
  await db.transaction("rw", db.exercises, db.settings, async () => {
    const existing = new Set((await db.exercises.toCollection().primaryKeys()) as string[]);
    await db.exercises.bulkPut(rows.filter((r) => !existing.has(r.id)));
    await db.settings.put({ key: "seedVersion", value: LIBRARY_VERSION });
  });
}

export const MUSCLES: MuscleGroup[] = [
  "Peito",
  "Costas",
  "Ombros",
  "Bíceps",
  "Tríceps",
  "Antebraço",
  "Quadríceps",
  "Posterior",
  "Glúteos",
  "Panturrilha",
  "Abdômen",
];

export const EQUIPMENTS: Equipment[] = [
  "Barra",
  "Halter",
  "Máquina",
  "Polia",
  "Smith",
  "Peso corporal",
  "Kettlebell",
  "Outro",
];
