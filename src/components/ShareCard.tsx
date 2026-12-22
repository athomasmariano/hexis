"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { loadCardData, renderCard, shareImage } from "@/lib/shareCard";
import { Button } from "./ui";
import { IconShare, IconX } from "./icons";

/** Tela cheia com a prévia da imagem do treino e o botão de compartilhar (story, WhatsApp, Fotos…) */
export function ShareCard({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string>();
  const [name, setName] = useState("treino");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      const d = await loadCardData(sessionId);
      if (!d || !alive) return;
      setName(d.name);
      const b = await renderCard(d);
      if (!alive) return;
      setBlob(b);
      setUrl(URL.createObjectURL(b));
    })();
    return () => {
      alive = false;
    };
  }, [sessionId]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  return createPortal(
    <div className="surface-focus pt-safe pb-safe animate-fade fixed inset-0 z-[90] flex flex-col text-white">
      <div className="flex items-center justify-between px-5 pt-1">
        <p className="t-head text-[19px]">Compartilhar treino</p>
        <button onClick={onClose} className="press grid h-10 w-10 place-items-center rounded-full bg-white/[0.09] ring-1 ring-inset ring-white/[0.08]" aria-label="Fechar">
          <IconX size={19} strokeWidth={2.2} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-9 py-5">
        {url ? (
          <img
            src={url}
            alt="Imagem do treino"
            className="animate-pop max-h-full max-w-full rounded-[24px] shadow-[0_40px_90px_-24px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
          />
        ) : (
          <div className="flex aspect-[9/16] h-full max-h-[560px] items-center justify-center rounded-[24px] bg-white/[0.04] ring-1 ring-inset ring-white/[0.07]">
            <p className="animate-breathe text-[15px] text-ice/60">Gerando a imagem…</p>
          </div>
        )}
      </div>
      <div className="px-5 pb-2">
        {msg && <p className="mb-2 text-center text-[14px] font-medium text-ice/80">{msg}</p>}
        <Button
          variant="white"
          className="w-full"
          disabled={!blob}
          onClick={async () => {
            if (!blob) return;
            const r = await shareImage(blob, name);
            if (r === "downloaded") setMsg("Imagem salva.");
          }}
        >
          <IconShare size={19} /> Compartilhar ou salvar
        </Button>
        <p className="mt-2.5 text-center text-[13px] text-ice/55">No iPhone: escolha Instagram, WhatsApp ou &quot;Salvar imagem&quot;.</p>
      </div>
    </div>,
    document.body,
  );
}
