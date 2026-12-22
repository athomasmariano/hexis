"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";

/* Gráficos do Hexis: SVG feito à mão, uma série só (azul royal),
   grade discreta, rótulo só no ponto que importa e toque pra ver o valor. */

const ROYAL = "var(--color-blue)";
const ROYAL_SOFT = "var(--color-bar-soft)";
const NAVY = "var(--color-ink)";
const GRID = "var(--color-line)";
const AXIS_TEXT = "var(--color-muted)";
const INK = "var(--color-ink)";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return;
    setW(ref.current.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceStep(range: number, ticks: number) {
  const raw = range / Math.max(1, ticks);
  const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}

const compact = (v: number) =>
  v >= 10000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}k` : v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k` : v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function Tooltip({ x, y, width, title, value, caption }: { x: number; y: number; width: number; title: string; value: string; caption?: string }) {
  const W = 150;
  const left = Math.min(Math.max(x - W / 2, 0), width - W);
  return (
    <div
      className="animate-fade pointer-events-none absolute z-10 rounded-[14px] bg-ink px-3 py-2 text-bg shadow-float"
      style={{ left, top: Math.max(0, y - 70), width: W }}
    >
      <p className="truncate text-[11.5px] font-medium opacity-70">{title}</p>
      <p className="t-num text-[20px] leading-tight">{value}</p>
      {caption && <p className="truncate text-[11.5px] opacity-70">{caption}</p>}
    </div>
  );
}

/* ---------------- Barras ---------------- */
export type BarDatum = { key: string; label: string; value: number; title: string; caption?: string };

export function BarChart({ data, format, height = 190, emptyText = "Sem dados ainda" }: { data: BarDatum[]; format: (v: number) => string; height?: number; emptyText?: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [data]);
  useEffect(() => {
    if (sel === null) return;
    const t = setTimeout(() => setSel(null), 4000);
    return () => clearTimeout(t);
  }, [sel]);

  const max = Math.max(0, ...data.map((d) => d.value));
  const padL = 34;
  const padR = 6;
  const padT = 26;
  const padB = 24;
  const innerW = Math.max(0, width - padL - padR);
  const innerH = height - padT - padB;
  const step = niceStep(max || 1, 2);
  const top = Math.max(step * 2, Math.ceil((max || 1) / step) * step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const slot = innerW / Math.max(1, data.length);
  const bw = Math.min(26, slot * 0.6);
  const y = (v: number) => padT + innerH - (v / top) * innerH;
  const last = data.length - 1;

  return (
    <div ref={ref} className="relative select-none" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Gráfico de barras">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} style={{ stroke: GRID }} strokeWidth={1} strokeDasharray={t === 0 ? undefined : "2 4"} />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={12} className="t-num" style={{ fill: AXIS_TEXT }}>
                {compact(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = padL + slot * i + slot / 2;
            const h = Math.max(0, (d.value / top) * innerH);
            const x0 = cx - bw / 2;
            const y0 = padT + innerH - h;
            const r = Math.min(6, h, bw / 2);
            const fill = sel === i ? NAVY : i === last ? ROYAL : ROYAL_SOFT;
            return (
              <g key={d.key}>
                {h > 0 && (
                  <path
                    d={`M${x0},${padT + innerH} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${padT + innerH} Z`}
                    style={{ fill, transition: "fill .2s" }}
                  />
                )}
                <text x={cx} y={height - 6} textAnchor="middle" fontSize={11} fontWeight={i === last ? 700 : 500} style={{ fill: i === last ? INK : AXIS_TEXT }}>
                  {d.label}
                </text>
                {i === last && sel === null && d.value > 0 && (
                  <text x={cx} y={y0 - 8} textAnchor="middle" fontSize={15} style={{ fill: INK }} className="t-num">
                    {format(d.value)}
                  </text>
                )}
                {/* área de toque maior que a barra */}
                <rect x={padL + slot * i} y={padT} width={slot} height={innerH + padB} fill="transparent" onClick={() => setSel(sel === i ? null : i)} />
              </g>
            );
          })}
        </svg>
      )}
      {max === 0 && width > 0 && <p className="absolute inset-x-0 top-[38%] text-center text-[14px] font-medium text-muted">{emptyText}</p>}
      {sel !== null && data[sel] && (
        <Tooltip
          x={padL + slot * sel + slot / 2}
          y={y(data[sel].value)}
          width={width}
          title={data[sel].title}
          value={format(data[sel].value)}
          caption={data[sel].caption}
        />
      )}
    </div>
  );
}

