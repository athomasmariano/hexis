"use client";

import { useState } from "react";
import { exerciseFrames, youtubeSearch } from "@/lib/media";
import { MuscleBadge } from "./ui";
import { IconPlay } from "./icons";

/** Miniatura do exercício: foto da posição inicial; cai pro ícone do músculo quando não tem foto */
export function ExerciseThumb({ id, muscle, size = 44, dark }: { id?: string; muscle?: string; size?: number; dark?: boolean }) {
  const frames = exerciseFrames(id);
  const [failed, setFailed] = useState(false);
  if (!frames || failed) return <MuscleBadge muscle={muscle} size={size} dark={dark} />;
  return (
    <span
      className={`relative block shrink-0 overflow-hidden ${dark ? "bg-white/10" : "bg-soft"}`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.29) }}
    >
      <img src={frames[0]} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      <span className={`pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ${dark ? "ring-white/10" : "ring-black/[0.06]"}`} />
    </span>
  );
}

/** Animação de 2 quadros (início ↔ fim do movimento), estilo GIF */
export function ExerciseAnimation({ id, name, dark, className = "" }: { id?: string; name: string; dark?: boolean; className?: string }) {
  const frames = exerciseFrames(id);
  return (
    <div className={className}>
      {frames ? (
        <div className={`relative aspect-[4/3] overflow-hidden rounded-[22px] ${dark ? "bg-white/5" : "bg-soft"}`}>
          <img src={frames[0]} alt={`${name}: posição inicial`} className="absolute inset-0 h-full w-full object-cover" />
          <img src={frames[1]} alt={`${name}: posição final`} className="hx-frame absolute inset-0 h-full w-full object-cover" />
          <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-[#070c1c]/70 py-1 pr-2.5 pl-2 text-[12px] font-semibold text-white backdrop-blur">
            <span className="animate-breathe h-1.5 w-1.5 rounded-full bg-white" /> Execução
          </span>
        </div>
      ) : (
        <div className={`grid aspect-[4/3] place-items-center rounded-[22px] px-8 text-center text-[14.5px] font-medium leading-snug ${dark ? "bg-white/5 text-ice/60" : "bg-soft text-muted"}`}>
          Exercício criado por você, sem imagem. Use o vídeo abaixo como referência.
        </div>
      )}
      <a
        href={youtubeSearch(name)}
        target="_blank"
        rel="noopener noreferrer"
        className={`press mt-2.5 flex h-12 items-center justify-center gap-2.5 rounded-[15px] text-[15px] font-semibold ${
          dark ? "bg-white/[0.08] text-white" : "bg-card text-ink shadow-card"
        }`}
      >
        <span className="grid h-[22px] w-[30px] place-items-center rounded-[7px] bg-[#ff2d2d] text-white">
          <IconPlay size={11} />
        </span>
        Ver vídeos no YouTube
      </a>
    </div>
  );
}
