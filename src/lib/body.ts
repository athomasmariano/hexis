import { db, uid, stamp, alive, type BodyMetric } from "./db";

export const METRIC_FIELDS = [
  { key: "weight", label: "Peso", unit: "kg", step: "0.1" },
  { key: "bodyFat", label: "Gordura", unit: "%", step: "0.1" },
  { key: "waist", label: "Cintura", unit: "cm", step: "0.5" },
  { key: "chest", label: "Peito", unit: "cm", step: "0.5" },
  { key: "arm", label: "Braço", unit: "cm", step: "0.5" },
  { key: "thigh", label: "Coxa", unit: "cm", step: "0.5" },
] as const;

export type MetricKey = (typeof METRIC_FIELDS)[number]["key"];

export async function loadMetrics() {
  return (await db.metrics.toArray()).filter(alive).sort((a, b) => a.date - b.date);
}

export async function addMetric(values: Partial<Record<MetricKey, number | null>>) {
  const row: BodyMetric = { id: uid(), ...stamp(), date: Date.now(), ...values };
  await db.metrics.add(row);
}

export async function deleteMetric(id: string) {
  const now = Date.now();
  await db.metrics.update(id, { deletedAt: now, updatedAt: now });
}

/** Valor mais recente de cada medida + a primeira, pra mostrar a variação */
export function latestOf(rows: BodyMetric[], key: MetricKey) {
  const withVal = rows.filter((r) => r[key] != null);
  if (!withVal.length) return null;
  const last = withVal[withVal.length - 1];
  const first = withVal[0];
  return { value: last[key] as number, date: last.date, delta: withVal.length > 1 ? (last[key] as number) - (first[key] as number) : null, count: withVal.length };
}

// ---------- Fotos ----------
async function loadImage(file: Blob): Promise<HTMLImageElement | ImageBitmap> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    } catch {}
  }
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

async function resize(src: HTMLImageElement | ImageBitmap, max: number, quality: number) {
  const w0 = src.width;
  const h0 = src.height;
  const k = Math.min(1, max / Math.max(w0, h0));
  const w = Math.round(w0 * k);
  const h = Math.round(h0 * k);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, w, h);
  const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), "image/jpeg", quality));
  return { blob, w, h };
}

/** Comprime a foto (máx. 1600 px) e gera uma miniatura, pra não pesar no aparelho */
export async function addPhoto(file: File) {
  const img = await loadImage(file);
  const full = await resize(img, 1600, 0.82);
  const thumb = await resize(img, 420, 0.75);
  await db.photos.add({
    id: uid(),
    ...stamp(),
    date: file.lastModified && file.lastModified <= Date.now() ? file.lastModified : Date.now(),
    blob: full.blob,
    thumb: thumb.blob,
    width: full.w,
    height: full.h,
  });
}

export async function loadPhotos() {
  return (await db.photos.toArray()).filter(alive).sort((a, b) => b.date - a.date);
}

export async function deletePhoto(id: string) {
  const now = Date.now();
  // a imagem é apagada de verdade (é pesada); o registro fica marcado pra sincronização futura
  await db.photos.update(id, { deletedAt: now, updatedAt: now, blob: new Blob(), thumb: new Blob() });
}
