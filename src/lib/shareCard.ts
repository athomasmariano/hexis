import { db, alive, counts } from "./db";
import { detectPRs } from "./stats";
import { fmtDuration, fmtKg, fmtVolume } from "./format";

/* Gera a imagem do treino (1080×1920, formato de story) num <canvas>, sem servidor. */

const W = 1080;
const H = 1920;
const FONT = '"Plus Jakarta Sans Variable", -apple-system, "SF Pro Display", sans-serif';

export type CardData = {
  name: string;
  date: number;
  duration: number;
  volume: number;
  sets: number;
  rows: { name: string; best: string; pr: boolean; sets: number }[];
  prCount: number;
};

export async function loadCardData(sessionId: string): Promise<CardData | null> {
  const s = await db.sessions.get(sessionId);
  if (!s) return null;
  const sets = (await db.sets.where("sessionId").equals(sessionId).toArray()).filter((x) => alive(x) && x.done && counts(x));
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  const prs = await detectPRs(sessionId);
  const prIds = new Set(prs.map((p) => p.exerciseId));
  const rows = s.items
    .map((it) => {
      const its = sets.filter((x) => x.itemId === it.id);
      if (!its.length) return null;
      const top = its.reduce((a, x) => ((x.weight ?? 0) > (a.weight ?? 0) || ((x.weight ?? 0) === (a.weight ?? 0) && (x.reps ?? 0) > (a.reps ?? 0)) ? x : a), its[0]);
      return {
        name: exercises.get(it.exerciseId)?.name ?? "Exercício",
        best: (top.weight ?? 0) > 0 ? `${fmtKg(top.weight ?? 0)} kg × ${top.reps ?? 0}` : `${top.reps ?? 0} reps`,
        pr: prIds.has(it.exerciseId),
        sets: its.length,
      };
    })
    .filter(Boolean) as CardData["rows"];
  return {
    name: s.name,
    date: s.startedAt,
    duration: (s.endedAt ?? Date.now()) - s.startedAt,
    volume: sets.reduce((a, x) => a + (x.weight ?? 0) * (x.reps ?? 0), 0),
    sets: sets.length,
    rows,
    prCount: prs.length,
  };
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const keep = lines.slice(0, maxLines);
    keep[maxLines - 1] = fitText(ctx, lines.slice(maxLines - 1).join(" "), maxW);
    return keep;
  }
  return lines;
}

