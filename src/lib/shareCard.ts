import { db, alive, counts } from "./db";
import { detectPRs, loadFinished } from "./stats";
import { dailyLedger, todayIndex, type LedgerDay } from "./ledger";
import { fmtDuration, fmtKg, fmtVolume } from "./format";

/* Gera a imagem do treino (1080×1920, formato de story) num <canvas>, sem servidor. */

const W = 1080;
const H = 1920;
const FONT = '"Archivo Variable", -apple-system, "SF Pro Display", sans-serif';
// larguras do Archivo pelo atalho de fonte do canvas: títulos largos, números condensados
const WIDE = "semi-expanded";
const NARROW = "semi-condensed";

export type CardData = {
  name: string;
  date: number;
  duration: number;
  volume: number;
  sets: number;
  rows: { name: string; best: string; pr: boolean; sets: number }[];
  prCount: number;
  ledger: LedgerDay[];
  today: number;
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
  const all = await loadFinished();
  // a linha mostra o histórico até o dia deste treino (útil ao compartilhar um treino antigo)
  const ledger = dailyLedger({ ...all, sessions: all.sessions.filter((x) => x.startedAt <= s.startedAt) }, 9, s.startedAt);
  return {
    ledger,
    today: todayIndex(ledger, s.startedAt),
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
    await Promise.all([
      document.fonts.load(`800 ${WIDE} 100px ${FONT}`),
      document.fonts.load(`650 ${NARROW} 100px ${FONT}`),
      document.fonts.load(`500 40px ${FONT}`),
    ]);
  } catch {}
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const ICE = "rgba(214,226,255,0.72)";
  const DIM = "rgba(214,226,255,0.45)";
  const HAIR = "rgba(255,255,255,0.1)";

  // fundo: tinta quase preta com a luz de cobalto vindo de cima
  ctx.fillStyle = "#070c1c";
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, -260, 0, W / 2, -260, 1500);
  glow.addColorStop(0, "rgba(60,100,255,0.42)");
  glow.addColorStop(0.55, "rgba(40,70,200,0.10)");
  glow.addColorStop(1, "rgba(40,70,200,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const P = 96;
  ctx.textBaseline = "alphabetic";

  // marca: duas anilhas e a barra
  ctx.fillStyle = "#fff";
  rr(ctx, P, 118, 20, 64, 10);
  ctx.fill();
  rr(ctx, P + 44, 118, 20, 64, 10);
  ctx.fill();
  ctx.fillStyle = "#8fb0ff";
  rr(ctx, P + 20, 143, 24, 14, 4);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `800 ${WIDE} 40px ${FONT}`;
  ctx.fillText("Hexis", P + 92, 165);
  ctx.textAlign = "right";
  ctx.font = `500 34px ${FONT}`;
  ctx.fillStyle = ICE;
  const dateTxt = new Date(d.date).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" }).replace(/\./g, "").replace("-feira", "");
  ctx.fillText(dateTxt.charAt(0).toUpperCase() + dateTxt.slice(1), W - P, 163);
  ctx.textAlign = "left";

  // título
  ctx.font = `500 40px ${FONT}`;
  ctx.fillStyle = ICE;
  ctx.fillText("Treino concluído", P, 372);
  ctx.font = `800 ${WIDE} 116px ${FONT}`;
  let titleLines = wrap(ctx, d.name, W - P * 2, 2);
  const twoLines = titleLines.length > 1;
  if (twoLines) {
    ctx.font = `800 ${WIDE} 100px ${FONT}`;
    titleLines = wrap(ctx, d.name, W - P * 2, 2);
  }
  const lh = twoLines ? 104 : 118;
  ctx.fillStyle = "#fff";
  titleLines.forEach((l, i) => ctx.fillText(l, P, 486 + i * lh));
  let y = 486 + (titleLines.length - 1) * lh;

  // número herói: volume
  const vol = d.volume >= 1000 ? (d.volume / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : fmtKg(d.volume);
  const unit = d.volume >= 1000 ? "t" : "kg";
  const heroSize = twoLines ? 220 : 280;
  y += twoLines ? 236 : 290;
  ctx.font = `650 ${NARROW} ${heroSize}px ${FONT}`;
  ctx.fillStyle = "#fff";
  ctx.fillText(vol, P - 8, y);
  const vw = ctx.measureText(vol).width;
  ctx.font = `600 64px ${FONT}`;
  ctx.fillStyle = ICE;
  ctx.fillText(unit, P + vw + 10, y);
  ctx.font = `500 38px ${FONT}`;
  ctx.fillText("levantados", P, y + (twoLines ? 78 : 92));

  // números de apoio, separados por linhas finas
  y += twoLines ? 140 : 170;
  ctx.fillStyle = HAIR;
  ctx.fillRect(P, y, W - P * 2, 2);
  const dur = fmtDuration(d.duration);
  const durMin = dur.endsWith(" min");
  const stats: [string, string][] = [
    [durMin ? dur.replace(" min", "") : dur, durMin ? "min de treino" : "de treino"],
    [String(d.sets), d.sets === 1 ? "série" : "séries"],
    [String(d.rows.length), d.rows.length === 1 ? "exercício" : "exercícios"],
  ];
  const colW = (W - P * 2) / 3;
  stats.forEach(([v, l], i) => {
    const x = P + i * colW + (i ? 40 : 0);
    if (i) {
      ctx.fillStyle = HAIR;
      ctx.fillRect(P + i * colW, y + 40, 2, 130);
    }
    ctx.font = `650 ${NARROW} 92px ${FONT}`;
    ctx.fillStyle = "#fff";
    ctx.fillText(fitText(ctx, v, colW - 50), x, y + 128);
    ctx.font = `500 34px ${FONT}`;
    ctx.fillStyle = ICE;
    ctx.fillText(l, x, y + 178);
  });
  y += 214;
  ctx.fillStyle = HAIR;
  ctx.fillRect(P, y, W - P * 2, 2);

  // exercícios: cabem quantos houver espaço até a linha
  const LY = H - 330;
  const rowH = 84;
  y += 30;
  const room = LY - 70 - y;
  let fit = Math.max(1, Math.floor(room / rowH));
  if (d.rows.length > fit) fit = Math.max(1, Math.floor((room - 50) / rowH));
  const rows = d.rows.slice(0, Math.min(6, fit));
  rows.forEach((r, i) => {
    const ry = y + i * rowH + 58;
    ctx.textAlign = "right";
    ctx.font = `650 ${NARROW} 50px ${FONT}`;
    ctx.fillStyle = r.pr ? "#8fb0ff" : "#fff";
    ctx.fillText(r.best, W - P, ry);
    const bw = ctx.measureText(r.best).width;
    ctx.textAlign = "left";
    let nx = P;
    if (r.pr) {
      ctx.fillStyle = "#4a78ff";
      rr(ctx, P, ry - 36, 142, 46, 23);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `700 26px ${FONT}`;
      ctx.fillText("Recorde", P + 22, ry - 5);
      nx = P + 160;
    }
    ctx.font = `600 38px ${FONT}`;
    ctx.fillStyle = "#fff";
    ctx.fillText(fitText(ctx, r.name, W - P - bw - 40 - nx), nx, ry);
  });
  y += rows.length * rowH;
  if (d.rows.length > rows.length) {
    ctx.font = `500 32px ${FONT}`;
    ctx.fillStyle = DIM;
    ctx.fillText(`e mais ${d.rows.length - rows.length} exercícios`, P, y + 50);
  }

  // a linha: 8 semanas de marcas + a semana atual
  const LH = 120;
  drawLedger(ctx, d.ledger, d.today, P, LY, W - P * 2, LH);
  ctx.font = `500 30px ${FONT}`;
  ctx.fillStyle = DIM;
  ctx.fillText("Últimas 8 semanas", P, LY + LH + 52);
  if (d.prCount > 0) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#8fb0ff";
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(d.prCount === 1 ? "1 recorde hoje" : `${d.prCount} recordes hoje`, W - P - 330, LY + LH + 52);
    ctx.textAlign = "left";
  }

  // rodapé
  ctx.textAlign = "center";
  ctx.font = `500 28px ${FONT}`;
  ctx.fillStyle = DIM;
  ctx.fillText("ἕξις: aquilo que você se torna pela repetição", W / 2, H - 74);

  return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}

