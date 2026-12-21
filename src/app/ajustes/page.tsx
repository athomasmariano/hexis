"use client";

import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getSettings, saveSettings } from "@/lib/db";
import { exportBackup, importBackup } from "@/lib/backup";
import { fmtRest } from "@/lib/format";
import { Band, Card, IconTile, Stepper } from "@/components/ui";
import { IconClock, IconDownload, IconDumbbell, IconFlame, IconShare, IconSpark, IconUpload } from "@/components/icons";
import { disablePush, enablePush, getPushState, sendTestPush, type PushState } from "@/lib/push";
import { getThemePref, setThemePref, type ThemePref } from "@/lib/theme";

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

        <Group title="Aparência">
          <ThemePicker />
        </Group>

        <Group title="Treino">
          <Row icon={<IconFlame size={18} />} gradient="linear-gradient(140deg,#1d4fd8,#5aa9ff)" label="Meta semanal" hint="Treinos por semana">
            <Stepper value={settings.weeklyTarget} min={1} max={7} onChange={(n) => saveSettings({ weeklyTarget: n })} format={(n) => `${n}x`} />
          </Row>
          <Row icon={<IconClock size={18} />} gradient="linear-gradient(140deg,#0e7fa8,#38c7e8)" label="Descanso padrão" hint="Pra exercícios novos">
            <Stepper value={settings.defaultRestSec} min={15} max={600} step={15} format={fmtRest} onChange={(n) => saveSettings({ defaultRestSec: n })} />
          </Row>
          <Row icon={<IconSpark size={18} />} gradient="linear-gradient(140deg,#1438a6,#5aa9ff)" label="Perguntar RIR" hint="Reps na reserva depois de cada série">
            <Switch on={settings.askRir} onChange={(v) => saveSettings({ askRir: v })} label="Perguntar RIR" />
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

        <Group title="Notificações">
          <PushRow />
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
          Tudo fica guardado só no seu iPhone{persisted ? ", protegido contra limpeza automática" : ""}. O backup leva treinos, fichas e medidas; as fotos ficam só no aparelho. A sincronização com a nuvem entra numa próxima versão.
        </p>

        <div className="pt-2 pb-2 text-center">
          <p className="font-display text-[15px] font-extrabold tracking-[-0.01em] text-ink-2">
            Hexis <span className="font-semibold text-muted">0.6</span>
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

const PUSH_HINT: Record<PushState, string> = {
  on: "Avisa quando o descanso acaba, mesmo com a tela bloqueada",
  off: "Avisa quando o descanso acaba, mesmo com a tela bloqueada",
  "not-installed": "Instale o Hexis na Tela de Início pra ativar",
  unsupported: "Este navegador não suporta notificações",
  "no-server": "Falta configurar as chaves no servidor (veja o README)",
  denied: "Bloqueadas. Libere em Ajustes do iPhone › Notificações › Hexis",
};

function PushRow() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    getPushState().then(setState);
  }, []);
  if (!state) return <div className="h-[68px]" />;
  const toggleable = state === "on" || state === "off";

  const toggle = async () => {
    setBusy(true);
    setNote("");
    try {
      if (state === "on") {
        await disablePush();
        setState("off");
      } else setState(await enablePush());
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <IconTile gradient="linear-gradient(140deg,#0b2152,#5aa9ff)">
          <IconClock size={18} />
        </IconTile>
        <div className="min-w-0 flex-1">
          <p className="text-[15.5px] leading-tight font-semibold">Fim do descanso</p>
          <p className="text-[12.5px] leading-snug text-muted">{PUSH_HINT[state]}</p>
        </div>
        <button
          role="switch"
          aria-checked={state === "on"}
          aria-label="Notificação de fim do descanso"
          disabled={!toggleable || busy}
          onClick={toggle}
          className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors disabled:opacity-40 ${state === "on" ? "grad-royal" : "bg-line"}`}
        >
          <span className={`absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.2)] transition-all ${state === "on" ? "left-[22px]" : "left-[2px]"}`} />
        </button>
      </div>
      {state === "on" && (
        <button
          onClick={async () => {
            setNote("");
            try {
              await sendTestPush();
              setNote("Teste enviado. Bloqueie a tela: o aviso chega em uns 5 segundos.");
            } catch (e) {
              setNote((e as Error).message);
            }
          }}
          className="flex w-full items-center border-t border-line px-4 py-3 text-left text-[15px] font-semibold text-royal active:bg-soft"
        >
          Enviar notificação de teste
        </button>
      )}
      {note && <p className="border-t border-line px-4 py-2.5 text-[13px] font-medium text-ink-2">{note}</p>}
    </>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${on ? "grad-royal" : "bg-line"}`}
    >
      <span className={`absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.2)] transition-all ${on ? "left-[22px]" : "left-[2px]"}`} />
    </button>
  );
}

const THEMES: { k: ThemePref; label: string; hint: string }[] = [
  { k: "auto", label: "Automático", hint: "Segue o iPhone" },
  { k: "light", label: "Claro", hint: "Sempre claro" },
  { k: "dark", label: "Escuro", hint: "Sempre escuro" },
];

function ThemePicker() {
  const [pref, setPref] = useState<ThemePref>("auto");
  useEffect(() => setPref(getThemePref()), []);
  return (
    <div className="grid grid-cols-3 gap-2 p-2">
      {THEMES.map((t) => {
        const on = pref === t.k;
        return (
          <button
            key={t.k}
            onClick={() => {
              setThemePref(t.k);
              setPref(t.k);
            }}
            className={`press flex flex-col items-center gap-2 rounded-[18px] px-2 pt-3 pb-2.5 transition-colors ${on ? "bg-tint ring-2 ring-royal" : "bg-soft"}`}
          >
            <ThemeSwatch kind={t.k} />
            <span className={`text-[13.5px] font-bold ${on ? "text-royal" : "text-ink-2"}`}>{t.label}</span>
            <span className="-mt-1.5 text-[11px] text-muted">{t.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Miniatura da tela em cada tema */
function ThemeSwatch({ kind }: { kind: ThemePref }) {
  const light = (
    <span className="flex h-full flex-1 flex-col gap-1 bg-[#f1f4fa] p-1">
      <span className="h-2.5 rounded-[4px] bg-[#0d2353]" />
      <span className="h-3 rounded-[4px] bg-white" />
      <span className="h-2 w-2/3 rounded-[3px] bg-[#2f6bff]" />
    </span>
  );
  const dark = (
    <span className="flex h-full flex-1 flex-col gap-1 bg-[#050d20] p-1">
      <span className="h-2.5 rounded-[4px] bg-[#163a8f]" />
      <span className="h-3 rounded-[4px] bg-[#13234a]" />
      <span className="h-2 w-2/3 rounded-[3px] bg-[#4f8cff]" />
    </span>
  );
  return (
    <span className="flex h-[52px] w-[44px] overflow-hidden rounded-[10px] shadow-card ring-1 ring-line">
      {kind === "light" ? light : kind === "dark" ? dark : (
        <>
          <span className="flex w-1/2 overflow-hidden">{light}</span>
          <span className="flex w-1/2 overflow-hidden">{dark}</span>
        </>
      )}
    </span>
  );
}
