"use client";

import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getSettings, saveSettings } from "@/lib/db";
import { exportBackup, importBackup } from "@/lib/backup";
import { fmtRest } from "@/lib/format";
import { Band, Card, IconTile, Stepper, Switch } from "@/components/ui";
import { IconBell, IconChevronRight, IconClock, IconDownload, IconDumbbell, IconFlame, IconShare, IconSpark, IconUpload } from "@/components/icons";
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

  if (!settings) return <div className="deep deep-edge h-[220px]" />;

  const initial = (name.trim() || "H")[0].toUpperCase();

  return (
    <div className="pb-36">
      <Band eyebrow="Do seu jeito" title="Ajustes">
        {/* perfil, dentro do topo */}
        <div className="mt-6 flex items-center gap-4 rounded-[20px] bg-white/[0.07] p-3.5 ring-1 ring-inset ring-white/[0.08]">
          <span className="t-display grid h-14 w-14 shrink-0 place-items-center rounded-[17px] bg-blue text-[24px] text-white" style={{ fontStretch: "118%" }}>
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-ice/70">Seu nome</p>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => saveSettings({ name: name.trim() })}
              placeholder="Como quer ser chamado"
              className="t-head mt-0.5 w-full bg-transparent text-[20px] text-white outline-none placeholder:text-white/35"
            />
          </div>
        </div>
      </Band>

      <div className="space-y-8 px-4 pt-6">
        {!standalone && (
          <div className="card p-5">
            <p className="t-head text-[17px]">Instale o Hexis no iPhone</p>
            <ol className="mt-3.5 space-y-2.5 text-[15px] text-ink-2">
              <Step n={1}>
                No Safari, toque em <IconShare size={16} className="-mt-1 inline text-blue-ink" /> Compartilhar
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
          <Row icon={<IconFlame size={18} strokeWidth={2} />} gradient="#2457f5" label="Meta semanal" hint="Treinos por semana">
            <Stepper value={settings.weeklyTarget} min={1} max={7} onChange={(n) => saveSettings({ weeklyTarget: n })} format={(n) => `${n}x`} compact />
          </Row>
          <Row icon={<IconClock size={18} strokeWidth={2} />} gradient="#1d9bc0" label="Descanso padrão" hint="Pra exercícios novos">
            <Stepper value={settings.defaultRestSec} min={15} max={600} step={15} format={fmtRest} onChange={(n) => saveSettings({ defaultRestSec: n })} compact />
          </Row>
          <Row icon={<IconSpark size={18} strokeWidth={2} />} gradient="#5a63f0" label="Perguntar RIR" hint="Reps na reserva depois de cada série">
            <Switch on={settings.askRir} onChange={(v) => saveSettings({ askRir: v })} label="Perguntar RIR" />
          </Row>
          <Row icon={<IconDumbbell size={18} strokeWidth={2} />} gradient="#0b1636" label="Incremento" hint="Pra sugerir progressão">
            <Stepper
              value={settings.weightStep}
              min={0.5}
              max={10}
              step={0.5}
              format={(n) => `${n.toLocaleString("pt-BR")} kg`}
              onChange={(n) => saveSettings({ weightStep: n })}
              compact
            />
          </Row>
        </Group>

        <Group title="Notificações">
          <PushRow />
        </Group>

        <Group title="Seus dados">
          <button className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left active:bg-soft" onClick={() => exportBackup()}>
            <IconTile gradient="#1a3aa8">
              <IconDownload size={18} strokeWidth={2} />
            </IconTile>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold">Exportar backup</p>
              <p className="text-[13px] text-muted">Salve no Arquivos ou no iCloud Drive</p>
            </div>
            <IconChevronRight size={18} className="shrink-0 text-faint" />
          </button>
          <button className="flex w-full items-center gap-3.5 border-t border-line px-4 py-3.5 text-left active:bg-soft" onClick={() => fileRef.current?.click()}>
            <IconTile gradient="#5d6c8f">
              <IconUpload size={18} strokeWidth={2} />
            </IconTile>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold">Importar backup</p>
              <p className="text-[13px] text-muted">Junta os dados do arquivo com os atuais</p>
            </div>
            <IconChevronRight size={18} className="shrink-0 text-faint" />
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
        {msg && <p className="-mt-5 px-2 text-[14px] font-semibold text-blue-ink">{msg}</p>}
        <p className="-mt-5 px-2 text-[13px] leading-snug text-muted">
          Tudo fica guardado só no seu iPhone{persisted ? ", protegido contra limpeza automática" : ""}. O backup leva treinos, fichas e medidas; as fotos ficam só no aparelho. A sincronização com a nuvem entra numa próxima versão.
        </p>

        <div className="flex flex-col items-center pt-4 pb-2 text-center">
          <HexisMark />
          <p className="t-head mt-3 text-[15px] text-ink-2">
            Hexis <span className="t-num text-[16px] text-muted">1.0</span>
          </p>
          <p className="mt-0.5 text-[13px] text-muted">
            <span className="italic">ἕξις</span>: aquilo que você se torna pela repetição
          </p>
        </div>
      </div>
    </div>
  );
}

/** a marca: duas anilhas e a barra */
function HexisMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
      <rect width="34" height="34" rx="10" style={{ fill: "var(--color-deep)" }} />
      <rect x="8.5" y="8" width="5" height="18" rx="2.5" fill="#fff" />
      <rect x="20.5" y="8" width="5" height="18" rx="2.5" fill="#fff" />
      <rect x="13.5" y="15.3" width="7" height="3.4" rx="1.2" fill="#8fb0ff" />
    </svg>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className="t-num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-tint text-[14px] text-blue-ink">{n}</span>
      <span>{children}</span>
    </li>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="mb-2 px-1 text-[14px] font-semibold text-muted">{title}</p>
      <Card className="overflow-hidden">{children}</Card>
    </section>
  );
}

