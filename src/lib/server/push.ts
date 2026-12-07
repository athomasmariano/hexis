import * as webpush from "web-push";
import type { PushSubscription } from "web-push";

/** Serviços de push conhecidos (Apple, Google, Mozilla, Microsoft): evita usar a API pra mandar requisição pra qualquer lugar */
const ALLOWED_HOSTS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

export function pushConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export function validSubscription(sub: unknown): sub is PushSubscription {
  const s = sub as PushSubscription;
  if (!s?.endpoint || !s.keys?.p256dh || !s.keys?.auth) return false;
  try {
    const host = new URL(s.endpoint).hostname;
    return ALLOWED_HOSTS.some((re) => re.test(host));
  } catch {
    return false;
  }
}

export type RestPayload = { id: string; title: string; body: string; url: string };

export async function sendPush(sub: PushSubscription, payload: RestPayload) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:hexis@example.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  // urgência alta + TTL curto: aviso de descanso atrasado não serve pra nada
  return webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 120, urgency: "high", topic: "hexis-rest" });
}
