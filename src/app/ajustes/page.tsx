"use client";

import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getSettings, saveSettings } from "@/lib/db";
import { exportBackup, importBackup } from "@/lib/backup";
import { fmtRest } from "@/lib/format";
import { Band, Card, IconTile, Stepper } from "@/components/ui";
import { IconClock, IconDownload, IconDumbbell, IconFlame, IconShare, IconUpload } from "@/components/icons";

export default function Ajustes() {
  const settings = useLiveQuery(() => getSettings(), []);
  const [name, setName] = useState("");
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [standalone, setStandalone] = useState(true);
  const [msg, setMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (settings) setName(settings.name);
  }, [settings?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
    const nav = navigator as Navigator & { standalone?: boolean };
    setStandalone(Boolean(nav.standalone) || window.matchMedia("(display-mode: standalone)").matches);
  }, []);

  if (!settings) return <div className="band h-[220px]" />;

  const initial = (name.trim() || "H")[0].toUpperCase();

  return (
    <div className="pb-36">
      <Band eyebrow="Do seu jeito" title="Ajustes" className="pb-[68px]" />

      <div className="relative -mt-11 space-y-6 px-4">
        {/* perfil */}
        <Card className="animate-rise flex items-center gap-4 p-4">
          <span className="grad-hero grid h-14 w-14 shrink-0 place-items-center rounded-[18px] font-display text-[22px] font-extrabold text-white shadow-glow">{initial}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-muted">Seu nome</p>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => saveSettings({ name: name.trim() })}
              placeholder="Como quer ser chamado"
              className="mt-0.5 w-full bg-transparent font-display text-[19px] font-bold tracking-[-0.015em] outline-none placeholder:font-semibold placeholder:text-muted/70"
            />
          </div>
        </Card>

        {!standalone && (
          <div className="grad-hero animate-rise relative overflow-hidden rounded-[24px] p-5 text-white shadow-float">
            <p className="font-display text-[17px] font-extrabold">Instale o Hexis no iPhone</p>
            <ol className="mt-3 space-y-2 text-[14.5px] text-ice/85">
              <Step n={1}>
                No Safari, toque em <IconShare size={15} className="-mt-1 inline" /> Compartilhar
              </Step>
              <Step n={2}>Escolha &quot;Adicionar à Tela de Início&quot;</Step>
              <Step n={3}>Abra pelo ícone: tela cheia e funciona offline</Step>
            </ol>
          </div>
        )}

        <Group title="Treino">
          <Row icon={<IconFlame size={18} />} gradient="linear-gradient(140deg,#1d4fd8,#5aa9ff)" label="Meta semanal" hint="Treinos por semana">
            <Stepper value={settings.weeklyTarget} min={1} max={7} onChange={(n) => saveSettings({ weeklyTarget: n })} format={(n) => `${n}x`} />
          </Row>
          <Row icon={<IconClock size={18} />} gradient="linear-gradient(140deg,#0e7fa8,#38c7e8)" label="Descanso padrão" hint="Pra exercícios novos">
            <Stepper value={settings.defaultRestSec} min={15} max={600} step={15} format={fmtRest} onChange={(n) => saveSettings({ defaultRestSec: n })} />
          </Row>
          <Row icon={<IconDumbbell size={18} />} gradient="linear-gradient(140deg,#4f46e5,#7aa2ff)" label="Incremento" hint="Pra sugerir progressão">
            <Stepper
              value={settings.weightStep}
              min={0.5}
              max={10}
              step={0.5}
              format={(n) => `${n.toLocaleString("pt-BR")} kg`}
              onChange={(n) => saveSettings({ weightStep: n })}
            />
          </Row>
        </Group>

        <Group title="Seus dados">
          <button className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left active:bg-soft" onClick={() => exportBackup()}>
            <IconTile gradient="linear-gradient(140deg,#0b2152,#2f6bff)">
              <IconDownload size={18} />
            </IconTile>
            <div className="flex-1">
              <p className="text-[16px] font-semibold">Exportar backup</p>
              <p className="text-[13px] text-muted">Salve no Arquivos ou no iCloud Drive</p>
            </div>
          </button>
          <button className="flex w-full items-center gap-3.5 border-t border-line px-4 py-3.5 text-left active:bg-soft" onClick={() => fileRef.current?.click()}>
            <IconTile gradient="linear-gradient(140deg,#1438a6,#5b5ef0)">
              <IconUpload size={18} />
            </IconTile>
            <div className="flex-1">
              <p className="text-[16px] font-semibold">Importar backup</p>
              <p className="text-[13px] text-muted">Junta os dados do arquivo com os atuais</p>
            </div>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                await importBackup(f);
                setMsg("Backup importado.");
              } catch (err) {
                setMsg((err as Error).message || "Não deu pra importar esse arquivo.");
              }
            }}
          />
        </Group>
        {msg && <p className="-mt-3 px-2 text-[14px] font-semibold text-royal">{msg}</p>}
        <p className="-mt-3 px-2 text-[13px] leading-snug text-muted">
          Tudo fica guardado só no seu iPhone{persisted ? ", protegido contra limpeza automática" : ""}. A sincronização com a nuvem entra numa próxima versão; até lá, exporte um backup de vez em quando.
        </p>

        <div className="pt-2 pb-2 text-center">
          <p className="font-display text-[15px] font-extrabold tracking-[-0.01em] text-ink-2">
            Hexis <span className="font-semibold text-muted">0.3</span>
          </p>
          <p className="mt-0.5 text-[13px] text-muted">
            <span className="italic">ἕξις</span>: aquilo que você se torna pela repetição
          </p>
        </div>
      </div>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className="glass grid h-6 w-6 shrink-0 place-items-center rounded-full font-display text-[12px] font-extrabold text-white">{n}</span>
      <span>{children}</span>
    </li>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="animate-rise">
      <p className="mb-2 px-2 text-[12px] font-bold uppercase tracking-[0.12em] text-muted">{title}</p>
      <Card className="overflow-hidden">{children}</Card>
    </section>
  );
}

function Row({ icon, gradient, label, hint, children }: { icon: React.ReactNode; gradient: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-line px-4 py-3.5 [&:not(:first-child)]:border-t">
      <IconTile gradient={gradient}>{icon}</IconTile>
      <div className="min-w-0 flex-1">
        <p className="text-[15.5px] font-semibold leading-tight">{label}</p>
        {hint && <p className="text-[12.5px] text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}
