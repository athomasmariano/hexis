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
    <span className={`relative block shrink-0 overflow-hidden rounded-[14px] ${dark ? "bg-white/10" : "bg-soft"}`} style={{ width: size, height: size }}>
      <img src={frames[0]} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover" />
    </span>
  );
}

/** Animação de 2 quadros (início ↔ fim do movimento), estilo GIF */
export function ExerciseAnimation({ id, name, dark, className = "" }: { id?: string; name: string; dark?: boolean; className?: string }) {
  const frames = exerciseFrames(id);
  return (
    <div className={className}>
      {frames ? (
        <div className={`relative aspect-[4/3] overflow-hidden rounded-[20px] ${dark ? "bg-white/5" : "bg-soft"}`}>
          <img src={frames[0]} alt={`${name}: posição inicial`} className="absolute inset-0 h-full w-full object-cover" />
          <img src={frames[1]} alt={`${name}: posição final`} className="hx-frame absolute inset-0 h-full w-full object-cover" />
          <span className="absolute top-2.5 left-2.5 rounded-full bg-navy/70 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-white backdrop-blur">
            Execução
          </span>
        </div>
      ) : (
        <div className={`grid aspect-[4/3] place-items-center rounded-[20px] px-6 text-center text-[14px] font-medium ${dark ? "bg-white/5 text-ice/60" : "bg-soft text-muted"}`}>
          Exercício criado por você, sem imagem. Use o vídeo abaixo como referência.
        </div>
      )}
      <a
        href={youtubeSearch(name)}
        target="_blank"
        rel="noopener noreferrer"
        className={`press mt-2.5 flex h-11 items-center justify-center gap-2 rounded-[14px] font-display text-[14.5px] font-bold ${
          dark ? "bg-white/[0.08] text-white" : "bg-tint text-royal"
        }`}
      >
        <span className="grid h-6 w-6 place-items-center rounded-full bg-[#ff3d3d] text-white">
          <IconPlay size={11} />
        </span>
        Ver vídeos no YouTube
      </a>
    </div>
  );
}