/** A mesma linha da tela Hoje, desenhada no canvas */
function drawLedger(ctx: CanvasRenderingContext2D, days: LedgerDay[], today: number, x: number, y: number, w: number, h: number) {
  if (!days.length) return;
  const max = Math.max(12, ...days.map((d) => d.sets));
  const hv = (d: LedgerDay) => (d.sets > 0 ? 0.34 + 0.66 * Math.min(1, d.sets / max) : 0);
  const capW = 26;
  const capGap = 12;
  const weekW = 7 * capW + 6 * capGap;
  const pastW = w - weekW - 36;
  const past = days.slice(0, -7);
  const weeks = past.length / 7;
  const tick = 4;
  const inner = 4;
  const groupW = 7 * tick + 6 * inner;
  const groupGap = (pastW - weeks * groupW) / Math.max(1, weeks - 1);
  past.forEach((d, i) => {
    const wi = Math.floor(i / 7);
    const di = i % 7;
    const tx = x + wi * (groupW + groupGap) + di * (tick + inner);
    const v = hv(d);
    if (v) {
      ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * ((wi + 1) / weeks)})`;
      rr(ctx, tx, y + h - v * h, tick, v * h, 2);
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      rr(ctx, tx, y + h - 6, tick, 6, 2);
    }
    ctx.fill();
  });
  const wx = x + w - weekW;
  const LETTERS = ["S", "T", "Q", "Q", "S", "S", "D"];
  days.slice(-7).forEach((d, i) => {
    const idx = days.length - 7 + i;
    const cx = wx + i * (capW + capGap);
    const future = idx > today;
    if (!future) {
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      rr(ctx, cx, y, capW, h, capW / 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 2;
      rr(ctx, cx + 1, y + 1, capW - 2, h - 2, capW / 2 - 1);
      ctx.stroke();
    }
    if (idx === today) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 3;
      rr(ctx, cx + 1.5, y + 1.5, capW - 3, h - 3, capW / 2 - 1.5);
      ctx.stroke();
    }
    const v = hv(d);
    if (v) {
      const fh = Math.max(v, 0.42) * h;
      ctx.fillStyle = "#fff";
      rr(ctx, cx, y + h - fh, capW, fh, capW / 2);
      ctx.fill();
    }
    ctx.font = `600 24px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = idx === today ? "#fff" : "rgba(214,226,255,0.45)";
    ctx.fillText(LETTERS[i], cx + capW / 2, y + h + 52);
    ctx.textAlign = "left";
  });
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
