import { db } from "./db";

const TABLES = ["exercises", "routines", "sessions", "sets", "goals", "metrics", "settings"] as const;

export async function exportBackup() {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  const payload = { app: "hexis", version: 1, exportedAt: new Date().toISOString(), data };
  const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
  const name = `hexis-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([blob], name, { type: "application/json" });

  // No iPhone o jeito mais natural é a folha de compartilhar (salvar em Arquivos, mandar pro iCloud etc.)
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: "Backup do Hexis" });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function importBackup(file: File) {
  const json = JSON.parse(await file.text());
  if (json?.app !== "hexis" || !json.data) throw new Error("Esse arquivo não é um backup do Hexis.");
  await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = json.data[t];
      if (Array.isArray(rows)) await db.table(t).bulkPut(rows);
    }
  });
}