function Row({ icon, gradient, label, hint, children }: { icon: React.ReactNode; gradient: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-line px-4 py-3.5 [&:not(:first-child)]:border-t">
      <IconTile gradient={gradient}>{icon}</IconTile>
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-semibold leading-tight">{label}</p>
        {hint && <p className="mt-0.5 text-[13px] leading-snug text-muted">{hint}</p>}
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
        <IconTile gradient="#e2474c">
          <IconBell size={18} strokeWidth={2} />
        </IconTile>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] leading-tight font-semibold">Fim do descanso</p>
          <p className="mt-0.5 text-[13px] leading-snug text-muted">{PUSH_HINT[state]}</p>
        </div>
        <Switch on={state === "on"} onChange={() => toggle()} label="Notificação de fim do descanso" disabled={!toggleable || busy} />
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
          className="flex w-full items-center border-t border-line px-4 py-3.5 text-left text-[15.5px] font-semibold text-blue-ink active:bg-soft"
        >
          Enviar notificação de teste
        </button>
      )}
      {note && <p className="border-t border-line px-4 py-2.5 text-[13px] font-medium text-ink-2">{note}</p>}
    </>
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
            aria-pressed={on}
            className={`press flex flex-col items-center gap-2.5 rounded-[17px] px-2 pt-3.5 pb-3 transition-colors ${on ? "bg-tint ring-2 ring-inset ring-blue" : "bg-transparent"}`}
          >
            <ThemeSwatch kind={t.k} />
            <span className="text-center leading-tight">
              <span className={`block text-[14px] font-semibold ${on ? "text-blue-ink" : "text-ink"}`}>{t.label}</span>
              <span className="mt-0.5 block text-[11.5px] text-muted">{t.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Miniatura da tela em cada tema */
function ThemeSwatch({ kind }: { kind: ThemePref }) {
  const light = (
    <span className="flex h-full w-[48px] shrink-0 flex-col gap-[3px] bg-[#f1f3f7]">
      <span className="h-4 rounded-b-[6px] bg-[#0b1636]" />
      <span className="mx-1 h-3.5 rounded-[4px] bg-white shadow-[0_0_0_0.5px_rgba(0,0,0,0.08)]" />
      <span className="mx-1 h-2 w-[22px] rounded-[3px] bg-[#2457f5]" />
    </span>
  );
  const dark = (
    <span className="flex h-full w-[48px] shrink-0 flex-col gap-[3px] bg-[#070a12]">
      <span className="h-4 rounded-b-[6px] bg-[#0d1838]" />
      <span className="mx-1 h-3.5 rounded-[4px] bg-[#181d2b]" />
      <span className="mx-1 h-2 w-[22px] rounded-[3px] bg-[#4a78ff]" />
    </span>
  );
  return (
    <span className="flex h-[58px] w-[48px] overflow-hidden rounded-[11px] shadow-lift ring-1 ring-line">
      {kind === "light" ? light : kind === "dark" ? dark : (
        <>
          <span className="flex w-1/2 overflow-hidden">{light}</span>
          <span className="flex w-1/2 justify-end overflow-hidden">{dark}</span>
        </>
      )}
    </span>
  );
}
