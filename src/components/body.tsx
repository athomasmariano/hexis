"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import type { BodyMetric, ProgressPhoto } from "@/lib/db";
import { METRIC_FIELDS, addMetric, addPhoto, deleteMetric, deletePhoto, latestOf, loadMetrics, loadPhotos, type MetricKey } from "@/lib/body";
import { parseNum } from "@/lib/format";
import { LineChart } from "./charts";
import { Button, Card, Chip, Empty, SectionTitle, Sheet } from "./ui";
import { IconPlus, IconTrash, IconX } from "./icons";

const fmtNum = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const shortDate = (t: number) => new Date(t).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");

export function BodyTab() {
  const metrics = useLiveQuery(() => loadMetrics(), []);
  const photos = useLiveQuery(() => loadPhotos(), []);
  const [sheet, setSheet] = useState(false);
  const [chartKey, setChartKey] = useState<MetricKey>("weight");

  const available = useMemo(() => METRIC_FIELDS.filter((f) => (metrics ?? []).some((m) => m[f.key] != null)), [metrics]);
  const activeKey = available.some((f) => f.key === chartKey) ? chartKey : available[0]?.key;
  const field = METRIC_FIELDS.find((f) => f.key === activeKey);
  const points = useMemo(
    () =>
      (metrics ?? [])
        .filter((m) => activeKey && m[activeKey] != null)
        .map((m) => ({
          key: m.id,
          y: m[activeKey!] as number,
          axis: shortDate(m.date),
          title: new Date(m.date).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, ""),
        })),
    [metrics, activeKey],
  );

  if (!metrics || !photos) return null;
  const weight = latestOf(metrics, "weight");

  return (
    <div className="space-y-6">
      {/* Peso em destaque */}
      <section className="animate-rise">
        <div className="grad-hero relative overflow-hidden rounded-[26px] p-5 text-white shadow-float">
          <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-sky/25 blur-2xl" />
          <div className="relative flex items-end justify-between gap-3">
            <div>
              <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ice/75">Peso atual</p>
              <p className="tabular mt-1 font-display text-[44px] leading-none font-extrabold tracking-[-0.035em]">
                {weight ? fmtNum(weight.value) : "—"}
                <span className="ml-1 text-[18px] font-bold text-ice/70">kg</span>
              </p>
              <p className="mt-2 text-[13.5px] text-ice/75">
                {weight
                  ? weight.delta != null
                    ? `${weight.delta > 0 ? "+" : ""}${fmtNum(weight.delta)} kg desde o primeiro registro`
                    : `Registrado em ${shortDate(weight.date)}`
                  : "Registre seu peso pra acompanhar"}
              </p>
            </div>
            <Button variant="white" size="md" className="shrink-0 !rounded-full" onClick={() => setSheet(true)}>
              <IconPlus size={17} strokeWidth={2.5} /> Registrar
            </Button>
          </div>
        </div>
      </section>

      {/* Medidas */}
      <section className="animate-rise" style={{ animationDelay: "50ms" }}>
        <SectionTitle>Medidas</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          {METRIC_FIELDS.filter((f) => f.key !== "weight").map((f) => {
            const l = latestOf(metrics, f.key);
            return (
              <Card key={f.key} className="px-3 py-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">{f.label}</p>
                <p className="tabular mt-0.5 font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em]">
                  {l ? fmtNum(l.value) : "—"}
                  {l && <span className="ml-0.5 text-[12px] font-bold text-muted">{f.unit}</span>}
                </p>
                <p className="tabular text-[11.5px] font-semibold text-muted">
                  {l?.delta != null ? `${l.delta > 0 ? "+" : ""}${fmtNum(l.delta)} ${f.unit}` : l ? shortDate(l.date) : "sem registro"}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Gráfico */}
      {available.length > 0 && field && (
        <section className="animate-rise" style={{ animationDelay: "90ms" }}>
          <SectionTitle>Evolução</SectionTitle>
          <Card className="p-4">
            <div className="no-scrollbar -mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
              {available.map((f) => (
                <Chip key={f.key} active={f.key === activeKey} onClick={() => setChartKey(f.key)}>
                  {f.label}
                </Chip>
              ))}
            </div>
            {points.length > 1 ? (
              <LineChart points={points} format={(v) => `${fmtNum(v)} ${field.unit}`} height={190} />
            ) : (
              <p className="py-8 text-center text-[14px] font-medium text-muted">Registre mais de uma vez pra ver a linha de evolução.</p>
            )}
          </Card>
        </section>
      )}

      {/* Fotos */}
      <PhotosSection photos={photos} />

      {/* Registros */}
      {metrics.length > 0 && (
        <section className="animate-rise">
          <SectionTitle>Registros</SectionTitle>
          <Card className="overflow-hidden">
            {[...metrics].reverse().map((m, i) => (
              <MetricRow key={m.id} m={m} first={i === 0} />
            ))}
          </Card>
        </section>
      )}

      <MetricSheet open={sheet} onClose={() => setSheet(false)} last={metrics[metrics.length - 1]} />
    </div>
  );
}

function MetricRow({ m, first }: { m: BodyMetric; first: boolean }) {
  const parts = METRIC_FIELDS.filter((f) => m[f.key] != null).map((f) => `${f.label} ${fmtNum(m[f.key] as number)}${f.unit === "%" ? "%" : ` ${f.unit}`}`);
  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${first ? "" : "border-t border-line"}`}>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-bold">{new Date(m.date).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}</p>
        <p className="text-[13px] leading-snug text-muted">{parts.join(" · ")}</p>
      </div>
      <button
        onClick={() => confirm("Apagar este registro?") && deleteMetric(m.id)}
        className="press grid h-8 w-8 shrink-0 place-items-center rounded-full bg-soft text-muted"
        aria-label="Apagar registro"
      >
        <IconTrash size={15} />
      </button>
    </div>
  );
}

function MetricSheet({ open, onClose, last }: { open: boolean; onClose: () => void; last?: BodyMetric }) {
  const [vals, setVals] = useState<Record<string, string>>({});
  useEffect(() => {
    if (open) setVals({});
  }, [open]);
  const any = Object.values(vals).some((v) => parseNum(v) != null);

  const save = async () => {
    const out: Partial<Record<MetricKey, number | null>> = {};
    for (const f of METRIC_FIELDS) {
      const n = parseNum(vals[f.key] ?? "");
      if (n != null && n > 0) out[f.key] = n;
    }
    await addMetric(out);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Registrar medidas" subtitle="Preencha só o que quiser. Os campos cinza mostram o último valor.">
      <div className="px-5 pb-3">
        <Card className="overflow-hidden">
          {METRIC_FIELDS.map((f, i) => (
            <label key={f.key} className={`flex items-center gap-3 px-4 py-2.5 ${i ? "border-t border-line" : ""}`}>
              <span className="flex-1 text-[15.5px] font-semibold">{f.label}</span>
              <input
                inputMode="decimal"
                value={vals[f.key] ?? ""}
                onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.value }))}
                placeholder={last?.[f.key] != null ? fmtNum(last[f.key] as number) : "—"}
                className="tabular h-11 w-24 rounded-[12px] bg-soft px-3 text-right font-display text-[17px] font-bold outline-none placeholder:text-muted/60 focus:ring-2 focus:ring-royal/40"
              />
              <span className="w-7 text-[13px] font-semibold text-muted">{f.unit}</span>
            </label>
          ))}
        </Card>
        <Button className="mt-4 w-full" onClick={save} disabled={!any}>
          Salvar
        </Button>
      </div>
    </Sheet>
  );
}

/* ---------------- Fotos ---------------- */
function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob || !blob.size) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

function Thumb({ photo, onClick, selected, index }: { photo: ProgressPhoto; onClick: () => void; selected?: boolean; index?: number }) {
  const url = useObjectUrl(photo.thumb ?? photo.blob);
  return (
    <button onClick={onClick} className={`press relative aspect-[3/4] overflow-hidden rounded-[16px] bg-soft ${selected ? "ring-[3px] ring-royal ring-offset-2 ring-offset-bg" : ""}`}>
      {url && <img src={url} alt="" className="h-full w-full object-cover" />}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-2 pt-6 pb-1.5 text-left text-[11.5px] font-bold text-white">
        {shortDate(photo.date)}
      </span>
      {selected && index != null && (
        <span className="grad-royal absolute top-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-full font-display text-[12px] font-extrabold text-white shadow-glow">{index + 1}</span>
      )}
    </button>
  );
}

function PhotosSection({ photos }: { photos: ProgressPhoto[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState<ProgressPhoto | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [compare, setCompare] = useState<[ProgressPhoto, ProgressPhoto] | null>(null);

  const onPick = (p: ProgressPhoto) => {
    if (!compareMode) return setViewer(p);
    setPicked((list) => {
      const next = list.includes(p.id) ? list.filter((x) => x !== p.id) : [...list, p.id].slice(-2);
      if (next.length === 2) {
        const [a, b] = next.map((id) => photos.find((x) => x.id === id)!).sort((x, y) => x.date - y.date);
        setCompare([a, b]);
        setCompareMode(false);
        return [];
      }
      return next;
    });
  };

  return (
    <section className="animate-rise">
      <SectionTitle
        action={
          photos.length >= 2 && (
            <button
              onClick={() => {
                setCompareMode((v) => !v);
                setPicked([]);
              }}
              className={`text-[15px] font-semibold ${compareMode ? "text-danger" : "text-royal"}`}
            >
              {compareMode ? "Cancelar" : "Comparar"}
            </button>
          )
        }
      >
        Fotos
      </SectionTitle>
      {compareMode && <p className="-mt-1 mb-3 px-1 text-[13.5px] font-medium text-royal">Escolha duas fotos pra ver lado a lado.</p>}

      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          try {
            for (const f of files) await addPhoto(f);
          } finally {
            setBusy(false);
          }
        }}
      />

      {photos.length === 0 ? (
        <Card>
          <Empty
            title="Fotos de progresso"
            text="Tire sempre no mesmo lugar e com a mesma luz. Elas ficam guardadas só no seu iPhone."
            action={
              <Button onClick={() => input.current?.click()} disabled={busy}>
                <IconPlus size={19} strokeWidth={2.4} /> {busy ? "Salvando…" : "Adicionar foto"}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => input.current?.click()}
            disabled={busy}
            className="press flex aspect-[3/4] flex-col items-center justify-center gap-1.5 rounded-[16px] border-[1.5px] border-dashed border-royal/40 bg-tint/50 font-display text-[13px] font-bold text-royal"
          >
            <span className="grad-royal grid h-9 w-9 place-items-center rounded-full text-white shadow-glow">
              <IconPlus size={19} strokeWidth={2.5} />
            </span>
            {busy ? "Salvando…" : "Nova foto"}
          </button>
          {photos.map((p) => (
            <Thumb key={p.id} photo={p} onClick={() => onPick(p)} selected={picked.includes(p.id)} index={picked.indexOf(p.id)} />
          ))}
        </div>
      )}

      {viewer && <PhotoViewer photo={viewer} onClose={() => setViewer(null)} />}
      {compare && <CompareViewer a={compare[0]} b={compare[1]} onClose={() => setCompare(null)} />}
    </section>
  );
}

function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  return createPortal(
    <div className="animate-fade pt-safe pb-safe fixed inset-0 z-[80] flex flex-col bg-navy text-white">
      <div className="flex justify-end px-4 pt-1">
        <button onClick={onClose} className="press glass grid h-10 w-10 place-items-center rounded-full" aria-label="Fechar">
          <IconX size={19} />
        </button>
      </div>
      {children}
    </div>,
    document.body,
  );
}

function PhotoViewer({ photo, onClose }: { photo: ProgressPhoto; onClose: () => void }) {
  const url = useObjectUrl(photo.blob);
  return (
    <Overlay onClose={onClose}>
      <div className="flex min-h-0 flex-1 items-center justify-center px-3 py-3">{url && <img src={url} alt="" className="max-h-full max-w-full rounded-[20px] object-contain" />}</div>
      <div className="flex items-center justify-between gap-3 px-5 pb-2">
        <p className="font-display text-[17px] font-bold">{new Date(photo.date).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}</p>
        <button
          onClick={async () => {
            if (!confirm("Apagar esta foto? Não dá pra desfazer.")) return;
            await deletePhoto(photo.id);
            onClose();
          }}
          className="press flex h-10 items-center gap-1.5 rounded-full bg-white/10 px-4 text-[14px] font-semibold text-[#ff8a8e]"
        >
          <IconTrash size={16} /> Apagar
        </button>
      </div>
    </Overlay>
  );
}

function CompareViewer({ a, b, onClose }: { a: ProgressPhoto; b: ProgressPhoto; onClose: () => void }) {
  const ua = useObjectUrl(a.blob);
  const ub = useObjectUrl(b.blob);
  const days = Math.round((b.date - a.date) / 86400000);
  return (
    <Overlay onClose={onClose}>
      <div className="px-5 pt-2 text-center">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-sky">Antes e depois</p>
        <p className="mt-1 font-display text-[24px] font-extrabold tracking-[-0.02em]">{days > 0 ? `${days} ${days === 1 ? "dia" : "dias"} de diferença` : "Mesmo dia"}</p>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 px-3 py-4">
        {[
          [a, ua],
          [b, ub],
        ].map(([p, u], i) => (
          <div key={i} className="flex min-h-0 flex-col">
            <div className="relative min-h-0 flex-1 overflow-hidden rounded-[18px] bg-white/5">
              {u && <img src={u as string} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            </div>
            <p className="mt-2 text-center font-display text-[14px] font-bold">
              {i === 0 ? "Antes" : "Depois"} · <span className="text-ice/70">{shortDate((p as ProgressPhoto).date)}</span>
            </p>
          </div>
        ))}
      </div>
    </Overlay>
  );
}