/* ---------------- Linha ---------------- */
export type LinePoint = { key: string; y: number; title: string; caption?: string; axis: string };

export function LineChart({ points, format, height = 210 }: { points: LinePoint[]; format: (v: number) => string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [points]);
  useEffect(() => {
    if (sel === null) return;
    const t = setTimeout(() => setSel(null), 4000);
    return () => clearTimeout(t);
  }, [sel]);

  const padL = 38;
  const padR = 14;
  const padT = 30;
  const padB = 24;
  const innerW = Math.max(0, width - padL - padR);
  const innerH = height - padT - padB;
  const ys = points.map((p) => p.y);
  const lo = Math.min(...ys, Infinity);
  const hi = Math.max(...ys, -Infinity);
  const span = hi - lo || Math.max(1, hi * 0.2);
  const step = niceStep(span * 1.2, 3);
  const min = Math.max(0, Math.floor((lo - span * 0.15) / step) * step);
  const max = Math.ceil((hi + span * 0.15) / step) * step || step;
  const ticks: number[] = [];
  for (let t = min; t <= max + 1e-9; t += step) ticks.push(t);
  const x = (i: number) => (points.length === 1 ? padL + innerW / 2 : padL + (i / (points.length - 1)) * innerW);
  const y = (v: number) => padT + innerH - ((v - min) / (max - min || 1)) * innerH;

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.y)}`).join(" ");
  const area = points.length > 1 ? `${line} L${x(points.length - 1)},${padT + innerH} L${x(0)},${padT + innerH} Z` : "";
  const last = points.length - 1;

  const pick = (e: PointerEvent<SVGRectElement>) => {
    const r = (e.currentTarget as SVGRectElement).getBoundingClientRect();
    const px = e.clientX - r.left + padL;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setSel(best);
  };

  if (!points.length) return null;

  return (
    <div ref={ref} className="relative touch-pan-y select-none" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Gráfico de linha">
          <defs>
            <linearGradient id="lc-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: ROYAL, stopOpacity: 0.18 }} />
              <stop offset="1" style={{ stopColor: ROYAL, stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} style={{ stroke: GRID }} strokeWidth={1} strokeDasharray={t === 0 ? undefined : "2 4"} />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={12} className="t-num" style={{ fill: AXIS_TEXT }}>
                {compact(t)}
              </text>
            </g>
          ))}
          {area && <path d={area} fill="url(#lc-area)" />}
          {points.length > 1 && <path d={line} fill="none" style={{ stroke: ROYAL }} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />}
          {sel !== null && <line x1={x(sel)} x2={x(sel)} y1={padT - 4} y2={padT + innerH} style={{ stroke: NAVY }} strokeOpacity={0.25} strokeWidth={1} />}
          {points.map((p, i) => (
            <circle
              key={p.key}
              cx={x(i)}
              cy={y(p.y)}
              r={i === sel ? 6 : i === last ? 5.5 : 3}
              style={{ fill: i === sel ? NAVY : ROYAL, stroke: "var(--color-card)", transition: "r .15s" }}
              strokeWidth={i === last || i === sel ? 2.5 : 1.5}
            />
          ))}
          {sel === null && (
            <text x={Math.min(x(last), width - padR - 2)} y={y(points[last].y) - 13} textAnchor={points.length === 1 ? "middle" : "end"} fontSize={16} className="t-num" style={{ fill: INK }}>
              {format(points[last].y)}
            </text>
          )}
          <text x={x(0)} y={height - 6} textAnchor={points.length === 1 ? "middle" : "start"} fontSize={11} fontWeight={500} style={{ fill: AXIS_TEXT }}>
            {points[0].axis}
          </text>
          {points.length > 1 && (
            <text x={x(last)} y={height - 6} textAnchor="end" fontSize={11} fontWeight={700} style={{ fill: INK }}>
              {points[last].axis}
            </text>
          )}
          <rect
            x={padL}
            y={0}
            width={innerW}
            height={height}
            fill="transparent"
            onPointerDown={pick}
            onPointerMove={(e) => e.buttons && pick(e)}
          />
        </svg>
      )}
      {sel !== null && points[sel] && (
        <Tooltip x={x(sel)} y={y(points[sel].y)} width={width} title={points[sel].title} value={format(points[sel].y)} caption={points[sel].caption} />
      )}
    </div>
  );
}
