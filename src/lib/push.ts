import { db, uid } from "./db";

/* Notificação de fim de descanso via Web Push.
   No iPhone só funciona com o Hexis instalado na Tela de Início (iOS 16.4+). */

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushState = "unsupported" | "not-installed" | "no-server" | "denied" | "off" | "on";

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

const isStandalone = () =>
  Boolean((navigator as Navigator & { standalone?: boolean }).standalone) || window.matchMedia("(display-mode: standalone)").matches;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

export async function getPushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  if (isIOS() && !isStandalone()) return "not-installed";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (!PUBLIC_KEY) return "no-server";
  if (Notification.permission === "denied") return "denied";
  const enabled = (await db.settings.get("pushEnabled"))?.value === true;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return enabled && sub ? "on" : "off";
}

/** Precisa ser chamado a partir de um toque do usuário (regra do iOS) */
export async function enablePush(): Promise<PushState> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "off";
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(PUBLIC_KEY) });
  await db.settings.put({ key: "pushEnabled", value: true });
  return "on";
}

export async function disablePush() {
  await db.settings.put({ key: "pushEnabled", value: false });
  const reg = await navigator.serviceWorker.getRegistration();
  await (await reg?.pushManager.getSubscription())?.unsubscribe();
}

type Pending = { id: string; endsAt: number; messageId?: string } | null;

/** Agenda o aviso. O id fica salvo: o service worker só mostra o aviso se ele ainda for o descanso atual. */
export async function scheduleRestPush(seconds: number, label: string) {
  try {
    await cancelRestPush();
    if ((await db.settings.get("pushEnabled"))?.value !== true) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    const id = uid();
    await db.settings.put({ key: "restPush", value: { id, endsAt: Date.now() + seconds * 1000 } satisfies Pending });
    const res = await fetch("/api/push/schedule/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        delaySec: seconds,
        id,
        title: "Descanso acabou",
        body: label ? `Bora pra próxima série de ${label}.` : "Bora pra próxima série.",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (data?.messageId) await db.settings.put({ key: "restPush", value: { id, endsAt: Date.now() + seconds * 1000, messageId: data.messageId } satisfies Pending });
  } catch (e) {
    console.warn("Não deu pra agendar o aviso", e);
  }
}

export async function cancelRestPush() {
  const pending = (await db.settings.get("restPush"))?.value as Pending;
  await db.settings.put({ key: "restPush", value: null });
  if (pending?.messageId) {
    fetch("/api/push/cancel/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId: pending.messageId }),
    }).catch(() => {});
  }
}

export async function sendTestPush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) throw new Error("Ative as notificações primeiro.");
  const id = uid();
  await db.settings.put({ key: "restPush", value: { id, endsAt: Date.now() + 5000 } });
  const res = await fetch("/api/push/schedule/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: sub.toJSON(), delaySec: 5, id, title: "Teste do Hexis", body: "Funcionou. É assim que o fim do descanso vai aparecer." }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "Falha no servidor.");
}
