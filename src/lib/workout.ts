import { db, uid, stamp, alive, getSettings, type Routine, type SessionItem, type SetLog, type Session } from "./db";

export async function getActiveSession(): Promise<Session | undefined> {
  const all = await db.sessions.toArray();
  return all.filter((s) => alive(s) && !s.endedAt).sort((a, b) => b.startedAt - a.startedAt)[0];
}

/** Última série concluída de cada posição (1ª série, 2ª série…) do exercício na sessão anterior. */
export async function getPreviousSets(exerciseId: string, excludeSessionId?: string) {
  const sets = (await db.sets.where("exerciseId").equals(exerciseId).toArray()).filter(
    (s) => alive(s) && s.done && s.sessionId !== excludeSessionId,
  );
  if (!sets.length) return [] as SetLog[];
  // sessão mais recente que tem esse exercício
  const bySession = new Map<string, SetLog[]>();
  for (const s of sets) {
    const arr = bySession.get(s.sessionId) ?? [];
    arr.push(s);
    bySession.set(s.sessionId, arr);
  }
  let best: { at: number; list: SetLog[] } | null = null;
  for (const list of bySession.values()) {
    const at = Math.max(...list.map((s) => s.doneAt ?? s.updatedAt));
    if (!best || at > best.at) best = { at, list };
  }
  return best!.list.sort((a, b) => a.idx - b.idx);
}

function blankSet(sessionId: string, item: SessionItem, idx: number): SetLog {
  return {
    id: uid(),
    ...stamp(),
    sessionId,
    itemId: item.id,
    exerciseId: item.exerciseId,
    idx,
    weight: null,
    reps: null,
    done: false,
    doneAt: null,
  };
}

export async function startSession(routine?: Routine | null) {
  const active = await getActiveSession();
  if (active) return active.id;
  const id = uid();
  const items: SessionItem[] = (routine?.items ?? []).map((it) => ({
    id: uid(),
    exerciseId: it.exerciseId,
    repMin: it.repMin,
    repMax: it.repMax,
    restSec: it.restSec,
    superset: it.superset ?? false,
  }));
  const session: Session = {
    id,
    ...stamp(),
    routineId: routine?.id ?? null,
    name: routine?.name ?? "Treino livre",
    startedAt: Date.now(),
    endedAt: null,
    items,
  };
  const sets: SetLog[] = [];
  (routine?.items ?? []).forEach((it, i) => {
    for (let k = 0; k < it.sets; k++) sets.push(blankSet(id, items[i], k));
  });
  await db.transaction("rw", db.sessions, db.sets, async () => {
    await db.sessions.add(session);
    await db.sets.bulkAdd(sets);
  });
  return id;
}

export async function addExerciseToSession(sessionId: string, exerciseId: string) {
  const s = await getSettings();
  const session = await db.sessions.get(sessionId);
  if (!session) return;
  const item: SessionItem = { id: uid(), exerciseId, repMin: 8, repMax: 12, restSec: s.defaultRestSec };
  await db.transaction("rw", db.sessions, db.sets, async () => {
    await db.sessions.update(sessionId, { items: [...session.items, item], updatedAt: Date.now() });
    await db.sets.bulkAdd([0, 1, 2].map((k) => blankSet(sessionId, item, k)));
  });
}

export async function removeItemFromSession(sessionId: string, itemId: string) {
  const session = await db.sessions.get(sessionId);
  if (!session) return;
  const now = Date.now();
  await db.transaction("rw", db.sessions, db.sets, async () => {
    await db.sessions.update(sessionId, { items: session.items.filter((i) => i.id !== itemId), updatedAt: now });
    await db.sets.where("[sessionId+itemId]").equals([sessionId, itemId]).modify({ deletedAt: now, updatedAt: now });
  });
}

export async function addSet(sessionId: string, item: SessionItem) {
  const sets = (await db.sets.where("[sessionId+itemId]").equals([sessionId, item.id]).toArray()).filter(alive);
  const last = sets.sort((a, b) => a.idx - b.idx).at(-1);
  const next = blankSet(sessionId, item, (last?.idx ?? -1) + 1);
  if (last) {
    next.weight = last.weight;
    next.reps = last.reps;
  }
  await db.sets.add(next);
}

export async function removeSet(setId: string) {
  const now = Date.now();
  await db.sets.update(setId, { deletedAt: now, updatedAt: now });
}

export async function updateSet(setId: string, patch: Partial<Pick<SetLog, "weight" | "reps" | "done" | "kind" | "rir">>) {
  const extra: Partial<SetLog> = { updatedAt: Date.now() };
  if (patch.done === true) extra.doneAt = Date.now();
  if (patch.done === false) extra.doneAt = null;
  await db.sets.update(setId, { ...patch, ...extra });
}

export async function finishSession(sessionId: string) {
  const now = Date.now();
  await db.transaction("rw", db.sessions, db.sets, async () => {
    // séries não marcadas como feitas são descartadas
    await db.sets
      .where("sessionId")
      .equals(sessionId)
      .filter((s) => !s.done && !s.deletedAt)
      .modify({ deletedAt: now, updatedAt: now });
    await db.sessions.update(sessionId, { endedAt: now, updatedAt: now });
  });
}

export async function discardSession(sessionId: string) {
  const now = Date.now();
  await db.transaction("rw", db.sessions, db.sets, async () => {
    await db.sets.where("sessionId").equals(sessionId).modify({ deletedAt: now, updatedAt: now });
    await db.sessions.update(sessionId, { deletedAt: now, updatedAt: now });
  });
}

export function sessionStats(sets: SetLog[]) {
  const done = sets.filter((s) => s.done && alive(s) && s.kind !== "warmup");
  const volume = done.reduce((acc, s) => acc + (s.weight ?? 0) * (s.reps ?? 0), 0);
  return { sets: done.length, volume };
}

/** Sugere a próxima ficha: a que vem depois da última feita, em ordem. */
export async function nextRoutine() {
  const routines = (await db.routines.orderBy("order").toArray()).filter(alive);
  if (!routines.length) return null;
  const finished = (await db.sessions.toArray())
    .filter((s) => alive(s) && s.endedAt && s.routineId)
    .sort((a, b) => b.startedAt - a.startedAt);
  const last = finished[0];
  if (!last) return routines[0];
  const i = routines.findIndex((r) => r.id === last.routineId);
  return routines[(i + 1) % routines.length] ?? routines[0];
}

export async function toggleSuperset(sessionId: string, itemId: string) {
  const session = await db.sessions.get(sessionId);
  if (!session) return;
  await db.sessions.update(sessionId, {
    items: session.items.map((it) => (it.id === itemId ? { ...it, superset: !it.superset } : it)),
    updatedAt: Date.now(),
  });
}

export async function saveExerciseNote(exerciseId: string, note: string) {
  await db.exercises.update(exerciseId, { note: note.trim() || undefined, updatedAt: Date.now() });
}

/** Grupos de bi-set: [[item], [item, item], …] na ordem da sessão */
export function groupItems<T extends { superset?: boolean }>(items: T[]): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  items.forEach((it, i) => {
    cur.push(it);
    if (!it.superset || i === items.length - 1) {
      out.push(cur);
      cur = [];
    }
  });
  return out;
}
