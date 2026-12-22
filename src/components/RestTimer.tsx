"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fmtClock } from "@/lib/format";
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
  // régua de marcas: cada marca é um pedaço do descanso; as que já passaram apagam
  const n = Math.min(56, Math.max(18, Math.round(state.total / 3)));
  const gone = Math.floor(progress * n + 1e-6);

  return (
    <div className="pb-safe animate-slide-up fixed inset-x-0 bottom-0 z-40 px-3" role="timer" aria-live="off">
      <div
        className={`mx-auto max-w-[500px] overflow-hidden rounded-[28px] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.75)] transition-colors duration-300 ${
          done ? "bg-white text-[#070c1c]" : "bg-[#2f5ff5] text-white"
        }`}
      >
        <div className="px-4 pt-3.5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <p className={`truncate text-[13.5px] font-medium ${done ? "text-[#3b4459]" : "text-white/75"}`}>
              {done ? "Descanso acabou" : state.label ? `Descanso · ${state.label}` : "Descanso"}
            </p>
            {!done && (
              <div className="flex shrink-0 gap-1.5">
                <button onClick={() => adjust(-15)} className="press t-num h-9 rounded-full bg-white/[0.16] px-3 text-[15px] active:bg-white/25" aria-label="Menos 15 segundos">
                  −15s
                </button>
                <button onClick={() => adjust(15)} className="press t-num h-9 rounded-full bg-white/[0.16] px-3 text-[15px] active:bg-white/25" aria-label="Mais 15 segundos">
                  +15s
                </button>
              </div>
            )}
          </div>
          <div className="mt-1 flex items-end justify-between gap-3">
            <p className="t-num text-[60px] leading-[0.95] tracking-[-0.02em]">
              {done ? (
                <span className="t-display text-[34px]" style={{ fontStretch: "110%" }}>
                  Próxima série
                </span>
              ) : (
                fmtClock(Math.ceil(Math.max(0, left)))
              )}
            </p>
            <button
              onClick={() => (done ? write(null) : clearRest())}
              className={`press t-head mb-1 flex h-[52px] shrink-0 items-center gap-1.5 rounded-[16px] px-5 text-[16px] ${
                done ? "bg-[#2f5ff5] text-white" : "bg-white text-[#1c3fc4]"
              }`}
            >
              {done ? "Bora" : "Pular"}
            </button>
          </div>
          {!done && (
            <div className="mt-3.5 flex h-[14px] items-end justify-between" aria-hidden>
              {Array.from({ length: n }, (_, i) => (
                <span
                  key={i}
                  className="block w-[2px] rounded-full transition-colors duration-500"
                  style={{ height: i % 6 === 0 ? 14 : 8, background: i < gone ? "rgba(255,255,255,0.22)" : "#ffffff" }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