export async function renderCard(d: CardData): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(`800 100px ${FONT}`), document.fonts.load(`600 40px ${FONT}`)]);
  } catch {}
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  // fundo
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, "#071534");
  bg.addColorStop(0.55, "#0d2353");
  bg.addColorStop(1, "#163a8f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.95, 80, 0, W * 0.95, 80, 900);
  glow.addColorStop(0, "rgba(90,169,255,0.55)");
  glow.addColorStop(1, "rgba(90,169,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  const glow2 = ctx.createRadialGradient(0, H, 0, 0, H, 900);
  glow2.addColorStop(0, "rgba(47,107,255,0.45)");
  glow2.addColorStop(1, "rgba(47,107,255,0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);
  // grade sutil no topo, sumindo pra baixo
  const gridFade = ctx.createLinearGradient(0, 0, 0, 760);
  gridFade.addColorStop(0, "rgba(255,255,255,0.05)");
  gridFade.addColorStop(1, "rgba(255,255,255,0)");
  ctx.strokeStyle = gridFade;
  ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 760);
    ctx.stroke();
  }
  for (let y = 0; y <= 760; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  const P = 84;
  // marca
  ctx.fillStyle = "#fff";
  rr(ctx, P, 112, 22, 78, 11);
  ctx.fill();
  rr(ctx, P + 52, 112, 22, 78, 11);
  ctx.fill();
  ctx.fillStyle = "#78beff";
  rr(ctx, P + 22, 143, 30, 15, 5);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `800 46px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.fillText("HEXIS", P + 100, 152);
  ctx.textAlign = "right";
  ctx.font = `700 34px ${FONT}`;
  ctx.fillStyle = "rgba(207,226,255,0.8)";
  ctx.fillText(new Date(d.date).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "").toUpperCase(), W - P, 152);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // título
  ctx.fillStyle = "#5aa9ff";
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText("TREINO CONCLUÍDO", P, 360);
  ctx.font = `800 112px ${FONT}`;
  const titleLines = wrap(ctx, d.name, W - P * 2, 2);
  const tg = ctx.createLinearGradient(0, 380, 0, 640);
  tg.addColorStop(0, "#ffffff");
  tg.addColorStop(1, "#cfe2ff");
  ctx.fillStyle = tg;
  titleLines.forEach((l, i) => ctx.fillText(l, P, 488 + i * 122));
  const afterTitle = 488 + (titleLines.length - 1) * 122;

  // números
  const statY = afterTitle + 90;
  const gap = 24;
  const bw = (W - P * 2 - gap * 2) / 3;
  const stats: [string, string][] = [
    ["VOLUME", fmtVolume(d.volume)],
    ["DURAÇÃO", fmtDuration(d.duration)],
    ["SÉRIES", String(d.sets)],
  ];
  stats.forEach(([label, value], i) => {
    const x = P + i * (bw + gap);
    if (i === 0) {
      const g = ctx.createLinearGradient(x, statY, x + bw, statY + 210);
      g.addColorStop(0, "#3d7bff");
      g.addColorStop(1, "#1d4fd8");
      ctx.fillStyle = g;
    } else ctx.fillStyle = "rgba(255,255,255,0.08)";
    rr(ctx, x, statY, bw, 210, 40);
    ctx.fill();
    if (i) {
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = i === 0 ? "rgba(255,255,255,0.8)" : "rgba(207,226,255,0.6)";
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(label, x + 34, statY + 66);
    ctx.fillStyle = "#fff";
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(fitText(ctx, value, bw - 60), x + 34, statY + 160);
  });

  // recordes
  let y = statY + 290;
  if (d.prCount > 0) {
    const label = d.prCount === 1 ? "1 RECORDE BATIDO" : `${d.prCount} RECORDES BATIDOS`;
    ctx.font = `800 30px ${FONT}`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = "rgba(90,169,255,0.18)";
    rr(ctx, P, y - 50, tw + 100, 72, 36);
    ctx.fill();
    ctx.strokeStyle = "rgba(90,169,255,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#5aa9ff";
    ctx.beginPath();
    ctx.arc(P + 40, y - 14, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(label, P + 66, y - 3);
    y += 70;
  }

  // exercícios
  const rows = d.rows.slice(0, 6);
  const rowH = 112;
  const boxH = rows.length * rowH + (d.rows.length > 6 ? 70 : 0) + 30;
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  rr(ctx, P, y, W - P * 2, boxH, 44);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 2;
  ctx.stroke();
  rows.forEach((r, i) => {
    const ry = y + 15 + i * rowH;
    if (i) {
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.moveTo(P + 40, ry);
      ctx.lineTo(W - P - 40, ry);
      ctx.stroke();
    }
    ctx.textAlign = "right";
    ctx.font = `800 40px ${FONT}`;
    ctx.fillStyle = r.pr ? "#5aa9ff" : "#fff";
    ctx.fillText(r.best, W - P - 40, ry + 68);
    const bestW = ctx.measureText(r.best).width;
    ctx.textAlign = "left";
    ctx.font = `700 36px ${FONT}`;
    ctx.fillStyle = "#fff";
    const nameMax = W - P * 2 - 80 - bestW - 40 - (r.pr ? 50 : 0);
    ctx.fillText(fitText(ctx, r.name, nameMax), P + 40, ry + 56);
    ctx.font = `600 26px ${FONT}`;
    ctx.fillStyle = "rgba(207,226,255,0.55)";
    ctx.fillText(`${r.sets} ${r.sets === 1 ? "série" : "séries"}${r.pr ? " · recorde" : ""}`, P + 40, ry + 92);
  });
  if (d.rows.length > 6) {
    ctx.font = `700 30px ${FONT}`;
    ctx.fillStyle = "rgba(207,226,255,0.6)";
    ctx.fillText(`+ ${d.rows.length - 6} exercícios`, P + 40, y + 15 + rows.length * rowH + 44);
  }

  // rodapé
  ctx.textAlign = "center";
  ctx.font = `600 30px ${FONT}`;
  ctx.fillStyle = "rgba(207,226,255,0.55)";
  ctx.fillText("ἕξις · aquilo que você se torna pela repetição", W / 2, H - 90);

  return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}

export async function shareImage(blob: Blob, name: string) {
  const file = new File([blob], `hexis-${name.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.png`, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  return "downloaded";
}
