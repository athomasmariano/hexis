"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fmtClock } from "@/lib/format";
import { Ring } from "./ui";
import { IconCheck, IconClock } from "./icons";
import { cancelRestPush, scheduleRestPush } from "@/lib/push";

type RestState = { endsAt: number; total: number; label: string } | null;
const KEY = "hexis.rest";

const read = (): RestState => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RestState) : null;
  } catch {
    return null;
  }
};
const write = (s: RestState) => {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event("hexis-rest"));
};
export const clearRest = () => {
  write(null);
  cancelRestPush();
};

let audioCtx: AudioContext | null = null;
/** O iOS só deixa tocar som depois de um toque do usuário; chamamos isso ao marcar a série. */
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx ??= new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch {}
}
function beep() {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  [0, 0.22, 0.44].forEach((d, i) => {
    const o = audioCtx!.createOscillator();
    const g = audioCtx!.createGain();
    o.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18);
    o.connect(g).connect(audioCtx!.destination);
    o.start(t + d);
    o.stop(t + d + 0.2);
  });
  navigator.vibrate?.([200, 100, 200]);
}

export function startRest(seconds: number, label: string) {
  write({ endsAt: Date.now() + seconds * 1000, total: seconds, label });
  scheduleRestPush(seconds, label); // aviso com a tela bloqueada (se ativado)
}

export function RestTimer() {
  const [state, setState] = useState<RestState>(null);
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef<number | null>(null);

  useEffect(() => {
    const sync = () => setState(read());
    sync();
    window.addEventListener("hexis-rest", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("hexis-rest", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [state]);

  const left = state ? (state.endsAt - now) / 1000 : 0;
  const done = !!state && left <= 0;

  useEffect(() => {
    if (state && left <= 0 && fired.current !== state.endsAt) {
      fired.current = state.endsAt;
      beep();
      const t = setTimeout(() => write(null), 4000);
      return () => clearTimeout(t);
    }
  }, [left, state]);

  const adjust = useCallback(
    (d: number) => {
      if (!state) return;
      const endsAt = Math.max(Date.now() + 1000, state.endsAt + d * 1000);
      write({ ...state, endsAt, total: Math.max(state.total + d, 1) });
      scheduleRestPush(Math.round((endsAt - Date.now()) / 1000), state.label);
    },
    [state],
  );

  if (!state) return null;
  const progress = Math.min(1, Math.max(0, 1 - left / state.total));

  return (
    <div className="pb-safe animate-rise fixed inset-x-0 bottom-0 z-40 px-3">
      <div
        className={`mx-auto max-w-[500px] overflow-hidden rounded-[28px] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.6)] transition-colors duration-300 ${
          done ? "grad-royal text-white" : "bg-white text-ink"
        }`}
      >
        <div className="flex items-center gap-3.5 p-3.5 pr-3">
          <Ring value={done ? 1 : progress} size={62} stroke={6} track={done ? "rgba(255,255,255,0.25)" : "#e3e8f2"} id="rest-ring">
            <span className={done ? "text-white" : "text-royal"}>{done ? <IconCheck size={24} strokeWidth={2.8} /> : <IconClock size={24} strokeWidth={2.2} />}</span>
          </Ring>
          <div className="min-w-0 flex-1">
            <p className={`truncate text-[11.5px] font-bold uppercase tracking-[0.12em] ${done ? "text-white/80" : "text-muted"}`}>
              {done ? "Descanso acabou" : state.label || "Descanso"}
            </p>
            <p className="tabular font-display text-[34px] leading-none font-extrabold tracking-[-0.03em]">
              {done ? "Próxima!" : fmtClock(Math.ceil(Math.max(0, left)))}
            </p>
          </div>
          {!done && (
            <div className="flex flex-col gap-1">
              <button onClick={() => adjust(15)} className="press h-[27px] rounded-full bg-soft px-2.5 font-display text-[12.5px] font-bold text-ink-2">
                +15s
              </button>
              <button onClick={() => adjust(-15)} className="press h-[27px] rounded-full bg-soft px-2.5 font-display text-[12.5px] font-bold text-ink-2">
                −15s
              </button>
            </div>
          )}
          <button
            onClick={() => (done ? write(null) : clearRest())}
            className={`press h-[58px] rounded-[18px] px-4 font-display text-[15px] font-bold ${done ? "bg-white text-royal" : "grad-royal text-white shadow-glow"}`}
          >
            {done ? "Bora" : "Pular"}
          </button>
        </div>
      </div>
    </div>
  );
}
